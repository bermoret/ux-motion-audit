# Référentiel UX et mouvement

126 règles en 19 familles. Chaque règle a un identifiant, que le rapport reprend tel quel. À lire en entier avant de juger (étape 3) ou de construire : un verdict ne se rend pas sur une règle résumée de mémoire.

## Sommaire

- [A. Cibles et placement (loi de Fitts)](#a-cibles-et-placement-loi-de-fitts) : FIT, 8 règles
- [B. Choix (lois de Hick et de Miller)](#b-choix-lois-de-hick-et-de-miller) : HIC, 6 règles
- [C. Réactivité (seuil de Doherty)](#c-réactivité-seuil-de-doherty) : DOH, 8 règles
- [D. États de chargement](#d-états-de-chargement) : CHG, 17 règles
- [E. Transitions : courbes et durées](#e-transitions-courbes-et-durées) : TRA, 11 règles
- [F. Pop-overs et menus](#f-pop-overs-et-menus) : POP, 7 règles
- [G. Objets en mouvement](#g-objets-en-mouvement) : MVT, 5 règles
- [H. Réussite](#h-réussite) : SUC, 3 règles
- [I. Pas de ressort](#i-pas-de-ressort) : RES, 3 règles
- [J. Changements d'état](#j-changements-détat) : ETA, 4 règles
- [K. Entrée par masque](#k-entrée-par-masque) : ENT, 4 règles
- [L. Un seul point à la fois, et fréquence](#l-un-seul-point-à-la-fois-et-fréquence) : FOC, FRQ, 8 règles
- [M. Accessibilité](#m-accessibilité) : ACC, 11 règles
- [N. Formulaires, erreurs et notifications](#n-formulaires-erreurs-et-notifications) : FRM, 11 règles
- [O. Profondeur](#o-profondeur) : PRO, 3 règles
- [P. Conventions (loi de Jakob)](#p-conventions-loi-de-jakob) : JAK, 3 règles
- [Q. Détail et densité](#q-détail-et-densité) : DET, 4 règles
- [R. Tableaux de données](#r-tableaux-de-données) : TAB, 5 règles
- [S. Navigation et adresse](#s-navigation-et-adresse) : NAV, 5 règles

## Lecture

Gr. = gravité par défaut (B bloquant, M majeur, m mineur). Deux lettres : la règle dit quel cas prend laquelle.

## A. Cibles et placement (loi de Fitts)

Une cible grande et proche se touche plus vite qu'une petite et lointaine.

| ID | Règle | Gr. |
|---|---|---|
| FIT-01 | L'action principale est la plus grosse cible de la vue (compare les surfaces). | M |
| FIT-02 | Elle se trouve là où l'attention se porte déjà : à côté du champ qu'on vient de remplir, en bas de la carte. Pas en haut à droite de la page. | M |
| FIT-03 | Toute cible qui se touche fait au moins 44 × 44 px (WCAG 2.5.5). Viser 48 × 48 px quand la place le permet. Sous 24 × 24 px sans espacement compensatoire, c'est un échec WCAG 2.2 AA (2.5.8) : bloquant. | M / B |
| FIT-04 | Si l'icône est plus petite, la zone cliquable est agrandie au-delà du dessin (padding ou pseudo-élément). Mesure la zone, pas le dessin. | M |
| FIT-05 | Une action destructrice ne se place jamais à côté de l'action principale. | M |
| FIT-06 | Deux cibles voisines sont séparées d'au moins 8 px, ou se touchent sans zone morte entre elles. | m |
| FIT-07 | Sur mobile, l'action principale est atteignable au pouce (moitié basse de l'écran) et hors des zones système (`env(safe-area-inset-*)`). | m |
| FIT-08 | Grille dense (cases d'un calendrier, cases à cocher d'un tableau de données, nuancier) : 24 px au moins au pointeur fin, 44 px au toucher (`@media (pointer: coarse)`). Si 44 px ne tient pas à 320 px de large (7 colonnes), l'écart est accepté quand la grille tient à 375 px ; il se note une fois, sur la grille. | m |

FIT-02 et FIT-05 déplacent des actions : ce sont des décisions de produit (étape 5).

## B. Choix (lois de Hick et de Miller)

Chaque choix en plus fait hésiter, et on ne garde en tête que quelques éléments à la fois. Les règles de cette famille se constatent toujours, et leur correctif est une décision de produit (étape 5) : il se propose, il ne s'applique pas d'office. Seule exception : afficher un numéro par blocs (HIC-05), qui est mécanique.

| ID | Règle | Gr. |
|---|---|---|
| HIC-01 | Un menu a 7 entrées au plus. Au-delà, regrouper, ou ranger les choix rares sous « Plus ». | M |
| HIC-02 | Une vue n'a qu'une seule action primaire, avec un seul style de bouton primaire. Compte-les, modales comprises (une modale est une vue). | M |
| HIC-03 | Un formulaire ne demande que ce qui est utile maintenant. Le reste vient après. | M |
| HIC-04 | Une bonne valeur par défaut remplace un choix de plus. Tout sélecteur sans valeur par défaut se justifie. | m |
| HIC-05 | Au-delà de 7 éléments de même niveau (champs d'un formulaire, réglages, liens d'une navigation, cartes d'un tableau de bord), ils sont regroupés en paquets titrés de 7 au plus (loi de Miller). Les lignes d'une liste de données ne sont pas concernées. Un numéro long s'affiche par blocs (IBAN par 4, téléphone, référence). Rien n'est à retenir d'un écran à l'autre : ce qu'il faut recopier ou comparer reste affiché. | M |
| HIC-06 | Dans un tableau ou une liste, une ligne montre 3 actions au plus ; les autres sont sous un menu « … », lui-même soumis à HIC-01. Aucune n'a le style primaire : répété sur chaque ligne, il fait autant d'actions primaires que de lignes (HIC-02). La suppression est dans le menu, en dernier et séparée, ou à l'écart des autres (FIT-05). Les actions s'atteignent au clavier et au toucher, pas seulement au survol de la ligne (ACC-05). | M |

## C. Réactivité (seuil de Doherty)

Sous 400 ms, l'interface paraît fluide.

| ID | Règle | Gr. |
|---|---|---|
| DOH-01 | Un appui donne un retour visuel en moins de 100 ms : le bouton passe à l'échelle 0.97. | B |
| DOH-02 | Le système répond en moins de 400 ms. | M |
| DOH-03 | Si le résultat ne peut pas arriver en moins de 400 ms, l'interface affiche tout de suite le résultat attendu (interface optimiste) et corrige en cas d'erreur, de façon visible. | M |
| DOH-04 | Si ce n'est pas possible, un chargement est visible dès 400 ms (loader ou squelette). Jamais un écran figé. | B |
| DOH-05 | Au-delà de 2 s, l'interface dit ce qui se passe, en texte. | M |
| DOH-06 | Au-delà de 10 s, la progression est chiffrée (barre, étapes) et l'utilisateur peut annuler ou continuer ailleurs. | M |
| DOH-07 | INP ≤ 200 ms au 75e centile (au-delà de 500 ms : mauvais). Le gestionnaire d'événement rend d'abord le retour visuel, le travail lourd vient après. | M |
| DOH-08 | L'interface ne se verrouille jamais pendant une animation : on peut agir tout de suite, et une animation interrompue repart de son état courant, sans saut. | M |

## D. États de chargement

Le chargement s'affiche là où l'action a eu lieu, et prend la forme de ce qui arrive.

**Dans les boutons**

| ID | Règle | Gr. |
|---|---|---|
| CHG-01 | Toute action asynchrone lancée par un bouton affiche son chargement dans ce bouton : un loader dans le bouton, pas ailleurs dans la page, pas en voile plein écran. | M |
| CHG-02 | Le bouton garde sa largeur et sa hauteur pendant le chargement. Le loader remplace l'icône ou se superpose au libellé, qui reste dans la mise en page. | M |
| CHG-03 | Pendant le chargement, un second appui ne relance rien. Le bouton reste focusable : `aria-disabled="true"` et gestionnaire neutralisé, plutôt que `disabled` qui fait perdre le focus au clavier. | B |
| CHG-04 | L'état est annoncé par une région `aria-live="polite"` présente dans la page dès son chargement (« Enregistrement en cours », puis le résultat). `aria-busy` seul ne suffit pas : son annonce n'est pas fiable. | M |
| CHG-05 | L'appui à 0.97 est immédiat. Le loader apparaît au plus tard à 400 ms. Si la réponse arrive avant, pas de loader (sinon il clignote). Un loader affiché reste visible au moins 300 ms. | m |
| CHG-06 | À la fin : en cas de succès, pulsation sur l'élément (famille H) ou fondu d'icône vers une coche (ETA-03) ; en cas d'erreur, le bouton revient à son état normal, le message s'affiche à côté, la saisie est conservée et on peut relancer. | M |
| CHG-07 | Seules les actions en conflit avec celle en cours sont neutralisées. Le reste de la page reste utilisable. | m |

**Dans les sections**

| ID | Règle | Gr. |
|---|---|---|
| CHG-10 | Une section, une liste, une carte ou une page qui charge affiche un squelette (skeleton), pas un spinner. Le spinner reste réservé à l'intérieur d'un bouton, à un petit module isolé dont la forme est imprévisible, et à « charger plus ». | M |
| CHG-11 | Le squelette reprend la structure et les dimensions du contenu final. Quand le contenu arrive, rien ne se décale (CLS ≤ 0.1, viser 0). | M |
| CHG-12 | Le squelette n'apparaît qu'après 400 ms d'attente. Avant, rien : un squelette qui passe en un éclair gêne plus qu'il n'aide. | m |
| CHG-13 | Son animation est discrète : reflet ou pulsation lente (1.5 à 2 s par cycle), faible contraste. C'est la seule boucle tolérée avec le spinner. Elle se fige sous reduced motion. | m |
| CHG-14 | Le contenu remplace le squelette en fondu enchaîné (ETA-01), bloc par bloc dès qu'il est prêt, sans attendre que toute la page soit là. | m |
| CHG-15 | Un seul type d'indicateur par zone, jamais spinner et squelette ensemble. Le même type de contenu a le même indicateur partout. | m |
| CHG-16 | Le conteneur porte `aria-busy="true"` pendant le chargement, le squelette est `aria-hidden="true"`, et une seule annonce `role="status"` couvre la zone. | M |
| CHG-17 | Quand des données déjà affichées se rafraîchissent, l'ancien contenu reste visible avec un indicateur discret. Pas de retour au squelette. | m |
| CHG-18 | Chaque zone asynchrone a ses quatre états conçus : chargement, vide, erreur (avec « Réessayer »), contenu. Aucun chargement n'est sans fin : passé un délai, la zone passe en erreur. | B |
| CHG-19 | Jamais de spinner pleine page ni de voile bloquant pour un chargement local. | M |

## E. Transitions : courbes et durées

| ID | Règle | Gr. |
|---|---|---|
| TRA-01 | Les entrées utilisent une courbe ease-out : `cubic-bezier(.22,1,.36,1)`. | m |
| TRA-02 | Les déplacements à l'écran utilisent une courbe ease-in-out, `cubic-bezier(.65,0,.35,1)`, en 320 ms. | m |
| TRA-03 | Les sorties utilisent une courbe ease-in, `cubic-bezier(.55,0,1,.45)`. Elles sont environ 20 % plus courtes que les entrées : 200 → 160 ms pour un menu, 220 → 176 ms pour un pop-over. Une sortie plus longue que son entrée est un écart majeur. | m / M |
| TRA-04 | Un menu déroulant s'ouvre en 150 à 250 ms, 200 ms par défaut. | m |
| TRA-05 | Dans une liste, chaque ligne apparaît 30 ms après la précédente. Le décalage total est plafonné à 300 ms : à partir de la 11e ligne, les suivantes arrivent ensemble. | m |
| TRA-06 | Un bouton passe à l'échelle 0.97 quand on appuie dessus, en 120 ms. | m |
| TRA-07 | Aucune transition d'interface ne dépasse 480 ms, hors palier « rare » (famille L). | m |
| TRA-08 | Pas de `transition: all` : les propriétés animées sont nommées. | m |
| TRA-09 | On anime `transform` et `opacity` (et `clip-path` ou `filter` sur de petits éléments). Pas de `width`, `height`, `top`, `left` ni `margin` animés : ils recalculent la mise en page et saccadent. | M |
| TRA-10 | Durées, courbes et échelles viennent des tokens du projet (`motion.*`, `ux.*`), pas de valeurs en dur dans les composants. | m |
| TRA-11 | Les animations tiennent 60 images par seconde sur un appareil moyen (processeur ralenti ×4). | M |

## F. Pop-overs et menus

| ID | Règle | Gr. |
|---|---|---|
| POP-01 | Un pop-over démarre à l'échelle 0.95. | m |
| POP-02 | Il apparaît depuis l'élément qui l'ouvre, jamais depuis le centre : le `transform-origin` est posé sur le déclencheur. | M |
| POP-03 | Il disparaît vers ce même élément, jamais par un fondu vers le centre. | M |
| POP-04 | Échap et un clic à l'extérieur le ferment, et le focus revient au déclencheur. Une modale garde le focus à l'intérieur tant qu'elle est ouverte. | B |
| POP-05 | Une couche qui défile (modale, tiroir, menu long, liste de suggestions) retient son défilement : `overscroll-behavior: contain`, et la page derrière ne défile pas quand on arrive au bout. | m |
| POP-06 | Une infobulle attend 300 à 500 ms au survol, s'ouvre sans délai au focus du clavier et quand une infobulle voisine vient d'être ouverte, se ferme avec Échap sans déplacer le pointeur, reste affichée quand le pointeur passe dessus et ne disparaît pas toute seule (WCAG 1.4.13). | M |
| POP-07 | Un pop-over ou un menu ne sort jamais de la fenêtre : il se replace du côté où il tient (bascule, décalage), et son `transform-origin` suit le côté choisi (POP-02). | M |

## G. Objets en mouvement

| ID | Règle | Gr. |
|---|---|---|
| MVT-01 | Un objet se déplace en courbe, jamais en ligne droite : x et y sont animés sur deux courbes différentes, ou avec un `offset-path` en arc. | m |
| MVT-02 | En milieu de course, il s'étire jusqu'à 12 % sur l'axe du mouvement, puis revient à sa taille normale. | m |
| MVT-03 | Un mouvement s'annonce par un changement d'état, jamais par un recul (anticipation). L'appui à 0.97 tient lieu d'élan (TRA-06). Un élément qu'on saisit pour le glisser se soulève avant de suivre le pointeur : échelle 1.03 et un niveau d'élévation de plus, en 120 ms. Un recul avant le départ retarde la réponse (DOH-01), et sa courbe compte comme un ressort (RES-01). | m |
| MVT-04 | Quand le contenu d'un conteneur qui entre (panneau, modale, carte) a sa propre animation, il suit le conteneur d'un cran de décalage (30 ms, comme TRA-05), sur la même courbe (follow through). Il ne part jamais avant lui, et rien ne dépasse sa position d'arrivée pour y revenir (RES-01). Sans animation propre, le contenu entre avec son conteneur : conforme. | m |
| MVT-05 | Un mouvement relie deux états déclarés (classe, attribut, variante, images clés) et se rejoue à l'envers par les mêmes états (pose to pose). Pas de boucle JavaScript qui écrit des styles image par image (`setInterval`, `requestAnimationFrame`) là où une transition, des images clés ou Web Animations suffisent. Elle reste admise pour suivre un geste (glissement, défilement). | m |

## H. Réussite

| ID | Règle | Gr. |
|---|---|---|
| SUC-01 | Une réussite donne une seule petite pulsation (échelle 1.04, 360 ms), jamais en boucle. | m |
| SUC-02 | La pulsation se fait sur l'élément qui vient de réussir, au lieu d'un simple message « enregistré ». Un texte peut l'accompagner, il ne la remplace pas. | M |
| SUC-03 | Sur un grand bloc, la pulsation reste petite : il ne grandit jamais de plus de 8 px sur son grand côté. Au-delà de 200 px de grand côté, 1.04 dépasse déjà : l'échelle devient `1 + 8 / L`. | m |

## I. Pas de ressort

| ID | Règle | Gr. |
|---|---|---|
| RES-01 | Les transitions ordinaires n'ont pas d'effet de ressort. Sont des ressorts : `type: "spring"`, `bounce`, une `cubic-bezier` dont le 2e ou le 4e paramètre sort de [0, 1] (recul au départ ou dépassement à l'arrivée), une fonction `linear()` qui dépasse 1. | M |
| RES-02 | Seule exception : un effet élastique au bout d'un glissement (rubber band). Formule : `(1 - 1/(d × 0.55 / L + 1)) × L`, où d est le dépassement et L la dimension du conteneur. Le retour est amorti, sans rebond. | m |
| RES-03 | Un glissement ne s'arrête jamais net en bout de course : un arrêt net ressemble à un bug, une résistance paraît naturelle. | m |

## J. Changements d'état

| ID | Règle | Gr. |
|---|---|---|
| ETA-01 | Le nouvel état entre pendant que l'ancien s'en va : un fondu enchaîné qui se chevauche, jamais une sortie suivie d'une entrée. Avec Motion, `AnimatePresence` en mode `sync` ou `popLayout`, pas `wait`. | M |
| ETA-02 | Une révélation ou un changement de couleur prend son temps : 480 ms en ease-out à l'entrée, 384 ms à la sortie. Une couleur ne change jamais d'un coup. | m |
| ETA-03 | Une icône qui change fait un fondu enchaîné avec un peu d'échelle (0.8) et de flou (4 px), en 200 ms. Elle n'est jamais remplacée d'un coup. | m |
| ETA-04 | Quand un élément devient un autre (un bouton qui devient un champ, une carte qui devient un panneau, un onglet actif), il se transforme au lieu d'être remplacé. Avec Motion for React, le même `layoutId` ; sans bibliothèque, l'API View Transitions (`document.startViewTransition` et `view-transition-name`), disponible dans Chrome, Edge, Safari 18 et Firefox 144 ou plus récents. | M |

## K. Entrée par masque

| ID | Règle | Gr. |
|---|---|---|
| ENT-01 | Un élément qui fait son entrée (titre de section, image, carte mise en avant) apparaît par un balayage en 480 ms, ease-out. | m |
| ENT-02 | Le balayage va de gauche à droite, avec `clip-path: inset(0 100% 0 0)` → `inset(0 0 0 0)`. | m |
| ENT-03 | Pour un titre, il va de bas en haut, avec `inset(100% 0 0 0)` → `inset(0 0 0 0)`. | m |
| ENT-04 | Le simple fondu reste pour les petits éléments et les changements d'état. | m |

## L. Un seul point à la fois, et fréquence

| ID | Règle | Gr. |
|---|---|---|
| FOC-01 | Quand un élément est mis en avant (étape en cours, série survolée, champ actif), le reste passe à 40 % d'opacité, en 480 ms. | m |
| FOC-02 | Une seule mise en avant à la fois : si tout attire l'œil, plus rien ne ressort. | M |
| FOC-03 | Le texte estompé reste lisible pour qui le cherche, et le lecteur d'écran le lit toujours (ni `aria-hidden`, ni `display: none`). | M |
| FOC-04 | Un mouvement secondaire (le compteur du panier qui pulse quand l'article arrive, la flèche d'un bouton qui avance de 2 px au survol) accompagne l'action principale sans lui disputer l'attention : un seul par action, sur un élément lié à elle, d'amplitude et de durée au plus égales aux siennes, et jamais avant elle. Il suit le palier de fréquence de son action. | m |
| FRQ-01 | **Palier quotidien** (raccourci clavier, bascule, onglet, saisie, navigation au clavier dans un menu) : aucune animation, ou 120 ms au plus. Pas de ressort ni de changement d'échelle à l'ouverture. L'appui à 0.97 reste. Le fondu d'icône passe à 120 ms. | M |
| FRQ-02 | **Palier courant** (ouvrir un menu, un pop-over, un panneau) : les durées des familles E et F. | m |
| FRQ-03 | **Palier rare** (premier succès, onboarding, moment fort du produit) : seul palier qui garde la pulsation, le balayage ou une animation signature. | M |
| FRQ-04 | Un menu ouvert au clavier ne s'anime pas. | M |

Classe chaque mouvement de I3 dans un palier avant de le juger : plus une action est fréquente, moins elle est animée.

## M. Accessibilité

| ID | Règle | Gr. |
|---|---|---|
| ACC-01 | Sous `prefers-reduced-motion`, toute animation se fige. L'interface reste entièrement compréhensible sans mouvement. Vérifie les animations CSS, celles pilotées en JavaScript, les View Transitions, le défilement animé et les vidéos en lecture automatique. | B |
| ACC-02 | Un loader figé se lit encore comme un chargement : il porte un libellé texte (« Chargement… »). | M |
| ACC-03 | Le focus clavier est toujours visible (`:focus-visible`), jamais d'`outline: none` sans remplacement, et l'élément focusé n'est pas caché sous un bandeau collant (WCAG 2.4.7, 2.4.11). | B |
| ACC-04 | Tout ce qui se fait au pointeur se fait au clavier, et l'ordre de tabulation suit l'ordre visuel. | B |
| ACC-05 | Rien n'est accessible seulement au survol : les effets de survol sont sous `@media (hover: hover)` et ont un équivalent au focus et au toucher. Un `title=` qui porte une information ne suffit pas ; l'équivalent garde la même discrétion que le survol (infobulle au focus et au toucher), il n'affiche pas l'information en clair. | M |
| ACC-06 | Rien ne clignote plus de 3 fois par seconde (WCAG 2.3.1), et tout mouvement automatique de plus de 5 s peut se mettre en pause (2.2.2). | B |
| ACC-07 | Les messages d'état (chargement, succès, erreur) sont annoncés sans déplacer le focus : `role="status"` ou `aria-live` (WCAG 4.1.3). | M |
| ACC-08 | Le zoom n'est pas bloqué : ni `user-scalable=no`, ni `maximum-scale=1`. | B |
| ACC-09 | À 320 px de large (ou à 400 % de zoom sur un écran de 1280 px), tout se lit et s'utilise sans défilement horizontal : le contenu se replie sur une colonne (WCAG 1.4.10). Seule exception : ce qui a besoin de deux dimensions (tableau de données, carte, schéma, barre d'outils), qui défile alors dans son propre conteneur, jamais avec la page. | B |
| ACC-10 | Tout geste de glisser (réordonner une liste, déplacer une carte, régler un curseur, redimensionner) a une alternative au simple clic ou toucher, sans glisser : boutons « Monter » et « Descendre », menu « Déplacer vers », champ de valeur (WCAG 2.5.7). Le clavier relève d'ACC-04, pas de cette règle. | B |
| ACC-11 | La page a une structure que les technologies d'assistance parcourent : un seul `<main>`, des `<nav>` nommées quand il y en a plusieurs, un seul `<h1>`, des titres sans saut de niveau, et un lien « Aller au contenu » en premier élément focusable quand une navigation précède le contenu (WCAG 1.3.1, 2.4.1). | M |

## N. Formulaires, erreurs et notifications

| ID | Règle | Gr. |
|---|---|---|
| FRM-01 | Chaque champ a un label visible. Un placeholder n'est pas un label. | M |
| FRM-02 | La validation se fait à la sortie du champ ou à la soumission, pas à chaque frappe. L'erreur s'affiche à côté du champ et dit comment corriger. La saisie est conservée. | M |
| FRM-03 | Chaque champ a le bon `type`, `autocomplete` et `inputmode`. Sur mobile, le texte des champs fait au moins 16 px (en dessous, iOS zoome à la prise de focus). | m |
| FRM-04 | Une action destructrice se rattrape : annulation possible pendant quelques secondes plutôt qu'une confirmation à chaque fois. La confirmation est réservée à l'irréversible. Passer de l'une à l'autre est une décision de produit (étape 5), et demande souvent du code serveur. | M |
| FRM-05 | Une notification éphémère ne porte jamais seule une information critique, reste lisible au moins 5 s et se met en pause au survol et au focus. | m |
| FRM-06 | Un champ accepte ce que les gens tapent et normalise lui-même (loi de Postel) : espaces en tête et en fin, espaces et tirets dans un numéro (IBAN, téléphone, carte), majuscules ou minuscules dans un code, virgule ou point décimal, séparateur de milliers (`1'308`, `1 308`). Il ne refuse que ce qu'il ne sait pas interpréter, et ne coupe jamais une saisie en silence (`maxlength` sur un champ où l'on colle). Le nettoyage se fait à la sortie du champ et avant l'envoi ; assouplir une validation du serveur est une décision de produit (étape 5). | M |
| FRM-07 | Après un envoi refusé, le focus va au premier champ en erreur, ou à un résumé dont chaque ligne mène à son champ. Chaque erreur est liée à son champ (`aria-invalid`, `aria-describedby`) et écrite en texte, pas seulement en couleur (WCAG 3.3.1, 3.3.3). | M |
| FRM-08 | Le collage n'est jamais bloqué, et un gestionnaire de mots de passe peut remplir : `autocomplete="username"`, `current-password`, `new-password`, `one-time-code`. Pas de `onPaste` qui annule, pas de champ de code découpé qui refuse un collage entier (WCAG 3.3.8). | B |
| FRM-09 | Un formulaire est un vrai `<form>` avec un bouton `type="submit"` : Entrée l'envoie depuis un champ d'une ligne, Cmd ou Ctrl + Entrée depuis une zone de texte. | M |
| FRM-10 | Le bouton d'envoi reste actif tant que rien n'est en cours : il n'est pas grisé parce que le formulaire est incomplet. L'envoi valide et dit ce qui manque (FRM-02, FRM-07). Un bouton grisé ne dit pas pourquoi. | m |
| FRM-11 | Une information déjà saisie dans le parcours n'est pas redemandée : elle est reprise ou proposée (WCAG 3.3.7). Quitter une saisie non enregistrée demande confirmation, ou la saisie est gardée en brouillon. | M |

## O. Profondeur

Ce qui est devant se lit comme étant devant, partout de la même façon.

| ID | Règle | Gr. |
|---|---|---|
| PRO-01 | Les ombres et les `z-index` viennent d'une échelle nommée (3 à 5 niveaux en tokens), pas de valeurs en dur. Plus un élément est haut, plus son ombre est large : page, carte, menu et pop-over, modale, notification. Toutes les ombres tombent dans la même direction. | m |
| PRO-02 | Un élément qui change de niveau (carte cliquable survolée, élément saisi) n'anime pas `box-shadow`, redessiné à chaque image : l'ombre d'arrivée est portée par un pseudo-élément dont on anime l'`opacity`. | m |
| PRO-03 | Une rotation en 3D (carte qui se retourne) a une `perspective` sur son parent et `backface-visibility: hidden` sur ses deux faces. Sans perspective, la rotation s'aplatit ; sans face cachée, le dos se lit à l'envers. La face cachée est `inert`. | m |

PRO-01 range les ombres existantes dans une échelle. Il n'en change ni la couleur ni le dessin, qui relèvent de l'identité visuelle.

## P. Conventions (loi de Jakob)

Les gens passent leur temps sur d'autres interfaces, et attendent de la tienne qu'elle marche pareil.

| ID | Règle | Gr. |
|---|---|---|
| JAK-01 | Les repères sont là où les autres interfaces les mettent : logo en haut à gauche et lié à l'accueil, recherche, compte et panier en haut à droite, navigation principale en haut ou à gauche sur bureau et en barre basse sur mobile, fermeture d'une modale en haut à droite, validation au bout du formulaire. Dans une langue qui se lit de droite à gauche, les côtés s'inversent. | M |
| JAK-02 | Une icône garde son sens habituel : loupe pour chercher, corbeille pour supprimer, crayon pour modifier, roue pour les réglages, maison pour l'accueil. Un bouton en icône seule a un nom accessible (`aria-label` ou texte masqué) et une infobulle. Sans nom accessible, c'est un échec WCAG 4.1.2 : bloquant. Une icône sans sens établi porte un libellé visible. | M / B |
| JAK-03 | Ce qui ressemble à un composant connu se comporte comme lui, et de la même façon partout : un texte souligné ou coloré comme un lien est un lien, Entrée valide un formulaire, Échap ferme, le retour du navigateur ramène à l'écran précédent et ferme une vue ouverte par une URL, un même geste ne fait pas deux choses selon l'écran. | M |

JAK-01 déplace des repères et JAK-02 peut changer une icône : ce sont des décisions de produit (étape 5), et la maquette déclarée prime (étape 0). Ajouter un nom accessible est mécanique.

## Q. Détail et densité

Changer de page pour chaque détail fait perdre le fil, et des informations liées trop éloignées obligent l'œil à de grands allers-retours.

| ID | Règle | Gr. |
|---|---|---|
| DET-01 | Le détail d'un élément de liste, de tableau ou de tableau de bord s'ouvre dans un panneau latéral, par-dessus la vue, sans la quitter. La pleine page est réservée à ce qui a besoin de la place ou du temps : édition longue, parcours en plusieurs étapes, document, comparaison large, page publique à référencer. Sur mobile, le panneau prend tout l'écran. | M |
| DET-02 | Le panneau a un en-tête qui reste visible (titre, précédent, suivant, fermer) et un contenu qui défile seul, sans faire défiler la vue derrière. Précédent et suivant parcourent la liste dans son ordre affiché, filtres compris, et sont inactifs aux deux bouts. Des onglets seulement si le détail couvre plusieurs sujets : un sujet unique n'en a pas. | M |
| DET-03 | Le contexte est gardé : la vue derrière conserve son défilement, ses filtres et sa sélection, et la ligne ouverte y est marquée. Le panneau a son URL : elle se partage, se recharge, et le retour du navigateur ferme le panneau (JAK-03). Un voile, avec le focus gardé à l'intérieur (POP-04), seulement quand la tâche demande toute l'attention. Sans voile, la vue derrière reste utilisable et un clic sur une autre ligne change le contenu du panneau au lieu de le fermer. Une saisie non enregistrée n'est jamais perdue à la fermeture. | M |
| DET-04 | Les informations liées sont proches : une étiquette touche sa valeur, une action touche ce qu'elle modifie, et l'écart dans un groupe est plus petit que l'écart entre deux groupes. Pas d'étiquette et de valeur poussées aux deux bords d'un écran large, ni de carte pleine largeur pour deux chiffres. Resserrer ne réduit ni les cibles (FIT-03, FIT-06) ni la taille du texte. | m |

DET-01, DET-04 et les onglets de DET-02 changent la structure d'un écran : ce sont des décisions de produit (étape 5), et la maquette déclarée prime (étape 0). Dans un panneau existant, l'en-tête visible, le défilement séparé, le bouton fermer et le retour du navigateur sont mécaniques.

## R. Tableaux de données

Un tableau n'est pas la base de données affichée, c'est la réponse à une question. Écris cette question avant de juger ou de coder le tableau (« qui dois-je relancer ? »).

| ID | Règle | Gr. |
|---|---|---|
| TAB-01 | Le tableau montre d'abord les colonnes qui servent à décider, environ 5. Les autres restent accessibles : un bouton « Colonnes », dont le choix est gardé d'une visite à l'autre, et le détail de la ligne (DET-01). Un tableau fait pour comparer ou saisir en masse peut en montrer plus, s'il le justifie. | M |
| TAB-02 | La première colonne, celle qui nomme la ligne, reste visible au défilement horizontal, et l'en-tête au défilement vertical. Leur fond est opaque. Sur mobile, la colonne figée prend moins de la moitié de l'écran. | M |
| TAB-03 | La ligne entière ouvre le détail, au clic et au toucher. Au clavier, un vrai lien dans la première cellule fait la même chose. Les boutons et cases de la ligne gardent leur propre action, Cmd ou Ctrl + clic ouvre un onglet, et sélectionner du texte n'ouvre rien. | M |
| TAB-04 | Les montants et quantités sont alignés à droite, en-tête compris, en chiffres de même largeur (`tabular-nums`) et avec le même nombre de décimales. L'unité est écrite une fois, dans l'en-tête, sauf si la colonne mélange les unités ou les devises. Dates, numéros de référence et téléphones ne sont pas des quantités : ils restent alignés au début. | m |
| TAB-05 | Seules les lignes qui demandent une action portent une couleur. La couleur ne porte jamais l'information seule : le statut est aussi écrit (WCAG 1.4.1). | m |

TAB-01 et TAB-05 sont des décisions de produit (étape 5), et la maquette déclarée prime (étape 0). TAB-02, TAB-03 et TAB-04 sont mécaniques.

## S. Navigation et adresse

L'adresse est l'état de l'interface : ce qu'elle ne dit pas se perd au rechargement, au partage et au bouton précédent.

| ID | Règle | Gr. |
|---|---|---|
| NAV-01 | Ce qui mène à une autre vue est un vrai lien (`<a href>`, `<Link>`) : Cmd ou Ctrl + clic, clic du milieu et « copier l'adresse du lien » marchent. Pas de `<div onClick>` ni de bouton qui appelle `router.push` pour naviguer. Un bouton agit, un lien mène. | M |
| NAV-02 | Ce qui change ce qu'on voit est dans l'adresse : filtres, tri, recherche, onglet, page, période, panneau ouvert (DET-03). L'adresse se partage et se recharge sur la même vue. | M |
| NAV-03 | Précédent et suivant du navigateur rejouent ces états dans l'ordre, et le retour rend la position de défilement et ce qui était saisi. Un filtre qui change remplace l'entrée d'historique (`replace`) ; une vue qui s'ouvre en ajoute une (`push`). | M |
| NAV-04 | On sait toujours où on est : l'entrée courante de la navigation est marquée (`aria-current="page"`, avec un signe visible qui n'est pas la couleur seule), et chaque vue a son `<title>`, différent des autres, qui commence par ce qui la distingue (WCAG 2.4.2). | M |
| NAV-05 | Le défilement reste celui du système : pas de défilement détourné (écouteur `wheel` ou `touchmove` qui annule, défilement lissé en JavaScript, sections aimantées de force). `scroll-behavior: smooth` seulement pour une ancre, jamais sous reduced motion. Une ancre n'arrive pas sous un en-tête collant (`scroll-margin-top`). | M |

NAV-02 et NAV-03 sont mécaniques quand l'état existe déjà côté client et qu'il suffit de le lire et de l'écrire dans l'adresse. Créer des routes ou changer ce qui mérite une adresse est une décision de produit (étape 5).
