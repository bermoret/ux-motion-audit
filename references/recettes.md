# Recettes d'implémentation

Une implémentation de référence par famille de règles. Les exemples sont en CSS et JavaScript nus, avec la variante React ou Motion quand elle diffère. Adapte-les à la pile du projet : la règle compte, pas la syntaxe. Toutes les valeurs viennent de `assets/motion-tokens.css`.

## Sommaire

1. Tokens et reduced motion (TRA-10, ACC-01, ACC-02)
2. Cibles (FIT-03, FIT-04, FIT-06, FIT-07)
3. Bouton : appui et loader intégré (DOH-01, TRA-06, CHG-01 à CHG-07)
4. Squelette de section (CHG-10 à CHG-18)
5. Les quatre états d'une zone asynchrone (CHG-18, DOH-05, DOH-06)
6. Interface optimiste (DOH-03)
7. Pop-over et menu (POP-01 à POP-05, POP-07, TRA-03, TRA-04, FRQ-04)
8. Fondu enchaîné entre deux états (ETA-01, ETA-02)
9. Changement d'icône (ETA-03)
10. Un élément devient un autre (ETA-04)
11. Entrée par masque et liste décalée (ENT-01 à ENT-03, TRA-05)
12. Pulsation de réussite (SUC-01 à SUC-03)
13. Un seul point à la fois (FOC-01 à FOC-03)
14. Objet en mouvement et effet élastique (MVT-01, MVT-02, RES-02)
15. Focus, survol, clavier (ACC-03, ACC-05, FRQ-01)
16. Remplacer un ressort (RES-01)
17. Infobulle accessible (ACC-05, POP-06)
18. Grille dense (FIT-08)
19. Actions de ligne (HIC-06, JAK-02)
20. Saisie tolérante et numéro par blocs (FRM-06, HIC-05)
21. Profondeur : élévation, soulèvement, retournement (PRO-01 à PRO-03, MVT-03)
22. Contenu qui suit, mouvement secondaire, états déclarés (MVT-04, FOC-04, MVT-05)
23. Panneau de détail (DET-01 à DET-03, POP-04, JAK-03)
24. Tableau de données (TAB-01 à TAB-05)
25. Navigation et adresse (NAV-01 à NAV-05)
26. Formulaire : envoi, erreurs, collage (FRM-07 à FRM-11)
27. Repli à 320 px, glisser sans glisser, structure de page (ACC-09 à ACC-11)

---

## 1. Tokens et reduced motion

Installe `assets/motion-tokens.css` tel quel, ou reporte ses valeurs dans le système du projet.

Tailwind : déclare les courbes dans le thème et référence les durées par variable, pour qu'aucune classe ne porte de valeur en dur.

```css
@theme {
  --ease-enter: cubic-bezier(.22, 1, .36, 1);
  --ease-move: cubic-bezier(.65, 0, .35, 1);
  --ease-exit: cubic-bezier(.55, 0, 1, .45);
}
```

```html
<div class="transition-opacity ease-enter duration-(--motion-menu-in)">…</div>   <!-- v4 -->
<div class="transition-opacity duration-[var(--motion-menu-in)]">…</div>          <!-- v3 -->
```

Motion for React : un seul objet de tokens, et le respect de la préférence système à la racine.

```tsx
export const motionTokens = {
  easeOut: [0.22, 1, 0.36, 1],
  easeInOut: [0.65, 0, 0.35, 1],
  easeIn: [0.55, 0, 1, 0.45],
  press: 0.12, menuIn: 0.2, menuOut: 0.16, popoverIn: 0.22, popoverOut: 0.176,
  icon: 0.2, move: 0.32, success: 0.36, revealIn: 0.48, revealOut: 0.384, stagger: 0.03,
} as const;

<MotionConfig reducedMotion="user">…</MotionConfig>
```

`reducedMotion="user"` neutralise les transformations et la mise en page animées quand le système le demande. Vérifie quand même au rendu : la règle est que tout se fige, opacité comprise.

Animations pilotées en JavaScript (Web Animations, GSAP, canvas) : teste la préférence avant de lancer.

```js
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
if (!reduced.matches) element.animate(keyframes, options);
```

Un loader figé doit encore se lire comme un chargement (ACC-02) : garde toujours un libellé texte à côté, visible ou réservé au lecteur d'écran, et rends-le visible sous reduced motion.

```css
@media (prefers-reduced-motion: reduce) {
  .loader__label { position: static; clip-path: none; inline-size: auto; block-size: auto; }
}
```

## 2. Cibles

Taille minimale sur tout ce qui se touche :

```css
.btn, .field, [role="tab"], [role="menuitem"] {
  min-block-size: var(--ux-target-min);
  min-inline-size: var(--ux-target-min);
}
```

Icône plus petite que 44 px : agrandis la zone cliquable sans toucher au dessin.

```css
.icon-btn { position: relative; }
.icon-btn::after {
  content: "";
  position: absolute;
  inset-block-start: 50%;
  inset-inline-start: 50%;
  inline-size: max(100%, var(--ux-target-min));
  block-size: max(100%, var(--ux-target-min));
  transform: translate(-50%, -50%);
}
```

Deux zones agrandies ne doivent pas se recouvrir : garde `gap: var(--ux-target-gap)` entre cibles voisines, ou rends-les jointives.

Mobile : l'action principale en bas, hors zones système.

```css
.action-bar {
  position: sticky;
  inset-block-end: 0;
  padding-block-end: max(16px, env(safe-area-inset-bottom));
}
```

## 3. Bouton : appui et loader intégré

Le libellé reste dans la mise en page pendant le chargement, donc le bouton ne change pas de taille. Le loader se superpose.

```html
<button class="btn" type="submit">
  <span class="btn__label">Enregistrer</span>
  <span class="btn__loader" aria-hidden="true"></span>
</button>
<p class="visually-hidden" role="status" aria-live="polite" id="save-status"></p>
```

```css
.btn {
  position: relative;
  min-block-size: var(--ux-target-min);
  transition: transform var(--motion-press) var(--motion-ease-out);
}
.btn:active { transform: scale(var(--motion-press-scale)); }

.btn__label,
.btn__loader { transition: opacity var(--motion-icon) var(--motion-ease-out); }

.btn__loader {
  position: absolute;
  inset: 0;
  margin: auto;
  inline-size: 1em;
  block-size: 1em;
  border: 2px solid currentColor;
  border-inline-end-color: transparent;
  border-radius: 50%;
  opacity: 0;
}
.btn[data-loading] .btn__label { opacity: 0; }
.btn[data-loading] .btn__loader { opacity: 1; animation: btn-spin var(--motion-spinner-loop) linear infinite; }
.btn[aria-disabled="true"] { cursor: progress; }

@keyframes btn-spin { to { transform: rotate(1turn); } }
```

Le calendrier : état occupé immédiat (anti double soumission), loader visible à 400 ms seulement si l'action dure encore, affiché 300 ms au moins.

```js
async function runWithLoader(button, action, { status, busyText = 'Enregistrement en cours…', delay = 400, min = 300 } = {}) {
  if (button.getAttribute('aria-disabled') === 'true') return;   // second appui : rien
  button.setAttribute('aria-disabled', 'true');                   // reste focusable
  let shownAt = 0;
  const timer = setTimeout(() => {
    shownAt = performance.now();
    button.dataset.loading = '';
    if (status) status.textContent = busyText;
  }, delay);
  try {
    return await action();
  } finally {
    clearTimeout(timer);
    if (shownAt) {
      const rest = min - (performance.now() - shownAt);
      if (rest > 0) await new Promise((resolve) => setTimeout(resolve, rest));
    }
    delete button.dataset.loading;
    button.removeAttribute('aria-disabled');
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('[type="submit"]');
  const status = document.getElementById('save-status');
  try {
    await runWithLoader(button, () => save(new FormData(form)), { status });
    status.textContent = 'Enregistré';
    pulse(button);                       // recette 12
  } catch (error) {
    status.textContent = '';
    showFieldError(form, error);         // message à côté du bouton, saisie conservée
  }
});
```

`aria-disabled` ne bloque pas le clic tout seul : c'est la première ligne de `runWithLoader` qui le fait. N'utilise pas `disabled` : le bouton perdrait le focus clavier.

