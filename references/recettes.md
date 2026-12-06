# Recettes d'implémentation

Une implémentation de référence par famille de règles. Les exemples sont en CSS et JavaScript nus, avec la variante React ou Motion quand elle diffère. Adapte-les à la pile du projet : la règle compte, pas la syntaxe. Toutes les valeurs viennent de `assets/motion-tokens.css`.

## Sommaire

1. Tokens et reduced motion (TRA-10, ACC-01, ACC-02)
2. Cibles (FIT-03, FIT-04, FIT-06, FIT-07)
3. Bouton : appui et loader intégré (DOH-01, TRA-06, CHG-01 à CHG-07)
4. Squelette de section (CHG-10 à CHG-18)
5. Les quatre états d'une zone asynchrone (CHG-18, DOH-05, DOH-06)
6. Interface optimiste (DOH-03)
7. Pop-over et menu (POP-01 à POP-04, TRA-03, TRA-04, FRQ-04)
8. Fondu enchaîné entre deux états (ETA-01, ETA-02)
9. Changement d'icône (ETA-03)
10. Un élément devient un autre (ETA-04)
11. Entrée par masque et liste décalée (ENT-01 à ENT-03, TRA-05)
12. Pulsation de réussite (SUC-01 à SUC-03)
13. Un seul point à la fois (FOC-01 à FOC-03)
14. Objet en mouvement et effet élastique (MVT-01, MVT-02, RES-02)
15. Focus, survol, clavier (ACC-03, ACC-05, FRQ-01)
16. Remplacer un ressort (RES-01)
17. Infobulle accessible (ACC-05)
18. Grille dense (FIT-08)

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
