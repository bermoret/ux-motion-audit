/*
 * Mesures UX et mouvement dans une page qui tourne.
 *
 * Usage : coller ce fichier dans la console, ou l'évaluer avec un outil
 * d'automatisation de navigateur. L'expression renvoie un objet JSON-sérialisable.
 * À relancer pour chaque vue, à 375 px et 1280 px de large, dans chaque état ouvert
 * (menu déplié, modale ouverte), puis avec prefers-reduced-motion émulé.
 * `mesure-emulee.mjs` fait ces passes sur une liste de routes sans rien injecter à la main ;
 * ne copie pas ce fichier dans le projet audité.
 *
 * Sortie : { page, fenetre, synthese, cibles: { sous24, sous44, tropProches, toutes },
 *   mouvements, reducedMotion, focus, survol, menus, chargement, formulaires, zoom }.
 * Poser `window.__uxAuditCompact = true` avant de lancer retire `cibles.toutes`
 * (la liste complète), pour une sortie qui tient dans la réponse d'un outil.
 *
 * Champ masqué : une case ou un radio visuellement masqué (sr-only, 1 px, opacité 0)
 * est mesuré par la zone de son label visible, avec `mesure: "sondée (label)"`.
 *
 * Shadow DOM : le script traverse les shadow roots ouverts (composants web, Lit,
 * Stencil…). Chaque élément est décrit avec la chaîne de ses hôtes
 * (« carte>bouton » div.piste). Les shadow roots fermés et les iframes ne sont pas lus.
 *
 * Pour mesurer la zone réelle d'une cible, le script la fait défiler dans la fenêtre,
 * la sonde, puis remet chaque défilement où il était : la page peut bouger un instant.
 *
 * Pour limiter la mesure à une partie de la page, poser avant de lancer :
 *   window.__uxAuditScope = document.querySelector('main')   (un élément ou un sélecteur)
 *
 * Le script mesure, il ne juge pas tout : chaque entrée signalée se confirme à la source.
 */