React : le même calendrier dans un hook.

```tsx
function useDelayedFlag(active: boolean, delay = 400, min = 300) {
  const [shown, setShown] = useState(false);
  const shownAt = useRef(0);
  useEffect(() => {
    if (active) {
      if (shown) return;
      const t = setTimeout(() => { shownAt.current = performance.now(); setShown(true); }, delay);
      return () => clearTimeout(t);
    }
    if (!shown) return;
    const rest = Math.max(0, min - (performance.now() - shownAt.current));
    const t = setTimeout(() => setShown(false), rest);
    return () => clearTimeout(t);
  }, [active, shown, delay, min]);
  return shown;
}

function Button({ pending = false, onClick, children, ...props }: ButtonProps) {
  const showLoader = useDelayedFlag(pending);
  return (
    <button
      {...props}
      className="btn"
      aria-disabled={pending || undefined}
      data-loading={showLoader ? '' : undefined}
      onClick={(event) => { if (pending) { event.preventDefault(); return; } onClick?.(event); }}
    >
      <span className="btn__label">{children}</span>
      <span className="btn__loader" aria-hidden="true" />
    </button>
  );
}
```

Avec les actions de formulaire React, `pending` vient de `useFormStatus()` ou de `useActionState()`.

`aria-disabled` ne bloque rien tout seul : le navigateur soumet encore le formulaire sur Entrée ou au clic. Garde aussi la soumission, pas seulement le clic, et prouve-le par un test (deux appuis rapides, une seule requête). La garde tient dans une ref, parce que l'état React peut avoir un rendu de retard entre deux appuis sur Entrée.

```tsx
const [state, action, pending] = useActionState(save, initial);   // dans le composant du formulaire
const sending = useRef(false);
useEffect(() => { if (!pending) sending.current = false; }, [pending]);

<form
  action={action}
  onSubmit={(event) => {
    if (sending.current) { event.preventDefault(); return; }
    sending.current = true;
  }}
>
```

`useFormStatus()` ne se lit que dans un enfant du `<form>` : il sert au bouton, pas à cette garde.

Un bouton désactivé parce que le formulaire est invalide, ou parce que son action entre en conflit avec celle en cours (CHG-07), peut rester `disabled` : la règle vise le bouton qui attend sa propre réponse.

## 4. Squelette de section

Le squelette a la forme du contenu : mêmes blocs, mêmes dimensions, même nombre de lignes que ce qui va arriver.

```html
<section class="orders" aria-busy="true" aria-labelledby="orders-title">
  <h2 id="orders-title">Commandes</h2>
  <p class="visually-hidden" role="status">Chargement des commandes…</p>
  <ul class="orders__skeleton" aria-hidden="true">
    <li class="order-row"><span class="skeleton skeleton--avatar"></span><span class="skeleton skeleton--line"></span></li>
    <!-- autant de lignes que la liste en affiche d'habitude -->
  </ul>
</section>
```

```css
.skeleton {
  display: block;
  position: relative;
  overflow: hidden;
  border-radius: 6px;
  background: color-mix(in srgb, currentColor 10%, transparent);
}
.skeleton--avatar { inline-size: 40px; block-size: 40px; border-radius: 50%; }
.skeleton--line { inline-size: 60%; block-size: 1lh; }

.skeleton::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, currentColor 8%, transparent), transparent);
  transform: translateX(-100%);
  animation: skeleton-shimmer var(--motion-skeleton-loop) var(--motion-ease-in-out) infinite;
}
@keyframes skeleton-shimmer { to { transform: translateX(100%); } }

/* N'apparaît qu'après 400 ms d'attente (CHG-12) */
.orders__skeleton {
  opacity: 0;
  animation: skeleton-appear 1ms linear var(--ux-loader-delay) forwards;
}
@keyframes skeleton-appear { to { opacity: 1; } }
```

Le contenu remplace le squelette en fondu enchaîné, sans décalage : les deux occupent la même cellule de grille.

```css
.orders__body { display: grid; }
.orders__body > * { grid-area: 1 / 1; }
.orders__list {
  opacity: 0;
  transition: opacity var(--motion-reveal-in) var(--motion-ease-out);
}
.orders__list[data-ready] { opacity: 1; }
```

À l'arrivée du contenu : retire `aria-busy`, mets à jour le `role="status"` (« 12 commandes chargées »), pose `data-ready` sur le contenu et fais sortir le squelette.

```js
function leave(element, duration = 384) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const from = getComputedStyle(element).opacity;      // 0 si le squelette n'a jamais été affiché
  return element
    .animate({ opacity: [from, 0] }, { duration: reduced ? 0 : duration, easing: 'cubic-bezier(.55, 0, 1, .45)', fill: 'forwards' })
    .finished.then(() => element.remove());
}
```

La sortie passe par Web Animations et pas par une transition CSS : l'opacité du squelette est tenue par son animation d'apparition, et un navigateur ne lance pas de transition depuis une valeur animée. Attendre `transitionend` laisserait le squelette dans la page.

React : un squelette par frontière `Suspense`, pour que chaque bloc arrive dès qu'il est prêt (CHG-14).

```tsx
<Suspense fallback={<OrdersSkeleton />}><Orders /></Suspense>
<Suspense fallback={<StatsSkeleton />}><Stats /></Suspense>
```

Sous `Suspense`, React démonte le squelette à l'instant où le contenu arrive : le chevauchement n'est pas possible sans View Transitions. Fais entrer le contenu en fondu, sur un squelette de même forme pour que rien ne se décale, et note l'écart à CHG-14 une seule fois, en mineur, au niveau de la frontière. Ne le compte pas zone par zone.

```css
.orders__list { animation: content-in var(--motion-reveal-in) var(--motion-ease-out) both; }
@keyframes content-in { from { opacity: 0; } }
```

Pour une zone chargée côté client, le vrai fondu enchaîné tient en un hook : le squelette reste monté le temps de sa sortie, dans la même cellule de grille que le contenu.

```tsx
/** Vrai tant que `active`, puis encore `duration` ms : le temps de la sortie. */
function useLingering(active: boolean, duration = 384) {
  const [present, setPresent] = useState(active);
  useEffect(() => {
    if (active) { setPresent(true); return; }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(() => setPresent(false), reduced ? 0 : duration);
    return () => clearTimeout(t);
  }, [active, duration]);
  return active || present;   // vrai dès le premier rendu actif, sans attendre l'effet
}

function OrdersZone({ zone }: { zone: Zone<Order[]> }) {
  const loading = zone.state === 'loading';
  const skeleton = useLingering(loading);
  return (
    <div className="swap" aria-busy={loading}>
      {skeleton && <OrdersSkeleton data-state={loading ? undefined : 'out'} aria-hidden />}
      {zone.state === 'ready' && <OrdersList className="orders__list" orders={zone.data} />}
    </div>
  );
}
```

`.swap` et `[data-state="out"]` sont ceux de la recette 8 : ils font sortir le squelette. Le contenu, lui, vient d'être monté, donc aucune transition ne joue pour lui : c'est l'animation `content-in` de `.orders__list`, juste au-dessus, qui le fait entrer pendant que le squelette sort.

Rafraîchissement de données déjà affichées (CHG-17) : garde le contenu, baisse-le légèrement et signale-le.

```tsx
<ul aria-busy={isRefetching} style={{ opacity: isRefetching ? 0.6 : 1 }}>…</ul>
```

## 5. Les quatre états d'une zone asynchrone

Chaque zone se rend à partir d'un seul état explicite, pour qu'aucun cas ne soit oublié.

```tsx
type Zone<T> =
  | { state: 'loading'; since: number }
  | { state: 'empty' }
  | { state: 'error'; retry: () => void }
  | { state: 'ready'; data: T };

function Orders({ zone }: { zone: Zone<Order[]> }) {
  switch (zone.state) {
    case 'loading': return <OrdersSkeleton since={zone.since} />;
    case 'empty':   return <EmptyState title="Aucune commande" action={<Button>Créer une commande</Button>} />;
    case 'error':   return <ErrorState message="Les commandes n'ont pas pu être chargées." onRetry={zone.retry} />;
    case 'ready':   return <OrderList orders={zone.data} />;
  }
}
```

Aucun chargement sans fin : coupe la requête et passe en erreur après un délai.

