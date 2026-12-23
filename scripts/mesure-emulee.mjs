#!/usr/bin/env node
/*
 * Mesures UX et mouvement sur une liste de vues, dans un Chrome piloté.
 *
 * Lance `mesure-dom.js` sur chaque route sans rien injecter à la main, et émule ce que
 * l'outil de navigateur d'un agent ne sait pas émuler : mouvement réduit, réseau lent,
 * panne d'API, processeur ralenti.
 *
 * Aucune dépendance : Node 22 ou plus (WebSocket intégré) et un Chrome, Chromium ou Edge
 * installé. Le navigateur tourne sans fenêtre, dans un profil jetable supprimé à la fin.
 * Rien n'est écrit dans le projet audité : les résultats vont dans --out (par défaut un
 * dossier temporaire, affiché au départ).
 *
 * Le script mesure, il ne juge pas tout : chaque entrée signalée se confirme à la source.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, homedir, loadavg, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HELP = `Usage : node mesure-emulee.mjs <mode> --base <url> --routes <route> [<route>…] [options]

Modes
  vues       mesure-dom.js sur chaque route, à chaque largeur. Un JSON par vue, une ligne de synthèse.
  reduit     sous prefers-reduced-motion: reduce : ce qui bouge encore (doit être vide, ACC-01).
  lent       réseau 3G lente : ce que chaque vue affiche à 100 ms, 400 ms, 2 s et 10 s.
  panne      les requêtes de --bloquer échouent : la vue doit montrer une erreur et « Réessayer ».
  muette     les requêtes de --bloquer ne répondent jamais : état à 2, 10, 20 et 30 s. Aucun
             chargement ne doit être sans fin (CHG-18). Le document lui-même n'est jamais retenu.
  fluidite   processeur ralenti ×4 : images par seconde pendant un défilement, tâches longues.
  servir     sert mesure-dom.js sur http://127.0.0.1:4178/mesure-dom.js, pour un navigateur
             piloté à la main (états ouverts, modale). Ctrl-C pour arrêter.

Options
  --base <url>            origine de l'interface, par exemple http://localhost:3000
  --routes <r> [<r>…]     routes à mesurer ; ou --routes-fichier <fichier>, une route par ligne
  --largeurs 1280,375     largeurs de fenêtre (défaut : 1280,375 ; sous 500 px, émulation tactile ;
                          ajoute 320 pour juger le repli, ACC-09)
  --cookie nom=valeur     cookie posé sur --base avant la navigation (répétable). Pour une session
                          de dev locale seulement : jamais un cookie de production.
  --cookie-fichier <f>    les mêmes, un nom=valeur par ligne : rien dans l'historique du shell
  --bloquer <motif>       motif d'URL avec « * » (répétable), pour panne et muette : '*/api/*'
  --out <dossier>         dossier des résultats, hors du projet audité (défaut : dossier temporaire)
  --attente <ms>          pause après le chargement avant de mesurer (défaut : 800)
  --ralenti <n>           facteur de ralentissement du processeur pour fluidite (défaut : 4)
  --chrome <chemin>       exécutable du navigateur (défaut : CHROME_PATH, puis recherche)
  --port <n>              port du mode servir (défaut : 4178)

Limites : panne et muette ne touchent que les requêtes parties du navigateur, pas celles d'un
rendu serveur. fluidite ne mesure pas l'INP. Une mesure de temps prise sur une machine
saturée ne vaut rien : la charge est affichée.`;

// ---------- Arguments : tout est validé avant de lancer le navigateur ----------
function fail(message) {
  console.error(`✗ ${message}\n`);
  console.error(HELP);
  process.exit(2);
}
const MODES = ['vues', 'reduit', 'lent', 'panne', 'muette', 'fluidite', 'servir'];
const SINGLE = ['base', 'routes-fichier', 'largeurs', 'cookie-fichier', 'out', 'attente', 'ralenti', 'chrome', 'port'];
const REPEATED = ['cookie', 'bloquer'];

const argv = process.argv.slice(2);
const mode = argv[0];
if (!mode || mode === '--help' || mode === '-h' || mode === 'help') {
  console.log(HELP);
  process.exit(0);
}
if (!MODES.includes(mode)) fail(`mode inconnu : ${mode}`);

const options = { routes: [], cookie: [], bloquer: [] };
for (let i = 1; i < argv.length; i += 1) {
  if (!argv[i].startsWith('--')) fail(`argument inattendu : ${argv[i]} (une valeur sans option devant elle)`);
  const key = argv[i].slice(2);
  const next = argv[i + 1];
  const hasValue = next !== undefined && !next.startsWith('--');
  if (key === 'routes') {
    if (!hasValue) fail('--routes attend au moins une route');
    while (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) options.routes.push(argv[i += 1]);
  } else if (REPEATED.includes(key) || SINGLE.includes(key)) {
    if (!hasValue) fail(`--${key} attend une valeur`);
    if (REPEATED.includes(key)) options[key].push(next); else options[key] = next;
    i += 1;
  } else {
    fail(`option inconnue : --${key}`);
  }
}
const positive = (name, fallback) => {
  if (options[name] === undefined) return fallback;
  const value = Number(options[name]);
  if (!Number.isFinite(value) || value < 0) fail(`--${name} attend un nombre positif, reçu : ${options[name]}`);
  return value;
};
const settings = {
  attente: positive('attente', 800),
  ralenti: positive('ralenti', 4) || 1,
  port: positive('port', 4178),
  largeurs: String(options.largeurs || '1280,375').split(',').map(Number),
  cookies: [],
  base: null,
};
if (settings.largeurs.some((width) => !Number.isInteger(width) || width < 200)) fail(`--largeurs attend des entiers séparés par des virgules, reçu : ${options.largeurs}`);

const HERE = dirname(fileURLToPath(import.meta.url));
const MESURE = readFileSync(join(HERE, 'mesure-dom.js'), 'utf8');

if (mode !== 'servir') {
  if (!options.base) fail('--base manque');
  try { settings.base = new URL(options.base); } catch { fail(`--base n'est pas une URL : ${options.base}`); }
  if (options['routes-fichier']) {
    if (!existsSync(options['routes-fichier'])) fail(`--routes-fichier introuvable : ${options['routes-fichier']}`);
    options.routes.push(...readFileSync(options['routes-fichier'], 'utf8').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#')));
  }
  if (!options.routes.length) fail('aucune route : --routes / /tarifs … ou --routes-fichier <fichier>');
  if ((mode === 'panne' || mode === 'muette') && !options.bloquer.length) fail(`le mode ${mode} demande au moins un --bloquer '<motif>'`);
  const pairs = [...options.cookie];
  if (options['cookie-fichier']) {
    if (!existsSync(options['cookie-fichier'])) fail(`--cookie-fichier introuvable : ${options['cookie-fichier']}`);
    pairs.push(...readFileSync(options['cookie-fichier'], 'utf8').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#')));
  }
  pairs.forEach((pair, index) => {
    const cut = pair.indexOf('=');
    // Le contenu n'est jamais affiché : ce peut être un secret.
    if (cut < 1) fail(`cookie n° ${index + 1} : attendu nom=valeur`);
    settings.cookies.push({ name: pair.slice(0, cut), value: pair.slice(cut + 1) });
  });
  if (typeof WebSocket !== 'function') fail(`Node ${process.version} n'a pas de WebSocket intégré : il faut Node 22 ou plus`);
}

// ---------- Navigateur ----------
function findChrome() {
  const candidates = [options.chrome, process.env.CHROME_PATH];
  const home = homedir();
  if (process.platform === 'darwin') {
    for (const app of ['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser', 'Google Chrome Canary']) {
      candidates.push(`/Applications/${app}.app/Contents/MacOS/${app}`, `${home}/Applications/${app}.app/Contents/MacOS/${app}`);
    }
  } else if (process.platform === 'win32') {
    for (const root of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) {
      if (root) candidates.push(`${root}\\Google\\Chrome\\Application\\chrome.exe`, `${root}\\Microsoft\\Edge\\Application\\msedge.exe`);
    }
  } else {
    candidates.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium');
  }
  // Un Chromium téléchargé par Playwright fait aussi l'affaire : son dossier par défaut, ou celui
  // que nomme PLAYWRIGHT_BROWSERS_PATH (images Docker, intégration continue, sessions cloud).
  const caches = [process.env.PLAYWRIGHT_BROWSERS_PATH,
    process.platform === 'darwin' ? `${home}/Library/Caches/ms-playwright` : `${home}/.cache/ms-playwright`,
    process.platform === 'win32' && process.env.LOCALAPPDATA ? `${process.env.LOCALAPPDATA}\\ms-playwright` : null,
    '/ms-playwright'];
  for (const cache of caches) {
    if (!cache || !existsSync(cache)) continue;
    for (const dir of readdirSync(cache).filter((name) => /^chromium-\d+$/.test(name)).sort().reverse()) {
      for (const sub of ['chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium',
        'chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-linux/chrome', 'chrome-linux64/chrome', 'chrome-win/chrome.exe', 'chrome-win64/chrome.exe']) {
        candidates.push(join(cache, dir, sub));
      }
    }
  }
  return candidates.find((path) => path && existsSync(path));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Rejette si `promise` n'a pas abouti après `ms` : aucun appel au navigateur n'attend sans fin. */
