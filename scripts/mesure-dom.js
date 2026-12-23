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
 *   mouvements, reducedMotion, focus, survol, menus, lignes, noms, profondeur, chargement,
 *   formulaires, zoom }.
 * `lignes` : tableaux et listes dont une ligne montre plus de 3 actions (HIC-06).
 * `noms` : boutons et liens sans nom accessible, ou nommés par un `title` seul (JAK-02).
 * `profondeur` : ombres portées et z-index distincts, transitions qui nomment box-shadow,
 *   rotation 3D sans perspective (famille O). Tout y est à confirmer à la source.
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
  const ROW_ACTIONS_MAX = 3;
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
    // Lien ou bouton visuellement masqué jusqu'au focus (lien d'évitement, `sr-only`) : 1 px, donc
    // hors d'atteinte du pointeur. Ce n'est pas une cible à toucher, il se juge au clavier (ACC-03).
    const keyboardOnly = !el.matches('input, select, textarea') && rect.width <= 2 && rect.height <= 2;
    let verdict = 'ok';
    if (inline) verdict = 'lien dans une phrase (exception)';
    else if (keyboardOnly) verdict = 'masquée (clavier seulement)';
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
  const shadows = new Map();     // ombre calculée → occurrences (PRO-01)
  const zIndexes = new Map();    // z-index calculé → occurrences (PRO-01)
  const flat3d = [];             // rotation 3D sans perspective sur un ancêtre (PRO-03)
  let ringsAndInsets = 0;        // box-shadow qui sert de bordure, d'anneau de focus ou d'ombre interne
  const tally = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  /** Les ombres portées d'un `box-shadow` calculé : ni couche transparente, ni inset, ni anneau. */
  const dropShadows = (value) => value.split(/,(?![^(]*\))/).map((layer) => layer.trim()).filter((layer) => {
    if (/\binset\b/.test(layer)) return false;
    if (/^transparent\b|,\s*0\)|\/\s*0(?:\.0+)?%?\)/.test(layer)) return false; // couleur d'alpha 0
    const [x = 0, y = 0, blur = 0] = (layer.replace(/\([^)]*\)/g, '').match(/-?[\d.]+(?=px)/g) || []).map(Number);
    return x !== 0 || y !== 0 || blur !== 0; // 0 0 0 Npx : un anneau, pas une ombre
  });
  /** Le transform sort-il du plan de l'écran ? `translateZ` ou `scale3d` donnent aussi un matrix3d. */
  const leavesPlane = (style) => {
    if (/^[xy]\s/.test(style.rotate || '')) return true; // propriété `rotate: y 180deg`
    const match = style.transform.match(/^matrix3d\(([^)]+)\)/);
    if (!match) return false;
    const m = match[1].split(',').map(Number);
    return [m[2], m[6], m[8], m[9]].some((v) => Math.abs(v) > 0.001) || m[10] < 0;
  };
  /** La perspective n'agit que sur les enfants directs, ou à travers une chaîne `preserve-3d`. */
  const hasPerspective = (el) => {
    for (let node = parentOf(el); node && node.nodeType === 1; node = parentOf(node)) {
      const style = getComputedStyle(node);
      if (style.perspective !== 'none') return true;
      if (style.transformStyle !== 'preserve-3d') return false;
    }
    return false;
  };
  all.forEach((el) => {
    [null, '::before', '::after'].forEach((pseudo) => {
      const style = getComputedStyle(el, pseudo);
      if (pseudo && style.content === 'none') return;
      const suffix = pseudo || '';

      if (style.boxShadow && style.boxShadow !== 'none') {
        const dropped = dropShadows(style.boxShadow);
        if (dropped.length) tally(shadows, dropped.join(', '));
        else ringsAndInsets += 1;
      }
      if (!pseudo) {
        if (style.zIndex !== 'auto') tally(zIndexes, style.zIndex);
        // Une perspective posée dans le transform lui-même (`perspective(800px) rotateY(…)`)
        // ne se lit pas dans la matrice : à confirmer à la source.
        if (flat3d.length < 40 && leavesPlane(style) && !hasPerspective(el)) flat3d.push(describe(el));
      }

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
          // Les listes par défaut (classe `transition` de Tailwind, `.btn` de Bootstrap) citent
          // box-shadow sans que l'ombre change : seule une transition qui le nomme est signalée.
          const namedShadow = property === 'box-shadow' && properties.length <= 3;
          if (namedShadow) flags.push('box-shadow nommé dans la transition (PRO-02 si l\'ombre change)');
          record(`t|${property}|${ms}|${curve}${namedShadow ? '|nommé' : ''}`, {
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

  // ---------- Actions par ligne (HIC-06) ----------
  // Une ligne compte ses boutons et ses liens visibles (même transparents : révélés au survol),
  // pas ses cases ni ses champs. L'en-tête d'un tableau et le contenu d'un menu ouvert sont ignorés.
  const ROW_SELECTOR = 'tr, [role="row"], li, [role="listitem"]';
  const ACTION_SELECTOR = 'a[href], button, summary, [role="button"], [role="link"]';
  const ancestorMatching = (el, selector) => {
    for (let node = parentOf(el); node && node.nodeType === 1; node = parentOf(node)) {
      if (node.matches(selector)) return node;
    }
    return null;
  };
  const isHeaderRow = (row) => !!ancestorMatching(row, 'thead') ||
    (row.tagName === 'TR' && !row.querySelector(':scope > td')) ||
    !!row.querySelector(':scope > [role="columnheader"]');
  const actionsByRow = new Map();
  elements.forEach((el) => {
    if (!el.matches(ACTION_SELECTOR)) return;
    if (ancestorMatching(el, '[role="menu"], [role="listbox"]')) return;
    const row = ancestorMatching(el, ROW_SELECTOR);
    if (!row || isHeaderRow(row)) return;
    // Un pop-over ouvert dans la ligne n'est pas la ligne ; un tableau dans une modale en est un.
    const popover = ancestorMatching(el, '[popover]');
    if (popover && holds(row, popover)) return;
    if (!actionsByRow.has(row)) actionsByRow.set(row, []);
    actionsByRow.get(row).push(el);
  });
  const rowGroups = new Map(); // conteneur (table, liste) → lignes au-dessus du plafond
  actionsByRow.forEach((actions, row) => {
    if (actions.length <= ROW_ACTIONS_MAX) return;
    const container = ancestorMatching(row, 'table, [role="table"], [role="grid"], [role="treegrid"], ul, ol, [role="list"]') || parentOf(row) || row;
    if (!rowGroups.has(container)) {
      rowGroups.set(container, {
        conteneur: describe(container), lignes: 0, actionsMax: 0,
        exemple: actions.slice(0, 10).map((el) => labelOf(el) || describe(el)),
      });
    }
    const group = rowGroups.get(container);
    group.lignes += 1;
    group.actionsMax = Math.max(group.actionsMax, actions.length);
  });
  const rows = [...rowGroups.values()];

  // ---------- Nom accessible des boutons et des liens (JAK-02) ----------
  /** Texte d'un sous-arbre : nœuds texte, aria-label, alt, <title> SVG, slots et shadow roots compris. */
  /** `referenced` : sous-arbre désigné par aria-labelledby, lu même s'il est masqué. */
  const textOf = (node, referenced = false, depth = 0) => {
    if (depth > 12) return '';
    if (node.nodeType === 3) return node.nodeValue;
    if (node.nodeType !== 1) return '';
    const tag = node.tagName.toLowerCase();
    if (tag === 'style' || tag === 'script') return '';
    let hiddenText = false;
    if (!referenced) {
      if (node.getAttribute('aria-hidden') === 'true') return '';
      const style = getComputedStyle(node);
      if (style.display === 'none') return '';
      hiddenText = style.visibility === 'hidden'; // un enfant peut redevenir visible
    }
    const own = (node.getAttribute('aria-label') || (tag === 'img' && node.getAttribute('alt')) || '').trim();
    if (own) return own;
    const assigned = tag === 'slot' ? node.assignedNodes({ flatten: true }) : [];
    const children = assigned.length ? assigned : (node.shadowRoot ? node.shadowRoot.childNodes : node.childNodes);
    return [...children].filter((child) => !(hiddenText && child.nodeType === 3))
      .map((child) => textOf(child, referenced, depth + 1)).join(' ');
  };
  const accessibleName = (el) => {
    const root = el.getRootNode();
    const referenced = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
      .map((id) => (root.getElementById ? root.getElementById(id) : null))
      .filter(Boolean).map((ref) => textOf(ref, true)).join(' ');
    const labels = el.labels ? [...el.labels].map((label) => textOf(label)).join(' ') : '';
    return (referenced || textOf(el) || labels).replace(/\s+/g, ' ').trim();
  };
  const unnamed = [];
  const namedByTitle = [];
  elements.forEach((el) => {
    if (!el.matches('a[href], button, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="switch"]')) return;
    if (accessibleName(el)) return;
    const title = (el.getAttribute('title') || '').trim();
    if (title) { if (namedByTitle.length < 200) namedByTitle.push({ element: describe(el), title: title.slice(0, 60) }); }
    else if (unnamed.length < 200) unnamed.push(describe(el));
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
  // Ce qui peut refuser ou couper une saisie (FRM-06) : à juger champ par champ.
  const constrainedFields = fields.map((el) => {
    const constraints = [];
    if (el.maxLength > 0) constraints.push(`maxlength=${el.maxLength}`);
    if (el.getAttribute('pattern')) constraints.push(`pattern=${el.getAttribute('pattern').slice(0, 60)}`);
    if (el.type === 'number') constraints.push('type=number');
    return constraints.length ? { element: describe(el), nom: el.name || el.id || labelOf(el), contraintes: constraints } : null;
  }).filter(Boolean);

  // ---------- Structure, navigation et repli (ACC-09, ACC-11, NAV-01, NAV-04, POP-05) ----------
  const wholePage = scope === document.body;
  const root = document.documentElement;
  // Repli : ce qui dépasse le bord droit de la fenêtre sans être dans un conteneur qui défile.
  const pageOverflow = Math.max(0, Math.round(Math.max(root.scrollWidth, document.body.scrollWidth) - innerWidth));
  const scrollsInside = (el) => {
    for (let node = parentOf(el); node && node.nodeType === 1; node = parentOf(node)) {
      const overflowX = getComputedStyle(node).overflowX;
      if (/(auto|scroll|hidden|clip)/.test(overflowX) && node !== document.body && node !== root) return true;
    }
    return false;
  };
  const overflowing = [];
  if (pageOverflow > 1) {
    for (const el of all) {
      if (overflowing.length >= 20) break;
      if (!isVisible(el) || getComputedStyle(el).position === 'fixed') continue;
      const rect = el.getBoundingClientRect();
      if (rect.right > innerWidth + 1 && rect.width > 0 && !scrollsInside(el) &&
        ![...el.children].some((child) => child.getBoundingClientRect().right > innerWidth + 1)) {
        overflowing.push({ element: describe(el), depasseDe: `${Math.round(rect.right - innerWidth)} px`, largeur: `${Math.round(rect.width)} px` });
      }
    }
  }
  // Conteneurs qui défilent à l'horizontale chez eux : permis pour un tableau, une carte, un schéma.
  // Un conteneur qui tient la vue (il défile aussi à la verticale et occupe l'essentiel de la
  // fenêtre) compte comme la page : beaucoup d'applications défilent dans leur `<main>`.
  // Seuil de 8 px : une image en cours de zoom déborde d'un ou deux pixels sans rien faire défiler.
  const holdsTheView = (el) => el.clientWidth >= innerWidth * 0.6 && el.clientHeight >= innerHeight * 0.6 &&
    (el.matches('main, [role="main"]') || el.scrollHeight > el.clientHeight + 8);
  const horizontalScrollers = all.filter((el) => isVisible(el) && el.scrollWidth > el.clientWidth + 8 &&
    /(auto|scroll)/.test(getComputedStyle(el).overflowX)).slice(0, 20)
    .map((el) => ({
      element: describe(el),
      depasseDe: `${el.scrollWidth - el.clientWidth} px`,
      contient: holdsTheView(el) ? 'la vue entière : compte comme la page'
        : el.querySelector('table, [role="table"], [role="grid"]') ? 'tableau'
          : el.querySelector('svg, canvas, pre') ? 'graphique ou code' : 'autre : à justifier',
    }));
  const viewOverflow = Math.max(pageOverflow > 1 ? pageOverflow : 0,
    ...horizontalScrollers.filter((entry) => entry.contient.startsWith('la vue')).map((entry) => parseInt(entry.depasseDe, 10)));

  // Structure : titres, repères, lien d'évitement.
  const headings = all.filter((el) => el.matches('h1, h2, h3, h4, h5, h6, [role="heading"]')).filter(isVisible);
  const levelOf = (el) => Number(el.getAttribute('aria-level')) || Number(el.tagName.slice(1)) || 2;
  const headingJumps = [];
  headings.forEach((el, index) => {
    const previous = index ? levelOf(headings[index - 1]) : 0;
    if (levelOf(el) > previous + 1 && headingJumps.length < 20) {
      headingJumps.push({ element: describe(el), texte: labelOf(el), saut: `h${previous || '∅'} → h${levelOf(el)}` });
    }
  });
  const navs = all.filter((el) => el.matches('nav, [role="navigation"]')).filter(isVisible);
  const unnamedNavs = navs.length > 1
    ? navs.filter((el) => !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')).map(describe) : [];
  const focusables = all.filter((el) => el.matches('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'));
  const firstFocusable = focusables[0] || null;
  const skipLink = !!firstFocusable && firstFocusable.matches('a[href^="#"]') && (firstFocusable.getAttribute('href') || '').length > 1;
  const mains = all.filter((el) => el.matches('main, [role="main"]'));
  const firstMain = mains[0] || null;
  const focusablesBeforeMain = firstMain ? focusables.filter((el) => !holds(firstMain, el) &&
    (firstMain.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)).length : 0;

  // Navigation : ce qui se clique sans être un lien ni un bouton, et la page courante.
  const INTERACTIVE = 'a[href], button, input, select, textarea, summary, label, [role], [tabindex], [contenteditable="true"]';
  const fakeTargets = [];
  for (const el of all) {
    if (fakeTargets.length >= 40) break;
    if (!isVisible(el) || getComputedStyle(el).cursor !== 'pointer') continue;
    if (el.matches(INTERACTIVE) || ancestorMatching(el, INTERACTIVE)) continue;
    const parent = parentOf(el);
    // Le curseur s'hérite : on ne garde que l'élément qui le pose.
    if (parent && parent.nodeType === 1 && getComputedStyle(parent).cursor === 'pointer') continue;
    fakeTargets.push({ element: describe(el), texte: labelOf(el) });
  }
  const deadAnchors = all.filter((el) => el.matches('a:not([href]), a[href="#"], a[href^="javascript:"]')).filter(isVisible)
    .slice(0, 20).map((el) => ({ element: describe(el), texte: labelOf(el) }));
  const linksInNav = navs.flatMap((nav) => all.filter((el) => el.matches('a[href]') && holds(nav, el)));
  const currentMarks = all.filter((el) => el.matches('[aria-current]:not([aria-current="false"])')).length;

  // Couches qui défilent sans retenir leur défilement (POP-05).
  const looseLayers = all.filter((el) => el.matches('dialog, [role="dialog"], [role="menu"], [role="listbox"], [aria-modal="true"]') && isVisible(el))
    .flatMap((layer) => [layer, ...all.filter((el) => holds(layer, el) && el !== layer)])
    .filter((el) => el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY) &&
      getComputedStyle(el).overscrollBehaviorY === 'auto')
    .slice(0, 20).map(describe);

  // Glisser (ACC-10) : ce qui se saisit, à confronter à son alternative sans glisser.
  const draggables = all.filter((el) => el.matches('[draggable="true"], [aria-grabbed], [data-rbd-draggable-id], [data-dnd-kit-sortable], [aria-roledescription="sortable"], input[type="range"], [role="slider"], [role="separator"][tabindex]'))
    .filter(isVisible).slice(0, 40).map((el) => ({ element: describe(el), texte: labelOf(el) }));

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
      ciblesAuClavierSeulement: targets.filter((t) => t.verdict.startsWith('masquée')).length,
      mouvementsDistincts: movements.length,
      mouvementsHorsBareme: movements.filter((m) => m.verdictDuree.includes('hors') || m.verdictDuree.includes('HORS')).length,
      courbesHorsReferentiel: movements.filter((m) => m.verdictCourbe.toLowerCase().includes('hors')).length,
      menusDePlusDe7: menus.length,
      lignesDePlusDe3Actions: rows.reduce((sum, group) => sum + group.lignes, 0),
      ciblesSansNom: unnamed.length,
      ciblesNommeesParTitle: namedByTitle.length,
      ombresDistinctes: shadows.size,
      zIndexDistincts: zIndexes.size,
      anneauxEtOmbresInternes: ringsAndInsets,
      transitionsBoxShadow: movements.filter((m) => m.alertes.some((flag) => flag.includes('PRO-02'))).length,
      champsContraints: constrainedFields.length,
      debordementHorizontal: viewOverflow,
      sautsDeTitre: headingJumps.length,
      h1: headings.filter((el) => levelOf(el) === 1).length,
      fauxLiens: fakeTargets.length,
      liensSansAdresse: deadAnchors.length,
      couchesSansRetenue: looseLayers.length,
      glissables: draggables.length,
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
    // Lignes de tableau ou de liste qui montrent plus de 3 actions, regroupées par conteneur.
    // Un lien qui ouvre la fiche compte : à confirmer à la source.
    lignes: rows,
    // `sansNom` : aucun nom accessible (WCAG 4.1.2). `parTitle` : nommé par un `title=` seul,
    // à remplacer par `aria-label` ou une infobulle (recette 17).
    noms: { sansNom: unnamed, parTitle: namedByTitle },
    profondeur: {
      // Ombres portées seulement : les couches transparentes, les inset et les anneaux (bordure,
      // focus) sont écartés. Une échelle tient en 3 à 5 valeurs : au-delà, des valeurs en dur (PRO-01).
      ombres: [...shadows].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([valeur, occurrences]) => ({ valeur, occurrences })),
      zIndex: [...zIndexes].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([valeur, occurrences]) => ({ valeur, occurrences })),
      // Transitions qui nomment box-shadow. À confirmer : l'écart existe si l'ombre change vraiment.
      transitionsBoxShadow: movements.filter((m) => m.alertes.some((flag) => flag.includes('PRO-02'))).flatMap((m) => m.exemples),
      rotations3dSansPerspective: flat3d,
    },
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
    formulaires: { champsSous16px: smallFields, champsSansLabel: unlabeledFields, champsContraints: constrainedFields },
    // Repli (ACC-09) : à lire à 320 px. `page` > 0 = la page, ou le conteneur qui tient la vue, défile
    // à l'horizontale ; `elements` = ce qui dépasse de la fenêtre, au plus profond. `conteneurs`
    // défilent chez eux : permis pour un tableau, un graphique ou du code, à justifier sinon.
    debordement: { page: viewOverflow, elements: overflowing, conteneurs: horizontalScrollers },
    // Structure (ACC-11) et page courante (NAV-04). Sur un périmètre réduit (`__uxAuditScope`),
    // `main`, `titre` et `lienEvitement` ne valent que pour le périmètre.
    structure: {
      perimetreEntier: wholePage,
      titre: document.title,
      main: mains.length,
      h1: headings.filter((el) => levelOf(el) === 1).map((el) => labelOf(el)),
      sautsDeTitre: headingJumps,
      navigations: navs.length,
      navigationsSansNom: unnamedNavs,
      lienEvitement: skipLink,
      focusablesAvantLeContenu: focusablesBeforeMain,
      liensDeNavigation: linksInNav.length,
      ariaCurrent: currentMarks,
    },
    // Navigation (NAV-01) : `fauxLiens` ont un curseur de main sans être lien, bouton ni rôle : à
    // confirmer à la source (un clic qui navigue = écart ; une zone d'un composant = sans objet).
    navigation: { fauxLiens: fakeTargets, liensSansAdresse: deadAnchors },
    // Couches ouvertes qui défilent avec `overscroll-behavior: auto` (POP-05), et ce qui se glisse (ACC-10).
    couches: { sansRetenue: looseLayers },
    gestes: { glissables: draggables },
    zoom: {
      viewport: viewportContent,
      bloque: /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?(?![\d.])/.test(viewportContent),
    },
  };
})();