```js
const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
```

Attente longue : après 2 s, un texte dit ce qui se passe (DOH-05) ; après 10 s, une progression chiffrée et un bouton « Annuler » (DOH-06).

```html
<p role="status">Import en cours : 340 lignes sur 1 200.</p>
<progress value="340" max="1200">28 %</progress>
```

## 6. Interface optimiste

Affiche tout de suite le résultat attendu, puis corrige de façon visible si le serveur refuse.

```tsx
const [optimisticLiked, setOptimisticLiked] = useOptimistic(liked);

async function toggle() {
  startTransition(async () => {
    setOptimisticLiked(!liked);
    try { await saveLike(!liked); }
    catch { announce("Le changement n'a pas été enregistré."); }   // l'état revient tout seul
  });
}
```

Sans React : applique le changement, garde l'ancienne valeur, restaure-la et annonce l'erreur en cas d'échec. Réserve l'optimisme aux actions dont le succès est quasi certain et l'échec réparable.

## 7. Pop-over et menu

Il part du déclencheur et y retourne. L'entrée dure 220 ms en ease-out, la sortie 176 ms en ease-in.

```css
.popover {
  opacity: 0;
  transform: scale(var(--motion-popover-scale));
  transition:
    opacity var(--motion-popover-out) var(--motion-ease-in),
    transform var(--motion-popover-out) var(--motion-ease-in);
}
.popover[data-open] {
  opacity: 1;
  transform: scale(1);
  transition-duration: var(--motion-popover-in);
  transition-timing-function: var(--motion-ease-out);
}
```

L'origine se calcule depuis le déclencheur :

```js
function setOriginFromTrigger(popover, trigger) {
  const t = trigger.getBoundingClientRect();
  const p = popover.getBoundingClientRect();
  // Le pop-over fermé est à l'échelle 0.95 : on retrouve sa boîte réelle avant de poser l'origine.
  const scale = p.width / popover.offsetWidth || 1;
  const [ox, oy] = getComputedStyle(popover).transformOrigin.split(' ').map(parseFloat);
  const left = p.left - ox * (1 - scale);
  const top = p.top - oy * (1 - scale);
  popover.style.transformOrigin = `${t.left + t.width / 2 - left}px ${t.top + t.height / 2 - top}px`;
}
```

Radix et les bibliothèques bâties dessus l'exposent déjà : `transform-origin: var(--radix-popover-content-transform-origin);` (même principe pour le menu déroulant et l'infobulle).

Attribut `popover` natif, sans JavaScript d'animation :

```css
[popover] {
  opacity: 0;
  transform: scale(var(--motion-popover-scale));
  transition:
    opacity var(--motion-popover-out) var(--motion-ease-in),
    transform var(--motion-popover-out) var(--motion-ease-in),
    overlay var(--motion-popover-out) allow-discrete,
    display var(--motion-popover-out) allow-discrete;
}
[popover]:popover-open {
  opacity: 1;
  transform: scale(1);
  transition-duration: var(--motion-popover-in);
  transition-timing-function: var(--motion-ease-out);
}
@starting-style {
  [popover]:popover-open { opacity: 0; transform: scale(var(--motion-popover-scale)); }
}
```

Menu : mêmes règles avec `--motion-menu-in` et `--motion-menu-out`. Ouvert au clavier, il ne s'anime pas (FRQ-04) :

```js
trigger.addEventListener('keydown', (event) => {
  if (['Enter', ' ', 'ArrowDown'].includes(event.key)) menu.dataset.instant = '';
});
trigger.addEventListener('pointerdown', () => { delete menu.dataset.instant; });
```

```css
.menu[data-instant] { transition: none; }
```

Fermeture (POP-04) : Échap et clic extérieur ferment, puis `trigger.focus()`. L'attribut `popover` et l'élément `<dialog>` ouverts avec `showModal()` le font nativement ; préfère-les à une réimplémentation.

Défilement retenu (POP-05) et replacement (POP-07) :

```css
/* La couche garde son défilement : arrivé au bout, la page derrière ne part pas. */
.menu, .sheet__body, dialog { overscroll-behavior: contain; }

/* Ancrage CSS : la couche bascule du côté où elle tient. */
.trigger { anchor-name: --trigger; }
.popover {
  position-anchor: --trigger;
  position-area: block-end span-inline-end;
  position-try-fallbacks: flip-block, flip-inline;
}
```

```js
// À l'ouverture, avant l'animation : de quel côté la couche a-t-elle fini ? L'origine le suit (POP-02).
const t = trigger.getBoundingClientRect();
const p = popover.getBoundingClientRect();
popover.style.transformOrigin = `${p.top >= t.bottom - 1 ? 'top' : 'bottom'} ${p.left >= t.left - 1 ? 'left' : 'right'}`;
```

Avec une bibliothèque (Floating UI, Radix, Base UI), garde `flip` et `shift` actifs et lis le côté retenu pour poser l'origine : Radix l'expose dans `--radix-popover-content-transform-origin`, Floating UI dans `placement`. Une origine fixe sur une couche qui a basculé la fait sortir du mauvais coin.

## 8. Fondu enchaîné entre deux états

Les deux états se chevauchent dans la même cellule : l'un entre pendant que l'autre sort.

```css
.swap { display: grid; }
.swap > * {
  grid-area: 1 / 1;
  transition: opacity var(--motion-reveal-in) var(--motion-ease-out);
}
.swap > [data-state="out"] {
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--motion-reveal-out) var(--motion-ease-in);
}
```

Motion for React : `popLayout` ou `sync`, jamais `wait` (qui fait une sortie puis une entrée).

```tsx
<AnimatePresence mode="popLayout" initial={false}>
  <motion.div
    key={step}
    initial={{ opacity: 0 }}
    animate={{ opacity: 1, transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] } }}
    exit={{ opacity: 0, transition: { duration: 0.384, ease: [0.55, 0, 1, 0.45] } }}
  />
</AnimatePresence>
```

Changement de couleur (ETA-02) : nomme la propriété, ne laisse pas la couleur sauter.

```css
.badge { transition: background-color var(--motion-reveal-in) var(--motion-ease-out), color var(--motion-reveal-in) var(--motion-ease-out); }
```

## 9. Changement d'icône

Les deux icônes sont superposées et se croisent avec un peu d'échelle et de flou.

```css
.icon-swap { display: inline-grid; }
.icon-swap > * {
  grid-area: 1 / 1;
  transition:
    opacity var(--motion-icon) var(--motion-ease-out),
    transform var(--motion-icon) var(--motion-ease-out),
    filter var(--motion-icon) var(--motion-ease-out);
}
.icon-swap > [data-hidden] {
  opacity: 0;
  transform: scale(var(--motion-icon-scale));
  filter: blur(var(--motion-icon-blur));
}
```

Sur une action du palier quotidien (bascule, copier), remplace `--motion-icon` par `--motion-frequent`.

## 10. Un élément devient un autre

Motion for React : le même `layoutId` sur les deux formes.

```tsx
{open
  ? <motion.div layoutId="search" className="search-field">…</motion.div>
  : <motion.button layoutId="search" className="search-button">Rechercher</motion.button>}

{tabs.map((tab) => (
  <button key={tab.id} role="tab">
    {tab.label}
    {tab.id === active && <motion.span layoutId="tab-indicator" className="tab-indicator" />}
  </button>
))}
```

Donne à la transition `{ duration: 0.32, ease: [0.65, 0, 0.35, 1] }` : par défaut, Motion anime la mise en page avec un ressort.

Sans bibliothèque : l'API View Transitions.

```css
.search-button, .search-field { view-transition-name: search; }
::view-transition-group(search) {
  animation-duration: var(--motion-move);
  animation-timing-function: var(--motion-ease-in-out);
}
```

```js
function morph(update) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduced) return update();
  document.startViewTransition(update);
}
```

Un seul élément à la fois peut porter un `view-transition-name` donné.

## 11. Entrée par masque et liste décalée

```css
@keyframes reveal-x { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
@keyframes reveal-y { from { clip-path: inset(100% 0 0 0); } to { clip-path: inset(0 0 0 0); } }

.reveal { animation: reveal-x var(--motion-reveal-in) var(--motion-ease-out) both; }
:is(h1, h2, h3).reveal { animation-name: reveal-y; }
```