const within = (promise, ms, what) => {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${what} : pas de réponse en ${Math.round(ms / 1000)} s`)), ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
};

async function launch(executable) {
  const profile = mkdtempSync(join(tmpdir(), 'ux-audit-chrome-'));
  const child = spawn(executable, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const exited = new Promise((resolve) => child.once('exit', resolve));
  let socket = null;
  let closed = false;
  /** Arrête le navigateur, attend sa fin, puis supprime son profil jetable. Sans effet la 2e fois. */
  const close = async () => {
    if (closed) return;
    closed = true;
    try { if (socket) socket.close(); } catch { /* déjà fermé */ }
    try { child.kill('SIGKILL'); } catch { /* déjà arrêté */ }
    await Promise.race([exited, sleep(5000)]);
    // Le profil est le nôtre : créé plus haut par mkdtemp, rien d'autre n'y vit.
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* laissé au nettoyage du système */ }
  };

  try {
    const endpoint = await new Promise((resolve, reject) => {
      let buffer = '';
      const timer = setTimeout(() => reject(new Error('le navigateur n\'a pas ouvert son port de pilotage en 30 s')), 30000);
      const onData = (chunk) => {
        buffer = (buffer + chunk).slice(-4000);
        const match = buffer.match(/DevTools listening on (ws:\/\/\S+)/);
        if (!match) return;
        clearTimeout(timer);
        child.stderr.off('data', onData);
        child.stderr.resume(); // la suite du journal est jetée, sans bloquer le navigateur
        resolve(match[1]);
      };
      child.stderr.on('data', onData);
      child.once('error', (error) => { clearTimeout(timer); reject(new Error(`lancement du navigateur impossible : ${error.message}`)); });
      exited.then((code) => { clearTimeout(timer); reject(new Error(`le navigateur s'est arrêté (code ${code}) : ${buffer.slice(-300)}`)); });
    });

    socket = new WebSocket(endpoint);
    await within(new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = () => reject(new Error('connexion au navigateur refusée'));
    }), 15000, 'connexion au navigateur');
  } catch (error) {
    await close();
    throw error;
  }

  let nextId = 0;
  const pending = new Map();
  const listeners = new Set();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== undefined && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
    } else if (message.method) {
      listeners.forEach((listener) => listener(message));
    }
  };
  // Navigateur planté ou fermé : tout ce qui attendait une réponse échoue tout de suite.
  socket.onclose = () => {
    pending.forEach(({ reject }) => reject(new Error('le navigateur a fermé la connexion')));
    pending.clear();
  };
  const send = (method, params = {}, sessionId, timeout = 45000) => {
    if (socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error('le navigateur a fermé la connexion'));
    nextId += 1;
    const id = nextId;
    const answer = new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
    return within(answer, timeout, method).finally(() => pending.delete(id));
  };
  return { send, listeners, close };
}