(() => {
  const TARGET_MIN = 44;
  const TARGET_FLOOR = 24;
  const GAP_MIN = 8;
  const MENU_MAX = 7;
  const MAX_DURATION = 480;
  const REFERENCE_DURATIONS = [30, 120, 160, 176, 200, 220, 320, 360, 384, 480];
  const REFERENCE_CURVES = {
    'cubic-bezier(0.22, 1, 0.36, 1)': 'entrée',
    'cubic-bezier(0.65, 0, 0.35, 1)': 'déplacement',
    'cubic-bezier(0.55, 0, 1, 0.45)': 'sortie',
  };
  const LAYOUT_PROPERTIES = /^(all|width|height|top|left|right|bottom|inset.*|margin.*|padding.*|inline-size|block-size)$/;
  const TARGET_SELECTOR = [
    'a[href]', 'button', 'input:not([type="hidden"])', 'select', 'textarea', 'summary',
    '[role="button"]', '[role="link"]', '[role="tab"]', '[role="menuitem"]',
    '[role="menuitemcheckbox"]', '[role="menuitemradio"]', '[role="option"]', '[role="switch"]',
    '[role="checkbox"]', '[role="radio"]', '[role="slider"]', '[onclick]',
    '[tabindex]:not([tabindex="-1"])', '[contenteditable="true"]',
  ].join(',');

  const round = (n) => Math.round(n * 10) / 10;

  // ---------- Parcours du document, shadow roots ouverts compris ----------
  const scopeOption = window.__uxAuditScope;
  const scope = scopeOption instanceof Element
    ? scopeOption
    : (typeof scopeOption === 'string' && document.querySelector(scopeOption)) || document.body;

  const all = [];        // tous les éléments du périmètre, dans l'ordre du document
  const shadowRoots = []; // les shadow roots rencontrés
  const collect = (root) => {
    for (const el of root.querySelectorAll('*')) {
      all.push(el);
      if (el.shadowRoot) {
        shadowRoots.push(el.shadowRoot);
        collect(el.shadowRoot);
      }
    }
  };
  all.push(scope);
  if (scope.shadowRoot) {
    shadowRoots.push(scope.shadowRoot);
    collect(scope.shadowRoot);
  }
  collect(scope);

  /** Parent dans l'arbre composé : d'un shadow root, on remonte à son hôte. */
  const parentOf = (node) => (node.parentNode instanceof ShadowRoot ? node.parentNode.host : node.parentNode);
  /** `el` contient-il `node`, en traversant les shadow roots ? */
  const holds = (el, node) => {
    for (let n = node; n; n = parentOf(n)) if (n === el) return true;
    return false;
  };
  /** Élément le plus profond sous un point : `elementFromPoint` s'arrête à l'hôte. */
  const deepElementFromPoint = (x, y) => {
    let el = document.elementFromPoint(x, y);
    while (el && el.shadowRoot) {
      const inner = el.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === el) break;
      el = inner;
    }
    return el;
  };
  const hostChain = (el) => {
    const hosts = [];
    for (let root = el.getRootNode(); root instanceof ShadowRoot; root = root.host.getRootNode()) {
      hosts.unshift(root.host.tagName.toLowerCase());
    }
    return hosts.join('>');
  };

  const describe = (el) => {
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && parts.length < 4) {
      let part = node.tagName.toLowerCase();
      if (node.id) { parts.unshift(`${part}#${node.id}`); break; }
      const cls = typeof node.className === 'string' ? node.className.trim().split(/\s+/).filter(Boolean).slice(0, 2) : [];
      if (cls.length) part += '.' + cls.join('.');
      parts.unshift(part);
      node = node.parentElement; // s'arrête au bord du shadow root : les hôtes sont dans le préfixe
    }
    const hosts = hostChain(el);
    return hosts ? `${hosts} » ${parts.join(' > ')}` : parts.join(' > ');
  };

  const labelOf = (el) => (
    el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('alt') ||
    // Case ou radio : son texte est celui de son label, pas sa valeur (« on »).
    (el.innerText || (el.labels && el.labels[0] && el.labels[0].innerText) || el.value || el.getAttribute('placeholder') || '').trim()
  ).replace(/\s+/g, ' ').slice(0, 60);

  const isVisible = (el) => {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const style = getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none';
  };

  const inViewport = (x, y) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight;

  // ---------- Défilement : amener une cible à l'écran, puis tout remettre ----------
  const scrollersOf = (el) => {
    const list = [];
    for (let node = parentOf(el); node && node.nodeType === 1; node = parentOf(node)) {
      if (node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth) {
        list.push([node, node.scrollLeft, node.scrollTop]);
      }
    }
    return list;
  };
  /** Exécute `measure` avec `el` au centre de la fenêtre, puis restaure les défilements. */
  const inView = (el, measure) => {
    const pageX = scrollX;
    const pageY = scrollY;
    const scrollers = scrollersOf(el);
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    try {
      return measure();
    } finally {
      scrollers.forEach(([node, left, top]) => { node.scrollLeft = left; node.scrollTop = top; });
      scrollTo(pageX, pageY);
    }
  };

  // Zone cliquable réelle : on sonde autour du centre tant que le point touche encore la cible
  // (ses pseudo-éléments comptent, ce qui capte les zones agrandies par ::before / ::after).
  const owns = (el, x, y) => {
    if (!inViewport(x, y)) return false;
    const hit = deepElementFromPoint(x, y);
    if (!hit) return false;
    if (holds(el, hit)) return true;
    const label = hit.closest && hit.closest('label');
    if (!label || label.control !== el) return false;
    // Dans le label, un autre élément interactif (lien « CGU », bouton d'aide) garde son clic.
    const other = hit.closest('a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [tabindex]');
    return !other || other === el;
  };
  /** Label visible d'un champ : c'est lui qu'on touche quand le champ est masqué. */
  const visibleLabelOf = (el) => (el.labels ? [...el.labels].find(isVisible) : null) || null;
  const hitArea = (el) => inView(el, () => {
    let rect = el.getBoundingClientRect();
    let mesure = 'sondée';
    const style = getComputedStyle(el);
    const inert = style.pointerEvents === 'none';
    // Le dessin retenu quand la sonde échoue est toujours celui du champ, jamais celui du label.
    const drawn = { largeur: round(rect.width), hauteur: round(rect.height) };
    // Champ visuellement masqué (sr-only, 1 px, opacité 0, inerte) : la zone réelle est celle
    // de son label, on sonde depuis lui. Un champ visible mais recouvert reste « recouvert ».
    const label = visibleLabelOf(el);
    if (label && (rect.width < 4 || rect.height < 4 || style.opacity === '0' || inert)) {
      rect = label.getBoundingClientRect();
      mesure = 'sondée (label)';
    }
    const [cx, cy] = [rect.left + rect.width / 2, rect.top + rect.height / 2];
    // Une cible inerte (pointer-events: none) sans label ne répond à aucun point : on garde son dessin.
    if (inert && mesure === 'sondée') return { mesure: 'inerte', ...drawn };
    if (!inViewport(cx, cy)) return { mesure: 'hors écran', ...drawn };
    if (!owns(el, cx, cy)) return { mesure: 'recouvert', ...drawn };
    const reach = (dx, dy) => {
      let distance = 0;
      while (distance < 40 && owns(el, cx + dx * (distance + 1), cy + dy * (distance + 1))) distance += 1;
      return distance;
    };
    return {
      mesure,
      largeur: reach(-1, 0) + reach(1, 0) + 1,
      hauteur: reach(0, -1) + reach(0, 1) + 1,
    };
  });

  const isInlineLink = (el) => {
    if (el.tagName !== 'A') return false;
    if (getComputedStyle(el).display !== 'inline') return false;
    const parent = el.parentElement;
    return !!parent && parent.innerText.trim().length > el.innerText.trim().length + 10;
  };

  // ---------- Cibles ----------
  const elements = all.filter((el) => el.matches(TARGET_SELECTOR)).filter(isVisible);
  const targets = elements.map((el) => {
    const rect = el.getBoundingClientRect();
    const area = hitArea(el);
    const width = Math.max(round(rect.width), area.largeur);
    const height = Math.max(round(rect.height), area.hauteur);
    const smallest = Math.min(width, height);
    const inline = isInlineLink(el);
    // Cible transparente mais cliquable : à vérifier (menu fermé laissé dans la page, par exemple).
    const transparent = typeof el.checkVisibility === 'function'
      ? !el.checkVisibility({ opacityProperty: true, checkOpacity: true })
      : false;
    let verdict = 'ok';
    if (inline) verdict = 'lien dans une phrase (exception)';
    else if (smallest < TARGET_FLOOR) verdict = 'SOUS 24 px';
    else if (smallest < TARGET_MIN) verdict = 'sous 44 px';
    return {
      element: describe(el), libelle: labelOf(el), largeur: width, hauteur: height,
      dessin: `${round(rect.width)}×${round(rect.height)}`, mesure: area.mesure, verdict, transparent,
      // Position dans la page, pour comparer deux cibles sans dépendre du défilement.
      rect: { left: rect.left + scrollX, right: rect.right + scrollX, top: rect.top + scrollY, bottom: rect.bottom + scrollY },
    };
  });

  // Deux cibles à moins de 8 px : zone morte, ou zones qui se touchent ? Le dessin ne le dit
  // pas (une zone agrandie par pseudo-élément comble l'écart). On sonde le milieu de
  // l'interstice : s'il appartient à l'une des deux cibles, elles sont jointives.
  const gaps = [];
  let joined = 0;
  for (let i = 0; i < targets.length; i += 1) {
    for (let j = i + 1; j < targets.length; j += 1) {
      const a = targets[i].rect;
      const b = targets[j].rect;
      const dx = Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right));
      const dy = Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom));
      const gap = Math.hypot(dx, dy);
      if (!(gap > 0 && gap < GAP_MIN)) continue;
      if (holds(elements[i], elements[j]) || holds(elements[j], elements[i])) continue;
      const probe = inView(elements[i], () => {
        const ra = elements[i].getBoundingClientRect();
        const rb = elements[j].getBoundingClientRect();
        const mid = (lowA, highA, lowB, highB, apart) => (apart
          ? (Math.min(highA, highB) + Math.max(lowA, lowB)) / 2 // milieu de l'interstice
          : (Math.max(lowA, lowB) + Math.min(highA, highB)) / 2); // milieu du recouvrement
        const x = mid(ra.left, ra.right, rb.left, rb.right, dx > 0);
        const y = mid(ra.top, ra.bottom, rb.top, rb.bottom, dy > 0);
        if (!inViewport(x, y)) return 'non sondé';
        const hit = deepElementFromPoint(x, y);
        return hit && (holds(elements[i], hit) || holds(elements[j], hit)) ? 'jointives' : 'zone morte';
      });
      if (probe === 'jointives') { joined += 1; continue; }
      gaps.push({ a: targets[i].element, b: targets[j].element, ecart: round(gap), sondage: probe });
    }
  }
  targets.forEach((target) => { delete target.rect; });

  // ---------- Mouvements calculés ----------
  const toMs = (value) => value.split(',').map((part) => {
    const text = part.trim();
    return text.endsWith('ms') ? parseFloat(text) : parseFloat(text) * 1000;
  });
  const splitTimings = (value) => value.match(/(?:cubic-bezier|steps|linear)\([^)]*\)|[a-z-]+/g) || [];
  const judgeDuration = (ms) => {
    if (ms === 0) return 'nul';
    if (REFERENCE_DURATIONS.some((ref) => Math.abs(ms - ref) <= 10)) return 'barème';
    if (ms >= 150 && ms <= 250) return 'barème (fourchette menu)';
    if (ms > MAX_DURATION) return 'HORS BARÈME (> 480 ms, sauf boucle de loader)';
    return 'hors barème';
  };
  const judgeCurve = (curve) => {
    if (REFERENCE_CURVES[curve]) return `référentiel (${REFERENCE_CURVES[curve]})`;
    const match = curve.match(/cubic-bezier\(([^)]+)\)/);
    if (match) {
      const [, y1, , y2] = match[1].split(',').map(Number);
      if (y1 > 1 || y1 < 0 || y2 > 1 || y2 < 0) return 'HORS RÉFÉRENTIEL : dépassement (ressort)';
    }
    return 'hors référentiel';
  };

  const signatures = new Map();
  const record = (key, entry, el) => {
    if (!signatures.has(key)) signatures.set(key, { ...entry, occurrences: 0, exemples: [] });
    const item = signatures.get(key);
    item.occurrences += 1;
    const where = describe(el);
    if (item.exemples.length < 3 && !item.exemples.includes(where)) item.exemples.push(where);
  };

  const stillMoving = [];
  const movingRoots = new Set(); // racines (document ou shadow root) où quelque chose bouge
  all.forEach((el) => {
    [null, '::before', '::after'].forEach((pseudo) => {
      const style = getComputedStyle(el, pseudo);
      if (pseudo && style.content === 'none') return;
      const suffix = pseudo || '';

      const durations = toMs(style.transitionDuration);
      if (durations.some((ms) => ms > 0)) {
        const properties = style.transitionProperty.split(',').map((p) => p.trim());
        const timings = splitTimings(style.transitionTimingFunction);
        properties.forEach((property, index) => {
          const ms = durations[index % durations.length];
          if (ms === 0) return;
          const curve = timings[index % timings.length] || 'ease';
          const flags = [];
          if (LAYOUT_PROPERTIES.test(property)) flags.push(property === 'all' ? 'transition: all (TRA-08)' : 'propriété de mise en page (TRA-09)');
          record(`t|${property}|${ms}|${curve}`, {
            type: 'transition', propriete: property, duree: ms, verdictDuree: judgeDuration(ms),
            courbe: curve, verdictCourbe: judgeCurve(curve), alertes: flags,
          }, el);
          movingRoots.add(el.getRootNode());
          if (ms > 1) stillMoving.push(`${describe(el)}${suffix} : transition ${property} ${ms} ms`);
        });
      }

      if (style.animationName && style.animationName !== 'none') {
        const names = style.animationName.split(',').map((n) => n.trim());
        const animDurations = toMs(style.animationDuration);
        const iterations = style.animationIterationCount.split(',').map((n) => n.trim());
        const timings = splitTimings(style.animationTimingFunction);
        names.forEach((name, index) => {
          const ms = animDurations[index % animDurations.length];
          const count = iterations[index % iterations.length];
          const curve = timings[index % timings.length] || 'ease';
          const flags = [];
          if (count === 'infinite') flags.push('boucle infinie (tolérée pour un loader seulement)');
          record(`a|${name}|${ms}|${curve}|${count}`, {
            type: 'animation', nom: name, duree: ms, verdictDuree: judgeDuration(ms),
            courbe: curve, verdictCourbe: judgeCurve(curve), repetitions: count, alertes: flags,
          }, el);
          movingRoots.add(el.getRootNode());
          if (ms > 1) stillMoving.push(`${describe(el)}${suffix} : animation ${name} ${ms} ms`);
        });
      }
    });
  });

  // ---------- Feuilles de style : reduced motion, focus, survol ----------
  // Une feuille du document ne s'applique pas dans un shadow root : chaque racine est lue à part
  // (feuilles liées et feuilles adoptées), et une racine qui bouge sans règle reduced-motion
  // est signalée.
  let reducedMotionRules = 0;
  let hoverMediaRules = 0;
  let unreadableSheets = 0;
  let focusVisibleRules = 0;
  let hoverRulesOutsideMedia = 0;
  const outlineRemoved = [];
  const outlineNoneElsewhere = [];
  const rootsWithoutReducedMotion = [];
  const rootName = (root) => (root instanceof ShadowRoot ? root.host.tagName.toLowerCase() : 'document');
  const push = (list, value, max = 40) => { if (list.length < max && !list.includes(value)) list.push(value); };

  const walk = (rules, insideHoverMedia, state) => {
    [...rules].forEach((rule) => {
      const condition = rule.conditionText || (rule.media && rule.media.mediaText) || '';
      if (condition.includes('prefers-reduced-motion')) { reducedMotionRules += 1; state.reducedMotion = true; }
      const hoverMedia = insideHoverMedia || /\(\s*(any-)?hover\s*:\s*hover\s*\)/.test(condition);
      if (hoverMedia && !insideHoverMedia) hoverMediaRules += 1;
      if (rule.selectorText && rule.style) {
        const where = state.name === 'document' ? rule.selectorText : `${state.name} » ${rule.selectorText}`;
        if (rule.selectorText.includes(':focus-visible')) focusVisibleRules += 1;
        if (rule.selectorText.includes(':hover') && !hoverMedia) hoverRulesOutsideMedia += 1;
        const noOutline = rule.style.outlineStyle === 'none' || rule.style.outlineWidth === '0px' || rule.style.outline === 'none';
        if (/:focus(?!-within)/.test(rule.selectorText)) {
          const replaced = rule.style.boxShadow || rule.style.borderColor || rule.style.backgroundColor;
          if (noOutline && !replaced) push(outlineRemoved, where);
        } else if (noOutline) {
          // Contour retiré hors focus : conforme seulement si une règle :focus-visible le remplace.
          push(outlineNoneElsewhere, where);
        }
      }
      if (rule.cssRules) walk(rule.cssRules, hoverMedia, state);
    });
  };
  [document, ...shadowRoots].forEach((root) => {
    const state = { name: rootName(root), reducedMotion: false };
    [...(root.styleSheets || []), ...(root.adoptedStyleSheets || [])].forEach((sheet) => {
      try { walk(sheet.cssRules, false, state); } catch (error) { unreadableSheets += 1; }
    });
    if (!state.reducedMotion && movingRoots.has(root)) push(rootsWithoutReducedMotion, state.name, 200);
  });

  // ---------- Menus et choix ----------
  const menus = [];
  all.filter((el) => el.matches('[role="menu"], [role="listbox"], [role="tablist"], [role="radiogroup"], nav ul, nav ol, select'))
    .filter(isVisible)
    .forEach((menu) => {
      const items = menu.matches('select')
        ? menu.querySelectorAll('option')
        : menu.querySelectorAll(':scope > li, :scope > [role="menuitem"], :scope > [role="option"], :scope > [role="tab"], :scope > [role="radio"], :scope > * > [role="menuitem"]');
      if (items.length > MENU_MAX) menus.push({ element: describe(menu), entrees: items.length });
    });

  // ---------- Chargement et annonces ----------
  const count = (selector) => all.filter((el) => el.matches(selector)).length;
  const viewport = document.querySelector('meta[name="viewport"]');
  const viewportContent = viewport ? viewport.getAttribute('content') || '' : '';
  const fields = all.filter((el) => el.matches('input:not([type="hidden"]), select, textarea')).filter(isVisible);
  const smallFields = fields
    .filter((el) => !/^(checkbox|radio|range|submit|button)$/.test(el.type || ''))
    .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16)
    .map((el) => ({ element: describe(el), taille: getComputedStyle(el).fontSize }));
  const unlabeledFields = fields
    .filter((el) => !/^(submit|button)$/.test(el.type || ''))
    .filter((el) => !(el.labels && el.labels.length) && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby'))
    .map(describe);

  const reducedNow = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const movements = [...signatures.values()].sort((a, b) => b.occurrences - a.occurrences);
  const small = targets.filter((t) => t.verdict === 'sous 44 px');
  const tiny = targets.filter((t) => t.verdict === 'SOUS 24 px');

  return {
    page: location.href,
    fenetre: `${innerWidth}×${innerHeight}`,
    synthese: {
      elements: all.length,
      racinesShadow: shadowRoots.length,
      cibles: targets.length,
      ciblesSous44: small.length,
      ciblesSous24: tiny.length,
      ciblesTropProches: gaps.length,
      ciblesJointives: joined,
      ciblesTransparentes: targets.filter((t) => t.transparent).length,
      ciblesNonSondees: targets.filter((t) => !t.mesure.startsWith('sondée')).length,
      ciblesSondeesParLabel: targets.filter((t) => t.mesure === 'sondée (label)').length,
      mouvementsDistincts: movements.length,
      mouvementsHorsBareme: movements.filter((m) => m.verdictDuree.includes('hors') || m.verdictDuree.includes('HORS')).length,
      courbesHorsReferentiel: movements.filter((m) => m.verdictCourbe.toLowerCase().includes('hors')).length,
      menusDePlusDe7: menus.length,
      reglesReducedMotion: reducedMotionRules,
      racinesSansReducedMotion: rootsWithoutReducedMotion.length,
      feuillesIllisibles: unreadableSheets,
    },
    // `mesure` : « sondée » = zone réelle ; « recouvert », « inerte » ou « hors écran » = le dessin
    // seul, à confirmer à la main. `tropProches` : seulement les zones mortes confirmées par sondage.
    // `window.__uxAuditCompact = true` retire `toutes`, la liste complète.
    cibles: window.__uxAuditCompact === true
      ? { sous24: tiny, sous44: small, tropProches: gaps }
      : { sous24: tiny, sous44: small, tropProches: gaps, toutes: targets },
    mouvements: movements,
    reducedMotion: {
      actifMaintenant: reducedNow,
      reglesDansLesFeuilles: reducedMotionRules,
      // Racines (document ou hôte d'un shadow root) où quelque chose bouge sans aucune règle
      // prefers-reduced-motion. Un mouvement piloté en JavaScript ne se voit pas ici.
      racinesSansRegle: rootsWithoutReducedMotion,
      // Sous reduced motion émulé, cette liste doit être vide (ACC-01).
      mouvementsEncoreActifs: reducedNow ? stillMoving.slice(0, 200) : 'émuler prefers-reduced-motion: reduce puis relancer',
    },
    focus: {
      reglesFocusVisible: focusVisibleRules,
      contourSupprimeSansRemplacement: outlineRemoved,
      contourRetireHorsFocus: outlineNoneElsewhere,
    },
    survol: { reglesHoverHorsMedia: hoverRulesOutsideMedia, mediasHover: hoverMediaRules },
    menus,
    chargement: {
      ariaBusy: count('[aria-busy="true"]'),
      roleStatus: count('[role="status"], [role="alert"]'),
      ariaLive: count('[aria-live]'),
      progress: count('progress, [role="progressbar"]'),
      squelettes: count('[class*="skeleton" i], [class*="shimmer" i]'),
      spinners: count('[class*="spinner" i], [class*="loader" i], [class*="loading" i]'),
      boutonsDisabled: count('button[disabled]'),
      boutonsAriaDisabled: count('button[aria-disabled="true"], [role="button"][aria-disabled="true"]'),
    },
    formulaires: { champsSous16px: smallFields, champsSansLabel: unlabeledFields },
    zoom: {
      viewport: viewportContent,
      bloque: /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?(?![\d.])/.test(viewportContent),
    },
  };
})();