Liste : 30 ms entre deux lignes, plafonné à dix lignes.

```css
.list > * {
  animation: list-in var(--motion-menu-in) var(--motion-ease-out) both;
  animation-delay: calc(min(var(--i, 0), var(--motion-stagger-max)) * var(--motion-stagger));
}
@keyframes list-in { from { opacity: 0; transform: translateY(4px); } }
```

Pose `style="--i: 0"`, `--i: 1`… sur chaque ligne au rendu. Réserve le balayage au palier rare (FRQ-03) : pas sur une vue qu'on ouvre dix fois par jour.

## 12. Pulsation de réussite

Une seule fois, sur l'élément qui vient de réussir, plafonnée à 8 px de croissance.

```css
@keyframes success-pulse { 50% { transform: scale(var(--pulse-scale, 1.04)); } }
[data-success] { animation: success-pulse var(--motion-success) var(--motion-ease-in-out) 1; }
```

```js
function pulse(element) {
  const { width, height } = element.getBoundingClientRect();
  const scale = Math.min(1.04, 1 + 8 / Math.max(width, height));
  element.style.setProperty('--pulse-scale', scale.toFixed(4));
  element.removeAttribute('data-success');
  void element.offsetWidth;                    // relance l'animation
  element.setAttribute('data-success', '');
  element.addEventListener('animationend', () => element.removeAttribute('data-success'), { once: true });
}
```

## 13. Un seul point à la fois

```css
.steps > * { transition: opacity var(--motion-reveal-in) var(--motion-ease-out); }
.steps:has([data-active]) > :not([data-active]) { opacity: var(--ux-dim-opacity); }
```

N'ajoute ni `aria-hidden` ni `inert` aux éléments estompés : ils restent lisibles et lus.

## 14. Objet en mouvement et effet élastique

Trajectoire courbe : x et y sur deux éléments imbriqués, chacun avec sa courbe. L'étirement se fait sur l'axe du mouvement.

```html
<div class="fly-x"><div class="fly-y"><div class="fly-body">…</div></div></div>
```

```css
.fly-x { animation: fly-x var(--motion-move) var(--motion-ease-in-out) both; }
.fly-y { animation: fly-y var(--motion-move) var(--motion-ease-out) both; }
.fly-body { animation: fly-stretch var(--motion-move) var(--motion-ease-in-out) both; }

@keyframes fly-x { from { transform: translateX(var(--from-x)); } }
@keyframes fly-y { from { transform: translateY(var(--from-y)); } }
@keyframes fly-stretch { 50% { transform: scaleX(var(--motion-stretch)); } }
```

Si le mouvement est surtout vertical, étire avec `scaleY`. Variante en une seule propriété : `offset-path: path("M0,0 Q120,-80 240,0")` et `offset-distance` animé de 0 à 100 %.

Effet élastique au bout d'un glissement :

```js
const rubberBand = (overshoot, dimension, constant = 0.55) =>
  (1 - 1 / ((overshoot * constant) / dimension + 1)) * dimension;

// pendant le glissement, au-delà de la limite
const shown = limit + rubberBand(position - limit, container.clientWidth);
// au relâchement : retour amorti, sans rebond
element.style.transition = `transform var(--motion-move) var(--motion-ease-out)`;
```

## 15. Focus, survol, clavier

```css
:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }

@media (hover: hover) {
  .card:hover { background: var(--surface-hover); }
}

/* L'élément focusé ne passe pas sous un en-tête collant */
html { scroll-padding-block-start: var(--header-height, 0px); }
```

Ne supprime jamais un contour sans le remplacer. Tout ce qui apparaît au survol apparaît aussi au focus (`:focus-within`) et au toucher.

Palier quotidien : onglets, bascules, raccourcis et navigation au clavier ne déclenchent aucune animation de plus de 120 ms, et aucune échelle à l'ouverture.

## 16. Remplacer un ressort

Motion anime par défaut les transformations avec un ressort. Donne une durée et une courbe explicites à chaque transition, ou fixe-les une fois à la racine.

```tsx
<MotionConfig transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>…</MotionConfig>
```

| Avant | Après |
|---|---|
| `transition={{ type: "spring", stiffness: 300, damping: 20 }}` | `transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}` |
| `cubic-bezier(.34, 1.56, .64, 1)` (dépasse 1) | `cubic-bezier(.22, 1, .36, 1)` |
| `transition: all .3s ease` | `transition: opacity 200ms cubic-bezier(.22,1,.36,1), transform 200ms cubic-bezier(.22,1,.36,1)` |
| `transition: height 300ms` | animer `transform` ou `clip-path` sur le contenu, ou passer par une View Transition |

## 17. Infobulle accessible

Un `title=` ne se lit ni au clavier ni au toucher. Deux cas, deux réponses.

Le `title` ne fait que **nommer** un bouton à icône : remplace-le par `aria-label`, rien d'autre.