/** Une page : sa session, de quoi naviguer, évaluer et attendre un événement. */
async function openPage(browser, width) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params, timeout) => browser.send(method, params, sessionId, timeout);
  const mobile = width < 500;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height: mobile ? 812 : 800, deviceScaleFactor: mobile ? 2 : 1, mobile });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  for (const cookie of settings.cookies) await send('Network.setCookie', { ...cookie, url: settings.base.origin });

  /** Écoute les événements de cette page ; renvoie de quoi arrêter l'écoute. */
  const on = (method, handler) => {
    const listener = (message) => { if (message.sessionId === sessionId && message.method === method) handler(message.params); };
    browser.listeners.add(listener);
    return () => browser.listeners.delete(listener);
  };
  const once = (method, timeout) => new Promise((resolve) => {
    const timer = setTimeout(() => { off(); resolve(false); }, timeout);
    const off = on(method, () => { clearTimeout(timer); off(); resolve(true); });
  });
  const evaluate = async (expression, { awaitPromise = false, timeout = 45000 } = {}) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise }, timeout);
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };
  /** Navigue et attend la fin du chargement (30 s au plus), puis la pause --attente. */
  const goto = async (route, { wait = true } = {}) => {
    const url = new URL(route, settings.base).href;
    const loaded = once('Page.loadEventFired', 30000);
    const { errorText } = await send('Page.navigate', { url }, 60000);
    if (errorText) throw new Error(`${url} : ${errorText}`);
    if (!wait) return url;
    if (!(await loaded)) console.error(`  (chargement de ${route} non terminé après 30 s : mesure prise en l'état)`);
    await sleep(settings.attente);
    return url;
  };
  const closePage = () => browser.send('Target.closeTarget', { targetId }).catch(() => {});
  return { send, on, evaluate, goto, closePage, sessionId, width };
}

// ---------- Expressions évaluées dans la page ----------
/** Ce qu'une vue montre à un instant donné : indicateurs d'attente, statuts, « Réessayer ». */
const ETAT = `(() => {
  if (!document.body) return null;
  const roots = [document];
  for (const root of roots) for (const el of root.querySelectorAll('*')) if (el.shadowRoot) roots.push(el.shadowRoot);
  const visible = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const all = (selector) => roots.flatMap((root) => [...root.querySelectorAll(selector)]);
  const count = (selector) => all(selector).filter(visible).length;
  const main = document.querySelector('main') || document.body;
  return {
    squelettes: count('[class*="skeleton" i], [class*="shimmer" i], [data-slot="skeleton"]'),
    ariaBusy: all('[aria-busy="true"]').length,
    spinners: count('[class*="spinner" i], [class*="loader" i], [class*="loading" i], [class*="animate-spin"], progress, [role="progressbar"]'),
    statuts: all('[role="status"], [role="alert"], [aria-live]').map((el) => el.textContent.trim().replace(/\\s+/g, ' ').slice(0, 80)).filter(Boolean).slice(0, 4),
    reessayer: all('button, a, [role="button"]').filter(visible).filter((el) => /r[ée]essayer|retry|try again|erneut|riprova|reintentar/i.test(el.textContent)).length,
    texte: (main.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 100),
  };
})()`;