Le `title` porte une **information** (détail d'une cellule, valeur complète d'un texte tronqué, explication d'un sigle) : il lui faut une infobulle qui s'ouvre au survol, au focus et au toucher, et qui se ferme à Échap. L'information garde la même discrétion qu'avant : elle ne s'affiche pas en clair dans la page. Si elle peut être personnelle (remarque, note, montant), ne la rends pas plus visible qu'elle ne l'était sans décision de produit.

```html
<span class="tip">
  <button type="button" class="tip__trigger" aria-describedby="tip-zone2">Zone 2</button>
  <span role="tooltip" id="tip-zone2" class="tip__bubble">32 min entre 60 et 70 % de la FC max</span>
</span>
```

```css
.tip { position: relative; display: inline-block; }
.tip__bubble {
  position: absolute; inset-block-end: calc(100% + 6px); inset-inline-start: 0;
  opacity: 0; visibility: hidden; transform: scale(var(--motion-popover-scale));
  transform-origin: bottom left;                     /* part du déclencheur (POP-02) */
  transition: opacity var(--motion-popover-out) var(--motion-ease-in),
              transform var(--motion-popover-out) var(--motion-ease-in),
              visibility 0s var(--motion-popover-out);
}
/* Ouverte au focus clavier, au toucher, et tant que le pointeur est sur la bulle (WCAG 1.4.13).
   `data-dismissed` : fermée par Échap, jusqu'à ce que le pointeur ou le focus s'en aille. */
.tip:focus-within:not([data-dismissed]) .tip__bubble,
.tip[data-open] .tip__bubble {
  opacity: 1; visibility: visible; transform: none;
  transition: opacity var(--motion-popover-in) var(--motion-ease-out), transform var(--motion-popover-in) var(--motion-ease-out);
}
@media (hover: hover) {
  .tip:hover:not([data-dismissed]) .tip__bubble {
    opacity: 1; visibility: visible; transform: none;
    transition: opacity var(--motion-popover-in) var(--motion-ease-out), transform var(--motion-popover-in) var(--motion-ease-out);
  }
}
```

```js
// Toucher : un appui ouvre, un appui ailleurs ferme.
document.addEventListener('click', (event) => {
  const tip = event.target.closest('.tip');
  document.querySelectorAll('.tip[data-open]').forEach((open) => { if (open !== tip) open.removeAttribute('data-open'); });
  if (tip) tip.toggleAttribute('data-open');
});
// Échap ferme toute bulle ouverte (survol, focus ou toucher) sans déplacer le focus.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  document.querySelectorAll('.tip:hover, .tip:focus-within, .tip[data-open]').forEach((tip) => {
    tip.removeAttribute('data-open');
    tip.setAttribute('data-dismissed', '');
  });
});
// La bulle redevient disponible dès que le pointeur ou le focus a quitté son déclencheur.
document.addEventListener('focusout', (event) => {
  const tip = event.target.closest('.tip');
  if (tip && !tip.contains(event.relatedTarget)) tip.removeAttribute('data-dismissed');
});
document.addEventListener('mouseleave', (event) => {      // ne remonte pas : écoute en capture
  if (event.target instanceof Element && event.target.matches('.tip')) event.target.removeAttribute('data-dismissed');
}, true);
```

Délai (POP-06) : au survol, la bulle attend `--ux-tooltip-delay` (400 ms) ; au focus du clavier, elle s'ouvre tout de suite. Un groupe d'infobulles voisines (barre d'outils) n'attend qu'une fois.

```css
@media (hover: hover) {
  .tip:hover:not([data-dismissed]) .tip__bubble { transition-delay: var(--ux-tooltip-delay); }
  .tipgroup[data-warm] .tip:hover .tip__bubble { transition-delay: 0s; }   /* une voisine vient d'être ouverte */
}
```

Le déclencheur est un vrai bouton, donc focusable et d'au moins 44 px au toucher. Un texte tronqué seul (`text-overflow: ellipsis`) reçoit `tabindex="0"` pour être atteint au clavier. Si le projet a déjà un composant d'infobulle ou une bibliothèque qui en fournit un, utilise-le : un seul composant partagé, pas une infobulle par vue.

## 18. Grille dense

Calendrier, cases à cocher d'un tableau de données, nuancier : la densité se garde à la souris, la cible s'agrandit au doigt (FIT-08).

```css
.cell-check {                                          /* le label qui enveloppe la case */
  position: relative;
  display: inline-grid; place-items: center;
  inline-size: 24px; block-size: 24px;               /* plancher au pointeur fin */
}
@media (pointer: coarse) {
  /* La zone déborde du dessin, la grille ne bouge pas */
  .cell-check::before { content: ""; position: absolute; inset: -10px; }
}

/* Calendrier à 7 colonnes : 44 px dès que la largeur le permet */
.calendar { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
.calendar__day { min-block-size: 44px; }
```

`.cell-check` est le `<label>` autour de la case, pas l'`<input>` : un `input` ne rend pas de pseudo-élément. Deux zones agrandies voisines se touchent sans se recouvrir : avec un débord de 10 px de chaque côté, il faut au moins 20 px entre deux dessins. Sinon, agrandis la ligne plutôt que la case. À 320 px de large, sept colonnes font 41 px au mieux une fois les marges retirées : l'écart est accepté si la grille tient 44 px à 375 px, et il se note une fois, sur la grille.

## 19. Actions de ligne

Huit boutons répétés sur chaque ligne d'un tableau, c'est huit colonnes de bruit. Trois actions au plus restent visibles, les plus fréquentes, en icônes ; le reste va sous « … » (HIC-06). Lesquelles restent visibles est une décision de produit.

```html
<td>
  <div class="row-actions">
    <button type="button" class="icon-btn" aria-label="Voir la commande 96YD8Z9G">
      <svg aria-hidden="true">…</svg>
    </button>
    <button type="button" class="icon-btn" aria-label="Modifier la commande 96YD8Z9G">
      <svg aria-hidden="true">…</svg>
    </button>
    <button type="button" class="icon-btn" aria-label="Autres actions pour la commande 96YD8Z9G"
            aria-haspopup="menu" aria-expanded="false" aria-controls="menu-96YD8Z9G">
      <svg aria-hidden="true">…</svg>
    </button>
    <ul role="menu" id="menu-96YD8Z9G" hidden>
      <li role="none"><button type="button" role="menuitem">Copier</button></li>
      <li role="none"><button type="button" role="menuitem">Exporter</button></li>
      <li role="none"><button type="button" role="menuitem">Archiver</button></li>
      <li role="separator"></li>
      <li role="none"><button type="button" role="menuitem" class="is-danger">Supprimer</button></li>
    </ul>
  </div>
</td>
```

```css
.row-actions { display: flex; gap: 12px; justify-content: flex-end; }
.icon-btn {
  position: relative;
  inline-size: 32px; block-size: 32px; border: 0;    /* le dessin reste compact */
}
.icon-btn::before { content: ""; position: absolute; inset: -6px; }   /* zone de 44 px (FIT-04) */

/* Révélées au survol de la ligne : seulement là où l'on survole, et toujours au focus clavier */
@media (hover: hover) {
  .row .row-actions { opacity: 0; transition: opacity var(--motion-frequent) var(--motion-ease-out); }
  .row:hover .row-actions,
  .row:focus-within .row-actions { opacity: 1; }
}
```

- Le nom accessible porte l'objet de la ligne (« Modifier la commande 96YD8Z9G ») : sans lui, un lecteur d'écran entend cinquante fois « Modifier ». L'infobulle (recette 17) reprend le verbe seul.
- `.row-actions` est un `<div>` dans la cellule, pas la cellule : un `<td>` en `display: flex` cesse d'être une cellule de tableau et la colonne se désaligne.
- Aucun bouton de ligne n'a le style primaire. L'action primaire de la vue est ailleurs (« Nouvelle commande »).
- La suppression est la dernière entrée du menu, après un séparateur. Si elle doit rester visible, elle est seule de son côté de la ligne, pas collée à « Modifier » (FIT-05).
- Avec un écart de 12 px entre deux dessins de 32 px, les zones agrandies se touchent sans se recouvrir. Le menu suit la recette 7 (origine sur le bouton « … », Échap rend le focus) et HIC-01 (7 entrées au plus).
- Au toucher il n'y a pas de survol : les actions restent affichées. `mesure-dom.js` signale ces boutons comme « transparents » tant que la ligne n'est pas survolée : c'est attendu.
- Sur mobile, quand la ligne devient une carte, garde la même règle : une action au pouce, le reste sous « … ».

## 20. Saisie tolérante et numéro par blocs

Le champ accepte ce que les gens tapent, nettoie à la sortie du champ et avant l'envoi, et n'affiche une erreur que s'il ne sait pas interpréter (FRM-06). Jamais pendant la frappe : le curseur saute.

```js
const stripSpaces = (value) => value.replace(/[\s\u00a0\u202f]/g, '');

const clean = {
  text: (value) => value.trim().replace(/\s+/g, ' '),
  email: (value) => value.trim(),
  code: (value) => stripSpaces(value).toUpperCase(),              // code promo, référence
  iban: (value) => stripSpaces(value).replace(/-/g, '').toUpperCase(),
  // « +41 (0)79 123 45 67 » → « +41791234567 » : le (0) d'usage tombe, le + de tête reste
  phone: (value) => value.trim().replace(/\(0\)/, '').replace(/[\s.()\/-]/g, ''),
};

/**
 * « 1'308,50 », « 1 308.5 », « 1.308,50 », « 1,234,567 » → un nombre. `null` si ce n'est pas un montant.
 * Un signe unique (« 1,308 ») se lit comme une décimale ; répété (« 1.234.567 »), il sépare les milliers.
 */
function parseAmount(raw) {
  const text = stripSpaces(raw).replace(/['’]/g, '').replace(/^[−–]/, '-');
  const comma = text.lastIndexOf(',');
  const dot = text.lastIndexOf('.');
  let decimal = '';
  if (comma > -1 && dot > -1) decimal = comma > dot ? ',' : '.';   // les deux signes : le dernier est la décimale
  else if (comma > -1) decimal = text.indexOf(',') === comma ? ',' : '';
  else if (dot > -1) decimal = text.indexOf('.') === dot ? '.' : '';
  const cut = decimal ? text.lastIndexOf(decimal) : text.length;
  const whole = text.slice(0, cut);
  const fraction = text.slice(cut + 1);
  // Partie entière : des chiffres, ou des groupes de 3 séparés par un même signe. « 1.2,50 » est refusé.
  if (!/^-?(?:\d+|\d{1,3}([.,])\d{3}(?:\1\d{3})*)$/.test(whole)) return null;
  if (decimal && !/^\d+$/.test(fraction)) return null;
  return Number(whole.replace(/[.,]/g, '') + (decimal ? `.${fraction}` : ''));
}

// Affichage par blocs (HIC-05) : « CH93 0076 2011 6238 5295 7 »
const groupBy4 = (value) => value.replace(/(.{4})(?=.)/g, '$1 ');

field.addEventListener('blur', () => { field.value = groupBy4(clean.iban(field.value)); });
form.addEventListener('submit', () => { field.value = clean.iban(field.value); });
```

```html
<!-- Un montant : pas type="number", qui refuse l'apostrophe et, selon la langue du navigateur, la virgule -->
<input type="text" inputmode="decimal" autocomplete="off" name="montant">
<input type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" name="iban">
```

- Sur iOS, le clavier de `inputmode="decimal"` n'a ni signe moins ni apostrophe : pour un montant qui peut être négatif, `inputmode="text"`.
- Pas de `maxlength` sur un champ où l'on colle : un IBAN collé avec ses espaces est coupé sans un mot. La longueur se vérifie après nettoyage.
- Un seul signe, « 1,308 » ou « 1.308 », se lit comme une décimale. C'est le bon choix dans une interface en français ; dans une interface en anglais, la virgule seule sépare les milliers. Suis la langue de l'interface, et réaffiche la valeur comprise à la sortie du champ (« 1.31 ») pour que l'erreur se voie avant l'envoi.
- Ce nettoyage ne remplace pas celui du serveur. Si le serveur refuse encore les espaces ou la casse, le signaler : l'assouplir est une décision de produit.
- Regrouper (HIC-05) : au-delà de 7 champs, des `<fieldset>` avec `<legend>`, 7 champs au plus par groupe. Une valeur à recopier d'un écran à l'autre (référence de paiement, code) reste affichée, avec un bouton « Copier ».

## 21. Profondeur : élévation, soulèvement, retournement

Une échelle de plans, et des ombres qui ne s'animent pas elles-mêmes.

```css
/* Les ombres du projet, rangées du plus bas au plus haut (PRO-01). Les z-index : motion-tokens.css. */
.card    { box-shadow: var(--shadow-1); }
.popover { box-shadow: var(--shadow-2); z-index: var(--z-popover); }
.modal   { box-shadow: var(--shadow-3); z-index: var(--z-modal); }
.toast   { box-shadow: var(--shadow-4); z-index: var(--z-toast); }

/* Changement de niveau (PRO-02) : l'ombre d'arrivée est déjà peinte, on anime son opacité */
.card { position: relative; }
.card::after {
  content: ""; position: absolute; inset: 0; border-radius: inherit;
  box-shadow: var(--shadow-2); opacity: 0; pointer-events: none;
  transition: opacity var(--motion-press) var(--motion-ease-out);
}
@media (hover: hover) { a.card:hover::after { opacity: 1; } }
a.card:focus-visible::after { opacity: 1; }
```

Seule une carte cliquable monte au survol : une carte qui se soulève sans rien ouvrir promet une action qui n'existe pas.

Élément saisi pour être glissé (MVT-03) : il se soulève, puis suit le pointeur. `scale` et `translate` sont deux propriétés distinctes, le soulèvement ne se bat pas avec le déplacement.

```css
.handle { cursor: grab; touch-action: none; }
.item {
  /* Au repos : la retombée (scale) et le retour à sa place (translate) sont animés */
  transition: scale var(--motion-press) var(--motion-ease-out),
              translate var(--motion-move) var(--motion-ease-out);
}
.item[data-dragging] {
  scale: var(--motion-lift-scale);
  cursor: grabbing;
  z-index: var(--z-popover);
  /* Saisi : le soulèvement est animé, le suivi du pointeur ne l'est pas */
  transition: scale var(--motion-press) var(--motion-ease-out);
}
.item[data-dragging]::after { opacity: 1; }            /* un niveau d'élévation de plus */
```

```js
let startX = 0;
let startY = 0;
handle.addEventListener('pointerdown', (event) => {
  startX = event.clientX;
  startY = event.clientY;
  handle.setPointerCapture(event.pointerId);
  item.toggleAttribute('data-dragging', true);         // le soulèvement est le retour à l'appui
});
handle.addEventListener('pointermove', (event) => {
  if (!item.hasAttribute('data-dragging')) return;
  item.style.translate = `${event.clientX - startX}px ${event.clientY - startY}px`;
});
const release = () => {
  item.removeAttribute('data-dragging');
  item.style.translate = '';                           // rejoint sa place, par la transition de .item
};
handle.addEventListener('pointerup', release);
handle.addEventListener('pointercancel', release);
```

Au relâchement, l'élément rejoint sa place (l'ancienne, ou la nouvelle une fois la liste réordonnée) en `--motion-move`, sans rebond. Un équivalent au clavier existe (ACC-04) : boutons « Monter » et « Descendre », ou Espace puis flèches.

Carte qui se retourne (PRO-03) :

```css
.flip { perspective: 800px; }
.flip__inner {
  position: relative; transform-style: preserve-3d;
  transition: transform var(--motion-move) var(--motion-ease-in-out);
}
.flip[data-flipped] .flip__inner { transform: rotateY(180deg); }
.flip__face { backface-visibility: hidden; }
.flip__face--back { position: absolute; inset: 0; transform: rotateY(180deg); }
```

La face cachée reçoit `inert` : ni focus, ni lecture. Sous reduced motion, la bascule devient un fondu enchaîné (recette 8).

## 22. Contenu qui suit, mouvement secondaire, états déclarés

Le contenu d'un conteneur qui entre le suit d'un cran, sur la même courbe, sans dépasser sa place (MVT-04) :

```css
.panel       { animation: panel-in var(--motion-popover-in) var(--motion-ease-out) both; }
.panel > *   { animation: content-follow var(--motion-popover-in) var(--motion-ease-out) var(--motion-stagger) both; }
@keyframes panel-in       { from { opacity: 0; transform: scale(var(--motion-popover-scale)); } }
@keyframes content-follow { from { opacity: 0; transform: translateY(4px); } }
```

Rien d'obligatoire : un contenu qui entre avec son conteneur est conforme. Au palier quotidien, pas de décalage du tout.

Mouvement secondaire (FOC-04) : un seul, plus petit que l'action, jamais avant elle.

```css
/* La flèche d'un bouton avance au survol */
.btn__arrow { transition: translate var(--motion-press) var(--motion-ease-out); }
@media (hover: hover) { .btn:hover .btn__arrow { translate: 2px 0; } }
```

```js
// Web Animations ne lit pas les variables CSS : on va chercher les tokens (TRA-10)
const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const ms = (name) => parseFloat(token(name)) * (token(name).endsWith('ms') ? 1 : 1000);

// Le compteur du panier pulse quand l'article est arrivé, pas quand il part
const flight = item.animate(path, { duration: ms('--motion-move'), easing: token('--motion-ease-in-out') });
flight.finished.then(() => pulse(cartBadge));          // la pulsation de la recette 12
```

États déclarés (MVT-05) : le mouvement relie deux états, le navigateur calcule les images entre les deux, et le retour passe par le même chemin.

| Avant | Après |
|---|---|
| `setInterval(() => { box.style.left = ++x + 'px'; }, 16)` | `box.toggleAttribute('data-open')` et `transition: transform var(--motion-move) var(--motion-ease-in-out)` |
| une boucle `requestAnimationFrame` qui fait varier l'opacité | `element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms('--motion-menu-in'), easing: token('--motion-ease-out') })` |
| une animation d'ouverture et une autre, différente, de fermeture | un seul attribut d'état ; la sortie reprend le chemin de l'entrée, 20 % plus courte (TRA-03) |

Une boucle `requestAnimationFrame` reste la bonne réponse pour suivre un geste : glissement, défilement, effet élastique.

## 23. Panneau de détail

Le détail s'ouvre à côté de la liste, sans la quitter. L'URL est la source de vérité : elle porte l'élément ouvert, le reste en découle.

```html
<ul id="list">
  <li><a href="?detail=a1" data-detail="a1">Commande A1</a></li>
  <li><a href="?detail=a2" data-detail="a2">Commande A2</a></li>
</ul>

<dialog id="panel" class="panel" aria-labelledby="panel-title">
  <header class="panel__header">
    <h2 id="panel-title" tabindex="-1"></h2>
    <button type="button" data-step="-1" aria-label="Précédent">‹</button>
    <button type="button" data-step="1" aria-label="Suivant">›</button>
    <button type="button" data-close aria-label="Fermer">×</button>
  </header>
  <div class="panel__body"></div>
</dialog>
```

```css
.panel {
  position: fixed; inset: 0 0 0 auto;
  inline-size: min(480px, 100vw); block-size: 100dvh; max-block-size: none; max-inline-size: none;
  margin: 0; padding: 0; border: 0;
  z-index: var(--z-modal);
  transform: translateX(100%);
  transition:
    transform var(--motion-popover-out) var(--motion-ease-in),
    display var(--motion-popover-out) allow-discrete;
}
.panel[open] {
  display: grid; grid-template-rows: auto 1fr;      /* l'en-tête reste, le contenu défile */
  transform: none;
  transition-duration: var(--motion-popover-in);
  transition-timing-function: var(--motion-ease-out);
}
@starting-style { .panel[open] { transform: translateX(100%); } }
.panel__header { display: flex; align-items: center; gap: 8px; padding: 12px 16px; }
.panel__header h2 { flex: 1; margin: 0; }
.panel__header button { min-inline-size: var(--ux-target-min); min-block-size: var(--ux-target-min); }
.panel__body { overflow-y: auto; overscroll-behavior: contain; padding: 16px; }
[data-detail][aria-current] { font-weight: 600; }   /* la ligne ouverte reste repérable */

@media (prefers-reduced-motion: reduce) { .panel { transition: none; } }
```

```js
const panel = document.querySelector('#panel');
const rows = () => [...document.querySelectorAll('[data-detail]')];   // l'ordre affiché, filtres compris
const current = () => new URL(location.href).searchParams.get('detail');

function go(id, { replace = false } = {}) {
  const url = new URL(location.href);
  id ? url.searchParams.set('detail', id) : url.searchParams.delete('detail');
  // Une seule entrée d'historique par ouverture : retour ferme, au lieu de remonter chaque élément vu.
  const opened = !!history.state?.panel || !replace;
  history[replace ? 'replaceState' : 'pushState']({ panel: !!id && opened }, '', url);
  render();
}

function render() {
  const id = current();
  const list = rows();
  const index = list.findIndex((row) => row.dataset.detail === id);
  for (const row of list) row.ariaCurrent = row.dataset.detail === id ? 'true' : null;
  if (!id) {
    if (!panel.open) return;
    const last = list.find((row) => row.dataset.detail === panel.dataset.id);
    panel.close();
    last?.focus();                                                    // POP-04
    return;
  }
  panel.dataset.id = id;
  panel.querySelector('h2').textContent = list[index]?.textContent ?? id;
  panel.querySelector('[data-step="-1"]').disabled = index <= 0;
  panel.querySelector('[data-step="1"]').disabled = index < 0 || index === list.length - 1;
  // Charge ici le contenu dans .panel__body : squelette puis données (recettes 4 et 5).
  if (!panel.open) { panel.show(); panel.querySelector('h2').focus(); }
}

const step = (delta) => {
  const list = rows();
  const next = list[list.findIndex((row) => row.dataset.detail === current()) + delta];
  if (next) go(next.dataset.detail, { replace: true });
};
// Ouvert par un clic : on revient en arrière. Ouvert par un lien partagé : on retire l'élément de l'URL.
const close = () => (history.state?.panel ? history.back() : go(null, { replace: true }));

document.addEventListener('click', (event) => {
  const row = event.target.closest('[data-detail]');
  if (row && !event.metaKey && !event.ctrlKey && !event.shiftKey) {   // Cmd + clic ouvre toujours un onglet
    event.preventDefault();
    go(row.dataset.detail, { replace: panel.open });                  // panneau ouvert : il change de contenu
  }
  const button = event.target.closest('#panel [data-step]');
  if (button) step(Number(button.dataset.step));
  if (event.target.closest('#panel [data-close]')) close();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && panel.open && !event.defaultPrevented) close();
});
addEventListener('popstate', render);
render();                                                             // lien partagé ou rechargement
```

- **Avec voile**, quand la tâche demande toute l'attention : `showModal()` à la place de `show()`. Le navigateur garde alors le focus à l'intérieur, et Échap émet `cancel` : intercepte-le pour passer par `close()`, sinon l'URL garde l'élément.
- **Next.js** : une route parallèle avec route interceptée donne le même résultat. Le clic ouvre le panneau, un rechargement ou un lien partagé ouvre la page complète.
- **Saisie en cours** : `close()` et `step()` vérifient d'abord s'il reste une modification non enregistrée, et proposent d'enregistrer. Le retour du navigateur passe par `render()` : garde un brouillon plutôt que de bloquer.
- **Onglets** : `role="tablist"` sous l'en-tête, dans la zone fixe. L'onglet actif reste le même quand on passe à l'élément suivant.

## 24. Tableau de données

La question d'abord : « qui dois-je relancer ? ». Client, montant, échéance, statut et responsable y répondent. Le reste est derrière « Colonnes » et dans le panneau de détail (recette 23).

```html
<button type="button" popovertarget="cols">Colonnes</button>
<fieldset id="cols" popover><legend>Colonnes affichées</legend></fieldset>

<div class="table-scroll" role="region" aria-labelledby="t-title" tabindex="0">
  <table class="data" data-key="factures">
    <caption id="t-title">Factures à relancer</caption>
    <thead>
      <tr>
        <th scope="col" data-col="client">Client</th>
        <th scope="col" data-col="montant" class="num">Montant (CHF)</th>
        <th scope="col" data-col="echeance">Échéance</th>
        <th scope="col" data-col="statut">Statut</th>
        <th scope="col" data-col="responsable">Responsable</th>
        <th scope="col" data-col="reference" data-optional>Référence</th>
      </tr>
    </thead>
    <tbody>
      <tr data-late>
        <th scope="row"><a href="?detail=f1" data-detail="f1">Atelier Exemple</a></th>
        <td class="num">12’480.00</td><td>12.11.2026</td><td>En retard</td><td>Camille</td><td>F-001</td>
      </tr>
      <tr>
        <th scope="row"><a href="?detail=f2" data-detail="f2">Studio Modèle</a></th>
        <td class="num">950.50</td><td>15.01.2027</td><td>À venir</td><td>Sacha</td><td>F-002</td>
      </tr>
    </tbody>
  </table>
</div>
```

```css
.table-scroll { overflow: auto; max-block-size: 80dvh; }
.data { border-collapse: separate; border-spacing: 0; inline-size: 100%; }   /* collapse perd les bordures des cellules figées */
.data th, .data td { padding: 12px 16px; text-align: start; white-space: nowrap; background: var(--surface, Canvas); }
.data thead th { position: sticky; inset-block-start: 0; z-index: 1; }
.data tr > :first-child { position: sticky; inset-inline-start: 0; max-inline-size: 45vw; overflow: hidden; text-overflow: ellipsis; }
.data thead tr > :first-child { z-index: 2; }                                /* le coin passe devant les deux */
.data .num { text-align: end; font-variant-numeric: tabular-nums; }
.data [data-late] > * { background: var(--surface-late, #fdecea); }          /* fond opaque : la cellule figée recouvre */
.data tbody tr { cursor: pointer; }
.data tbody tr:focus-within > * { box-shadow: inset 0 -2px currentColor; }
```

```js
const table = document.querySelector('.data');

// Colonnes : le choix est gardé pour la prochaine visite
const heads = [...table.tHead.rows[0].cells];
const storeKey = `colonnes:${table.dataset.key}`;
const read = () => { try { return JSON.parse(localStorage.getItem(storeKey)); } catch { return null; } };
const shown = new Set(read() ?? heads.filter((h) => !('optional' in h.dataset)).map((h) => h.dataset.col));
function showColumns() {
  heads.forEach((head, i) => {
    const visible = i === 0 || shown.has(head.dataset.col);                  // la première ne se masque pas
    for (const row of table.rows) row.cells[i].hidden = !visible;
  });
}
heads.slice(1).forEach((head) => {
  const label = document.createElement('label');
  const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: shown.has(head.dataset.col) });
  box.addEventListener('change', () => {
    shown[box.checked ? 'add' : 'delete'](head.dataset.col);
    try { localStorage.setItem(storeKey, JSON.stringify([...shown])); } catch {}
    showColumns();
  });
  label.append(box, ` ${head.textContent}`);
  document.querySelector('#cols').append(label);
});
showColumns();

// Ligne entière cliquable : le clic est rendu au lien, qui reste le seul arrêt au clavier
table.tBodies[0].addEventListener('click', (event) => {
  if (event.target.closest('a, button, input, select, label, [role="menu"]')) return;
  if (String(getSelection())) return;                                        // la personne copie un texte
  const link = event.target.closest('tr')?.querySelector('a[href]');
  link?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: event.metaKey, ctrlKey: event.ctrlKey, shiftKey: event.shiftKey }));
});
```

- Les nombres passent par un seul format : `new Intl.NumberFormat('fr-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })`. L'unité est dans l'en-tête.
- `tabindex="0"` sur le conteneur : sans lui, une personne au clavier ne peut pas faire défiler le tableau.
- Une colonne masquée qui filtre ou trie encore le tableau le dit : garde le filtre visible au-dessus.
- Sur mobile, au-delà de 3 colonnes, une liste de cartes se lit souvent mieux : nom et montant sur la première ligne, statut dessous.

## 25. Navigation et adresse

Un lien mène, un bouton agit (NAV-01). Ce qui change de vue est un `<a href>` : le navigateur donne alors Cmd + clic, clic du milieu, l'aperçu de l'adresse et « copier le lien » sans une ligne de code.

```jsx
// ✗ ni Cmd + clic, ni clavier, ni lecteur d'écran
<div onClick={() => router.push(`/comptes/${id}`)}>{name}</div>
<button onClick={() => router.push('/reglages')}>Réglages</button>

// ✓
<Link href={`/comptes/${id}`}>{name}</Link>
```

`router.push` reste juste après une action qui réussit (créer, puis ouvrir ce qui vient d'être créé). Pour une ligne de tableau entière, voir la recette 24 : le clic est rendu au lien de la première cellule.

L'état de la vue est dans l'adresse (NAV-02, NAV-03). Une seule source : l'adresse. Le composant la lit, il ne la recopie pas dans un état local.

```jsx
'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export function useParam(name, fallback = '') {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const value = params.get(name) ?? fallback;
  const set = (next, { history = 'replace' } = {}) => {
    const query = new URLSearchParams(params);
    if (next === fallback || next === '') query.delete(name); else query.set(name, next);   // l'adresse par défaut reste propre
    const url = query.size ? `${pathname}?${query}` : pathname;
    router[history](url, { scroll: false });
  };
  return [value, set];
}
```

- Un filtre, un tri, une recherche **remplacent** l'entrée d'historique : précédent ne rejoue pas chaque frappe.
- Un onglet, une page de résultats, un panneau de détail **ajoutent** une entrée : précédent les referme (DET-03).
- Une recherche écrit dans l'adresse après une pause de 300 ms, pas à chaque touche.
- Sans framework : `history.replaceState` ou `pushState`, et un écouteur `popstate` qui relit l'adresse.

Où suis-je (NAV-04) :

```jsx
<Link href="/factures" aria-current={pathname.startsWith('/factures') ? 'page' : undefined}>Factures</Link>
```

```css
[aria-current="page"] { font-weight: 600; box-shadow: inset 2px 0 0 currentColor; }   /* pas la couleur seule */
```

Le titre du document commence par ce qui distingue la vue : « Facture 2026-014 · Factures · Produit », pas « Produit » partout.

Défilement (NAV-05) :

```css
@media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }
:target, [id] { scroll-margin-top: var(--header-height, 0px); }
```

Aucun écouteur `wheel` ou `touchmove` qui appelle `preventDefault()` hors d'un canevas (carte, schéma) que la personne a choisi de manipuler. Une galerie horizontale utilise `scroll-snap-type: x proximity`, pas un défilement réécrit.

## 26. Formulaire : envoi, erreurs, collage

```html
<form novalidate>
  <div class="field">
    <label for="email">Adresse e-mail</label>
    <input id="email" name="email" type="email" autocomplete="email" inputmode="email"
           aria-describedby="email-error" required>
    <p id="email-error" class="field__error" hidden></p>
  </div>
  <button type="submit">Créer le compte</button>
</form>
```

```js
form.addEventListener('submit', (event) => {
  const invalid = [...form.elements].filter((field) => field.willValidate && !field.checkValidity());
  for (const field of form.elements) {
    if (!field.willValidate) continue;
    const error = document.getElementById(`${field.id}-error`);
    const bad = invalid.includes(field);
    field.setAttribute('aria-invalid', String(bad));
    if (error) { error.hidden = !bad; error.textContent = bad ? messageFor(field) : ''; }   // dit comment corriger
  }
  if (invalid.length) {
    event.preventDefault();
    invalid[0].focus();                                    // FRM-07 : le focus va au premier champ en erreur
  }
});
```

- **Entrée envoie** (FRM-09) parce que le bouton est un `type="submit"` dans un `<form>` : rien à coder. Dans une zone de texte, ajoute Cmd ou Ctrl + Entrée : `if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) form.requestSubmit();`
- **Le bouton n'est pas grisé** tant que le formulaire est incomplet (FRM-10) : il valide à l'appui et montre ce qui manque. Il n'est neutralisé que pendant l'envoi, avec `aria-disabled` (CHG-03).
- **Le collage passe** (FRM-08) : aucun `onPaste` qui annule. Un code à 6 chiffres est un seul champ `autocomplete="one-time-code" inputmode="numeric"` ; s'il est dessiné en six cases, la première accepte le collage entier et répartit.
- **Mots de passe** : `autocomplete="username"` et `current-password` à la connexion, `new-password` à la création. Pas de champ renommé ou masqué pour tromper le gestionnaire.
- **Rien n'est redemandé** (FRM-11) : l'adresse de facturation reprend l'adresse de livraison par défaut, l'étape 3 ne redemande pas l'e-mail de l'étape 1.
- **Saisie non enregistrée** : garde un brouillon, ou préviens avant de quitter.

```js
const dirty = () => form.dataset.dirty === 'true';
form.addEventListener('input', () => { form.dataset.dirty = 'true'; });
form.addEventListener('submit', () => { form.dataset.dirty = 'false'; });
addEventListener('beforeunload', (event) => { if (dirty()) event.preventDefault(); });
```

## 27. Repli à 320 px, glisser sans glisser, structure de page

Repli (ACC-09). À 320 px, tout tient sur une colonne ; seul ce qui a deux dimensions défile, chez lui.

```css
.page { min-width: 0; }
.row { display: flex; flex-wrap: wrap; gap: var(--space-3); }
.row > * { min-width: 0; }                        /* un enfant flex ne rétrécit pas sous son contenu sans ça */
.long { overflow-wrap: anywhere; }                 /* adresse, e-mail, identifiant */
img, video, svg { max-width: 100%; height: auto; }
.table-wrap { overflow-x: auto; overscroll-behavior-x: contain; }   /* le tableau défile, pas la page */
```

Les pièges habituels : une largeur fixe en pixels, `white-space: nowrap` sur un titre, `100vw` (qui compte la barre de défilement, et déborde de sa largeur dès qu'elle est visible : Windows, ou un Mac avec une souris), une unité de conteneur (`100cqw`) sur le conteneur qui défile, pour la même raison.

Glisser sans glisser (ACC-10). Chaque élément qui se glisse porte les mêmes déplacements en boutons.

```html
<li class="card">
  <span class="card__title">Relancer le devis</span>
  <button type="button" aria-label="Monter Relancer le devis">↑</button>
  <button type="button" aria-label="Descendre Relancer le devis">↓</button>
  <button type="button" aria-haspopup="menu">Déplacer vers…</button>
</li>
```

Un curseur a un champ de valeur à côté de lui, ou répond à un clic sur la piste. Un panneau redimensionnable a deux positions accessibles par un bouton. Annonce le résultat (`role="status"` : « Relancer le devis, position 2 sur 5 »).

Structure (ACC-11).

```html
<body>
  <a class="skip" href="#contenu">Aller au contenu</a>
  <nav aria-label="Principale">…</nav>
  <main id="contenu" tabindex="-1">
    <h1>Factures</h1>
    <nav aria-label="Fil d'Ariane">…</nav>
    <section aria-labelledby="t-ouvertes"><h2 id="t-ouvertes">Ouvertes</h2>…</section>
  </main>
</body>
```

```css
.skip { position: absolute; inset-inline-start: 8px; inset-block-start: -100px; }
.skip:focus-visible { inset-block-start: 8px; }       /* visible dès qu'il reçoit le focus */
```

Un seul `h1` par vue, celui qui la nomme. Un titre dans une navigation ou un panneau latéral n'est pas un `h2` placé avant le `h1` : c'est un libellé (`aria-label` sur la `<nav>`), ou il vient après dans le document.