/** Animations réellement en cours : CSS, Web Animations et View Transitions. */
const EN_COURS = `document.getAnimations({ subtree: true })
  .filter((animation) => animation.playState === 'running')
  .map((animation) => {
    const timing = animation.effect && animation.effect.getComputedTiming ? animation.effect.getComputedTiming() : {};
    const el = animation.effect && animation.effect.target;
    const cls = el ? String((el.className && el.className.baseVal) || el.className || '').trim().split(/\\s+/).slice(0, 2).join('.') : '';
    return {
      nom: animation.animationName || animation.transitionProperty || animation.constructor.name,
      duree: timing.duration,
      repetitions: timing.iterations === Infinity ? 'infinite' : timing.iterations,
      cible: el ? el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (cls ? '.' + cls : '') : '',
    };
  })
  .filter((animation) => typeof animation.duree === 'number' && animation.duree > 1)`;

/** Défile la page de haut en bas pendant 2 s et compte les images et les tâches longues. */
const FLUIDITE = `new Promise((resolve) => {
  const tasks = [];
  let observer = null;
  try { observer = new PerformanceObserver((list) => list.getEntries().forEach((entry) => tasks.push(Math.round(entry.duration)))); observer.observe({ entryTypes: ['longtask'] }); } catch (error) { /* pas de longtask ici */ }
  const scroller = document.scrollingElement || document.documentElement;
  const distance = Math.max(0, scroller.scrollHeight - innerHeight);
  const duration = 2000;
  const deltas = [];
  let start = 0;
  let previous = 0;
  const frame = (now) => {
    if (!start) { start = now; previous = now; }
    else { deltas.push(now - previous); previous = now; }
    const progress = Math.min(1, (now - start) / duration);
    scroller.scrollTop = distance * progress;
    if (progress < 1) { requestAnimationFrame(frame); return; }
    if (observer) observer.disconnect();
    scroller.scrollTop = 0;
    const elapsed = now - start;
    resolve({
      defilement: distance,
      images: deltas.length,
      imagesParSeconde: Math.round((deltas.length / elapsed) * 10000) / 10,
      pireImage: Math.round(Math.max(0, ...deltas)),
      imagesDePlusDe50ms: deltas.filter((delta) => delta > 50).length,
      tachesLongues: tasks.length,
      plusLongueTache: Math.max(0, ...tasks),
    });
  };
  requestAnimationFrame(frame);
})`;

// ---------- Modes de mesure ----------
async function main() {
  const executable = findChrome();
  if (!executable) fail('aucun Chrome, Chromium ou Edge trouvé : passe --chrome <chemin> ou CHROME_PATH');
  const out = options.out || mkdtempSync(join(tmpdir(), 'ux-motion-audit-'));
  mkdirSync(join(out, mode), { recursive: true });
  const save = (name, data) => writeFileSync(join(out, mode, name), JSON.stringify(data, null, 2));
  // Nom de fichier lisible, plus une empreinte : « /a-b » et « /a/b » ne s'écrasent pas.
  const slug = (route) => {
    const readable = route.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '').slice(0, 60) || 'racine';
    return `${readable}-${createHash('sha1').update(route).digest('hex').slice(0, 6)}`;
  };
  const load = loadavg()[0];
  const cores = cpus().length;
  console.log(`Résultats : ${join(out, mode)}`);
  if (mode === 'fluidite' || mode === 'lent') {
    console.log(`Charge de la machine : ${load.toFixed(1)} sur ${cores} cœurs${load > cores * 2 ? ' — SATURÉE : les temps ci-dessous ne valent rien, reporte la mesure' : ''}`);
  }

  const browser = await launch(executable);
  // Ctrl-C ou arrêt demandé par un agent : le navigateur et son profil partent avec nous.
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.once(signal, () => { browser.close().finally(() => process.exit(signal === 'SIGINT' ? 130 : 143)); });
  }
  const summary = [];
  let problems = 0;
  try {
    for (const width of settings.largeurs) {
      for (const route of options.routes) {
        const row = { route, largeur: width };
        let page = null;
        try {
          page = await openPage(browser, width);
          if (mode === 'vues' || mode === 'reduit') {
            if (mode === 'reduit') await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
            await page.goto(route);
            const measure = await page.evaluate(MESURE, { timeout: 120000 });
            row.pointeur = await page.evaluate('matchMedia("(pointer: coarse)").matches ? "coarse" : "fine"');
            if (mode === 'vues') {
              row.fichier = `${slug(route)}-${width}.json`;
              save(row.fichier, measure);
              row.synthese = measure.synthese;
              const s = measure.synthese;
              console.log(`${width} ${route}  cibles:${s.cibles} sous44:${s.ciblesSous44} sous24:${s.ciblesSous24} zonesMortes:${s.ciblesTropProches} nonSondées:${s.ciblesNonSondees} horsBarème:${s.mouvementsHorsBareme} courbes:${s.courbesHorsReferentiel} menus>7:${s.menusDePlusDe7} sansReducedMotion:${s.racinesSansReducedMotion} champs<16px:${measure.formulaires.champsSous16px.length} sansLabel:${measure.formulaires.champsSansLabel.length} débord:${s.debordementHorizontal} fauxLiens:${s.fauxLiens} sautsTitre:${s.sautsDeTitre} pointeur:${row.pointeur}`);
            } else {
              const still = Array.isArray(measure.reducedMotion.mouvementsEncoreActifs) ? measure.reducedMotion.mouvementsEncoreActifs : null;
              row.emule = measure.reducedMotion.actifMaintenant;
              row.mouvementsEncoreActifs = still;
              row.animationsEnCours = await page.evaluate(EN_COURS);
              row.racinesSansRegle = measure.reducedMotion.racinesSansRegle;
              const moving = (still ? still.length : 0) + row.animationsEnCours.length;
              if (!row.emule || moving) problems += 1;
              console.log(`${width} ${route}  ${row.emule ? '' : 'ÉMULATION REFUSÉE '}css:${still ? still.length : '?'} enCours:${row.animationsEnCours.length}${moving ? '  ← bouge encore' : ''}`);
            }
          } else if (mode === 'lent') {
            await page.send('Network.setCacheDisabled', { cacheDisabled: true });
            // « Slow 3G » de Chrome DevTools : 2 s de latence, 50 Ko/s. Commande marquée dépréciée
            // dans les Chrome récents, gardée parce que les plus anciens n'ont qu'elle.
            await page.send('Network.emulateNetworkConditions', { offline: false, latency: 2000, downloadThroughput: 50 * 1024, uploadThroughput: 50 * 1024 });
            row.instants = await sample(page, route, [100, 400, 2000, 10000], false);
          } else if (mode === 'panne') {
            // `urls` dans les Chrome d'aujourd'hui, `urlPatterns` quand `urls` aura disparu.
            await page.send('Network.setBlockedURLs', { urls: options.bloquer })
              .catch(() => page.send('Network.setBlockedURLs', { urlPatterns: options.bloquer.map((urlPattern) => ({ urlPattern, block: true })) }));
            row.instants = await sample(page, route, [2000, 12000], true);
            if (!row.instants.at(-1)?.reessayer) { problems += 1; console.log('    ← pas de « Réessayer » après la panne'); }
          } else if (mode === 'muette') {
            // Les requêtes interceptées ne sont jamais relâchées : l'API ne répond pas.
            // Le document, lui, passe toujours, même si le motif le couvre.
            page.on('Fetch.requestPaused', (params) => {
              if (params.resourceType === 'Document') page.send('Fetch.continueRequest', { requestId: params.requestId }).catch(() => {});
            });
            await page.send('Fetch.enable', { patterns: options.bloquer.map((urlPattern) => ({ urlPattern })) });
            row.instants = await sample(page, route, [2000, 10000, 20000, 30000], false);
            const last = row.instants.at(-1);
            if (last && !last.reessayer && (last.squelettes || last.spinners || last.ariaBusy)) { problems += 1; console.log('    ← charge encore à 30 s, sans erreur ni « Réessayer »'); }
          } else if (mode === 'fluidite') {
            await page.goto(route);
            await page.send('Emulation.setCPUThrottlingRate', { rate: settings.ralenti });
            row.ralenti = settings.ralenti;
            Object.assign(row, await page.evaluate(FLUIDITE, { awaitPromise: true, timeout: 30000 }));
            if (row.imagesParSeconde < 55 || row.tachesLongues) problems += 1;
            console.log(`${width} ${route}  ×${row.ralenti}  ${row.imagesParSeconde} images/s  pire:${row.pireImage} ms  >50ms:${row.imagesDePlusDe50ms}  tâches longues:${row.tachesLongues} (max ${row.plusLongueTache} ms)  défilement:${row.defilement} px`);
          }
        } catch (error) {
          row.erreur = String(error.message || error);
          problems += 1;
          console.log(`${width} ${route}  ERREUR : ${row.erreur.slice(0, 200)}`);
        }
        summary.push(row);
        if (page) await page.closePage();
      }
    }
  } finally {
    await browser.close();
  }
  save('_synthese.json', { mode, base: settings.base.origin, largeurs: settings.largeurs, chargeMachine: load, coeurs: cores, vues: summary });
  console.log(`${summary.length} mesures, ${problems} ${mode === 'vues' ? 'en erreur (les écarts se lisent dans chaque ligne)' : 'à regarder'}. Synthèse : ${join(out, mode, '_synthese.json')}`);

  /** Navigue puis relève l'état de la vue aux instants donnés (ms après le départ, ou après le chargement). */
  async function sample(page, route, times, afterLoad) {
    const rows = [];
    // Sans attente du chargement, la navigation part et les relevés commencent tout de suite.
    let start = Date.now();
    const navigation = page.goto(route, { wait: afterLoad }).catch((error) => { rows.push({ erreur: String(error.message || error) }); });
    if (afterLoad) { await navigation; start = Date.now(); }
    for (const time of times) {
      await sleep(Math.max(0, time - (Date.now() - start)));
      const state = await page.evaluate(ETAT).catch(() => null); // la page change de document : pas encore d'état
      rows.push({ ms: time, ...(state || { vide: true }) });
      console.log(`${page.width} ${route} @${time} ms  ${state
        ? `squelettes:${state.squelettes} busy:${state.ariaBusy} spinners:${state.spinners} réessayer:${state.reessayer} statuts:${JSON.stringify(state.statuts)} « ${state.texte.slice(0, 60)} »`
        : 'page encore vide'}`);
    }
    await navigation;
    return rows;
  }
}

// ---------- Départ (en fin de fichier : tout ce qui précède est défini) ----------
if (mode === 'servir') {
  const server = createServer((request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (request.method === 'OPTIONS') { response.writeHead(204).end(); return; }
    if (request.url.split('?')[0] !== '/mesure-dom.js') { response.writeHead(404).end(); return; }
    response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(MESURE);
  });
  server.once('error', (error) => {
    console.error(error.code === 'EADDRINUSE' ? `✗ le port ${settings.port} est déjà pris : passe --port <n>` : `✗ ${error.message}`);
    process.exit(1);
  });
  server.listen(settings.port, '127.0.0.1', () => {
    console.log(`mesure-dom.js servi sur http://127.0.0.1:${settings.port}/mesure-dom.js (Ctrl-C pour arrêter)`);
    console.log(`Dans la page : eval(await (await fetch('http://127.0.0.1:${settings.port}/mesure-dom.js')).text())`);
    console.log('Si la page l\'interdit (CSP connect-src ou unsafe-eval), utilise le mode « vues ».');
  });
} else {
  try {
    await main();
  } catch (error) {
    // main() a déjà fermé le navigateur s'il était lancé.
    console.error(`✗ ${error.message || error}`);
    process.exit(1);
  }
}
