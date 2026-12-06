---
name: ux-motion-audit
description: Audite une interface contre un référentiel chiffré de règles UX et de mouvement, puis implémente tous les correctifs et ré-audite jusqu'à zéro écart. Couvre cibles tactiles et lois de Fitts, Hick et Doherty, états de chargement (loader dans le bouton, skeleton pour les sections), courbes et durées de transition, pop-overs, changements d'état, focus, accessibilité et prefers-reduced-motion. À utiliser dès qu'on demande d'auditer, relire, vérifier, contrôler ou passer en revue une interface, un composant, un écran, des animations, des transitions ou des loaders (« check mon UI », « review UX », « est-ce conforme », « audit motion »), avant toute livraison front, et aussi quand on conçoit, code ou corrige une interface et qu'il faut appliquer ces règles, même si le mot « audit » n'est pas prononcé.
---

# Audit UX et mouvement d'interface

Tu audites une interface contre le référentiel ci-dessous, tu implémentes tous les correctifs, puis tu ré-audites. Le travail est fini quand chaque règle a un verdict prouvé et que chaque écart est soit corrigé, soit listé avec la raison précise qui empêche de le corriger.

Principe du référentiel : une interface rapide et sobre passe avant une interface animée. Le mouvement aide à comprendre. Il ne doit jamais être nécessaire pour comprendre.

## Pourquoi cette méthode

Un audit qui lit le code de haut en bas trouve ce qui saute aux yeux et rate le reste : l'état de chargement qu'on ne voit qu'avec un réseau lent, l'animation de sortie, la version mobile, le bouton de la modale, la règle qui manque partout. Ce qui n'a pas été listé n'a pas été vérifié. D'où l'ordre imposé : inventorier, juger, compter, corriger, recompter.

Trois engagements tiennent tout le reste :

1. **Pas d'échantillonnage.** Tous les écrans, tous les éléments, tous les états. Si le périmètre est trop grand pour une passe, découpe-le et dis-le. Ne réduis jamais le périmètre en silence.
2. **Pas de verdict sans preuve.** Une preuve est un `fichier:ligne`, une valeur mesurée ou une zone de capture. « Ça a l'air bon » n'est pas une preuve.
3. **« Non vérifiable » est un verdict honnête, « probablement conforme » n'en est pas un.** Quand tu ne peux pas vérifier, dis pourquoi et comment le vérifier.

## Les trois cas d'usage

| Demande | Ce que tu fais |
|---|---|
| Auditer ou relire une interface existante | Étapes 1 à 7 : audit complet, implémentation de tous les correctifs, ré-audit. |
| « Audite sans rien toucher », « juste le rapport » | Étapes 1 à 4, puis le rapport. Pas d'implémentation. |
| Concevoir ou coder une interface neuve | Lis d'abord le référentiel et `references/recettes.md`, construis en appliquant chaque règle, puis passe les étapes 2 à 7 sur ce que tu viens de construire avant de livrer. |

Par défaut, tu implémentes. Un audit qui laisse les écarts en place n'a servi qu'à moitié.

## Étape 1 : cadrer

Établis ce que tu audites et sous quelle forme, parce que la forme décide de ce qui est vérifiable.

| Forme | Vérifiable | Non vérifiable sans autre source |
|---|---|---|
| Code source | Valeurs déclarées (durées, courbes, tailles), structure, états prévus, attributs ARIA | Rendu réel, tailles calculées, fluidité |
| Interface qui tourne (URL, app locale) | Tout : tailles calculées, durées réelles, états, clavier, reduced motion | Les états que tu n'arrives pas à déclencher |
| Maquette ou capture | Tailles, placement, hiérarchie, nombre de choix, états dessinés | Tout ce qui est temporel (durées, courbes, retours à l'appui) |

Quand tu as le code et que l'interface peut tourner, utilise les deux : le code dit ce qui est prévu, le rendu dit ce qui se passe.

Dresse ensuite la liste des vues : chaque route, écran, plan de travail, modale, panneau et menu, en version bureau et en version mobile. Une modale est une vue à part entière. Cherche aussi les tokens de mouvement du projet (`motion.*`, `ux.*`, variables CSS, thème Tailwind) : s'ils existent, ils sont la cible des correctifs.

Si le périmètre demandé est ambigu (« l'app » alors qu'il y a trois apps dans le dépôt), pose la question une fois. Sinon, prends tout.

## Étape 2 : inventorier avant de juger

Construis quatre inventaires numérotés. Ils servent de dénominateur : à la fin, le nombre d'éléments vérifiés doit être égal au nombre d'éléments inventoriés.

- **I1. Vues** : chaque vue × bureau/mobile.
- **I2. Éléments interactifs**, par vue : boutons, liens, champs, bascules, onglets, menus et leurs entrées, pop-overs, éléments glissables. Pour chacun : rôle (primaire, secondaire, destructeur), taille de la zone cliquable.
- **I3. Mouvements** : chaque transition et chaque animation. Pour chacun : déclencheur, propriétés animées, durée, courbe, sens (entrée, sortie, déplacement, état), palier de fréquence (quotidien, courant, rare).
- **I4. Actions asynchrones et zones qui chargent** : chaque soumission, mutation, requête, navigation lente. Pour chacune : déclencheur, où s'affiche le chargement, et les quatre états (chargement, vide, erreur, contenu).

Deux scripts rendent ces inventaires exhaustifs. Utilise-les dès que leur entrée existe.

**Sur du code** :

```bash
python3 scripts/inventaire.py <dossier-du-projet> --out inventaire.md
```

Le script liste chaque déclaration de transition, d'animation, de courbe, de durée, de ressort, de loader, de skeleton, d'action asynchrone et d'élément interactif, avec `fichier:ligne`. Il ouvre sur les **écarts quasi certains** (ressort, `mode="wait"`, `transition: all`, contour de focus supprimé, zoom bloqué, bouton `disabled` pendant un chargement), signale les durées hors barème et les courbes hors référentiel, et surtout les **absences** (aucun `prefers-reduced-motion`, aucun skeleton, aucun `aria-live`). Une absence est un constat à part entière. Le script ne juge pas à ta place : lis le fichier produit en entier, chaque ligne doit finir classée dans I2, I3 ou I4, ou écartée avec une raison.

**Sur une interface qui tourne** : exécute `scripts/mesure-dom.js` dans la page (console, ou outil d'automatisation de navigateur). Il renvoie en JSON la taille réelle de chaque cible (zone cliquable mesurée, pseudo-éléments compris), les cibles sous 44 px et sous 24 px, les zones mortes entre cibles voisines, toutes les transitions et animations calculées, les menus de plus de 7 entrées, les règles de focus supprimées et l'état de `prefers-reduced-motion`. Relance-le pour chaque vue, à 375 px et à 1280 px de large, et dans chaque état ouvert (menu déplié, modale ouverte).

À savoir pour lire sa sortie :

- **Shadow DOM.** Il traverse les shadow roots ouverts (composants web, Lit, Stencil) et décrit chaque élément avec la chaîne de ses hôtes. Une feuille du document ne s'applique pas dans un shadow root : `reducedMotion.racinesSansRegle` liste les racines où quelque chose bouge sans aucune règle `prefers-reduced-motion`. Les shadow roots fermés et les iframes ne sont pas lus : mesure-les à part, ou dis-le.
- **`mesure` de chaque cible.** « sondée » = la zone réelle. « recouvert », « inerte » ou « hors écran » = le dessin seul, parce qu'un autre élément passe devant (barre collante, rail fixe), que la cible est désactivée, ou qu'elle n'a pas pu venir à l'écran : confirme ces cibles à la main avant de les compter en écart.
- **`cibles.tropProches`.** Seulement les zones mortes confirmées : pour deux cibles à moins de 8 px, le script sonde le milieu de l'interstice, et deux zones agrandies qui se touchent comptent dans `synthese.ciblesJointives`, pas en écart.
- **Zone agrandie plus petite que prévu.** Un `::before` ou `::after` en `position: absolute` part de l'intérieur de la bordure : sur un bouton de 28 px à bordure de 1 px, un débord de 8 px donne 42 px, pas 44. Corrige le débord, pas le seuil.
- **Défilement.** Pour sonder une cible, le script l'amène à l'écran puis remet chaque défilement où il était. Pour limiter la mesure à une partie de la page, pose `window.__uxAuditScope` (un élément ou un sélecteur) avant de le lancer.

Sans script possible (maquette, capture), fais les inventaires à la main, vue par vue, et mesure sur l'image.

## Étape 3 : vérifier, famille par famille

Parcours le référentiel une famille à la fois sur tout l'inventaire, plutôt qu'un écran à la fois sur toutes les règles : on compare mieux vingt boutons entre eux qu'un bouton à quatre-vingts règles.

Chaque couple (élément, règle applicable) reçoit un verdict :

- ✅ **conforme**, avec la valeur constatée ;
- ❌ **écart**, avec valeur constatée, valeur attendue et preuve ;
- ⚠️ **non vérifiable**, avec la raison et la manière de vérifier ;
- — **sans objet**.

**Mesure, n'estime pas.** Une taille se lit dans le style calculé ou se mesure sur l'image. Une durée se lit dans le code ou le style calculé. Tolérances : une durée est conforme à ±10 ms de la valeur de référence, ou dans la fourchette quand le référentiel en donne une ; une courbe est conforme si ses quatre paramètres correspondent à ±0.02.

**Sur une interface qui tourne, déclenche ce qui ne se voit pas tout seul :**

- réseau ralenti (3G lente) ou réponse retardée, puis observe chaque action de I4 à 100 ms, 400 ms, 2 s et 10 s ;
- réponse en erreur et réponse vide pour chaque zone de I4 ;
- `prefers-reduced-motion: reduce` émulé, puis relance `mesure-dom.js` : la liste `mouvementsEncoreActifs` doit être vide ;
- parcours complet au clavier (Tab, Maj+Tab, Entrée, Espace, Échap, flèches dans les menus) ;
- double appui rapide sur chaque bouton d'action ;
- largeur 320 px, et processeur ralenti ×4 pour la fluidité.

**Tokens du projet.** Si le projet a ses propres tokens de mouvement avec d'autres valeurs que le référentiel, signale chaque différence une seule fois, au niveau du token, puis audite les composants par rapport aux tokens. Une valeur en dur dans un composant alors qu'un token existe est un écart (TRA-10).

**Gravité** de chaque écart :

- **Bloquant (B)** : empêche d'utiliser ou de comprendre, ou échec WCAG AA. Exemples : cible sous 24 px sans espacement, action sans aucun retour, double soumission possible, écran figé, focus invisible, aucun traitement de reduced motion.
- **Majeur (M)** : une règle du référentiel est violée et ça se perçoit. Exemples : pas de loader dans le bouton, spinner à la place d'un skeleton, effet de ressort, pop-over qui sort du centre, deux actions primaires.
- **Mineur (m)** : écart de valeur ou de rangement. Exemples : durée hors barème, courbe par mot-clé, valeur en dur.

La colonne « Gr. » du référentiel donne la gravité par défaut. Monte-la d'un cran quand l'écart touche le parcours principal.

## Étape 4 : contre-vérifier

Avant d'écrire le rapport, repasse dans cet ordre :

1. **Compte.** Éléments vérifiés = éléments inventoriés, pour I1 à I4. Tout écart de compte se résout avant d'aller plus loin.
2. **Tableau des règles.** Chaque identifiant du référentiel a une ligne avec un verdict global. Une règle absente du tableau est une règle oubliée.
3. **Chaque ❌ est relu à la source** pour écarter les faux positifs (zone cliquable agrandie par un pseudo-élément, animation déjà neutralisée par une règle globale, composant jamais monté).
4. **Cherche ce qui manque**, pas seulement ce qui est faux : état d'erreur absent, état vide absent, skeleton absent, annonce pour lecteur d'écran absente, version mobile absente.
5. **Cohérence** : le même composant a le même verdict partout. S'il diffère, l'un des deux verdicts est faux ou le composant est dupliqué, ce qui est aussi un constat.

## Étape 5 : implémenter tous les correctifs

Corrige tous les écarts, des bloquants aux mineurs. Chaque constat reçoit un statut : **corrigé** (avec `fichier:ligne`) ou **non corrigé** (avec la raison précise). Aucun constat ne reste sans statut.

Travaille du plus partagé au plus local, pour qu'un correctif profite à toutes ses occurrences :

1. **Tokens.** Installe le barème de `assets/motion-tokens.css` dans le système de tokens du projet (variables CSS, thème Tailwind, objet de thème), ou aligne les tokens existants. Remplace ensuite les valeurs en dur par les tokens.
2. **Règles globales.** Reduced motion, focus visible, survol réservé aux pointeurs qui survolent.
3. **Composants partagés.** Bouton (appui, loader intégré, anti double soumission), skeleton, pop-over et menu (origine, entrée, sortie), changement d'icône, notification. Corrige le composant, pas chaque usage.
4. **Vues.** Placement et taille de l'action principale, hiérarchie des boutons, nombre de choix, action destructrice éloignée.
5. **Zones asynchrones.** Les quatre états de chaque zone de I4, l'interface optimiste là où le résultat est prévisible.

Ce qui manque se crée : pas de composant skeleton, tu en crées un qui reprend la forme du contenu ; pas d'état d'erreur, tu l'écris avec un texte neutre dans la langue de l'interface et un bouton « Réessayer ».

`references/recettes.md` donne une implémentation de référence pour chaque famille de règles. Lis-le avant de coder les correctifs.

Garde-fous :

- **Applique partout.** Un correctif vaut pour toutes les vues qui ont le même motif, bureau et mobile. Après chaque correctif, cherche les autres occurrences.
- **Reste dans le périmètre UX et mouvement.** Ne touche ni à la logique métier, ni aux textes au-delà des états que tu crées, ni à l'identité visuelle (couleurs, typographie).
- **Respecte la pile du projet.** N'ajoute pas de bibliothèque d'animation si le projet n'en a pas : CSS, View Transitions et Web Animations suffisent. S'il utilise Motion, corrige avec Motion. Suis ses conventions, son linter et ses règles de commit ; sans règle explicite, laisse les changements non commités.
- **Choix de produit.** Quelques correctifs changent le contenu : regrouper un menu de plus de 7 entrées (HIC-01), retirer un champ de formulaire (HIC-03), choisir laquelle de deux actions primaires reste primaire (HIC-02). Implémente l'option la moins destructrice (regrouper sous « Plus », déplacer les champs facultatifs dans une étape ultérieure, rétrograder l'action la moins liée à l'objectif de la vue) et liste ces choix dans le rapport sous « À valider ».
- **Maquette sans code.** Si l'outil permet d'éditer la maquette, corrige-la sur tous les plans de travail. Sinon, livre la liste des corrections cotées et une spécification de mouvement complète (déclencheur, propriétés, durée, courbe pour chaque élément de I3).

## Étape 6 : ré-auditer

Un correctif non revérifié n'est qu'une intention.

1. Lance le build, le linter et les tests du projet s'ils existent.
2. Relance `inventaire.py` et `mesure-dom.js`, et compare avec la première passe : durées hors barème, courbes hors référentiel et absences doivent avoir disparu.
3. Refais l'étape 3 sur tout ce que tu as modifié et sur tout ce qui en dépend, puis l'étape 4.
4. Si de nouveaux écarts apparaissent (un correctif en crée parfois), reprends à l'étape 5.

Arrête quand il ne reste aucun écart ouvert, ou seulement des écarts « non corrigés » dont la raison est écrite.

## Étape 7 : le rapport

Utilise cette structure. Le verdict d'abord, le détail ensuite.

```markdown
# Audit UX et mouvement : <nom de l'interface>

Périmètre : <vues, bureau/mobile> · Forme : <code / rendu / maquette> · Date : <date>

## Verdict
Avant : <n> bloquants, <n> majeurs, <n> mineurs, <n> non vérifiables.
Après correctifs : <n> corrigés, <n> non corrigés, <n> à valider.
Couverture : <n>/<n> vues, <n>/<n> éléments interactifs, <n>/<n> mouvements, <n>/<n> zones asynchrones.

## Constats
### B-01 · <titre court> · <ID de règle> · bloquant
- Où : <vue, composant, fichier:ligne>
- Constaté : <valeur mesurée> · Attendu : <valeur du référentiel>
- Preuve : <extrait ou mesure>
- Correctif : <ce qui a été fait, fichier:ligne> · Statut : corrigé / non corrigé (<raison>)
(puis M-01…, m-01…, par gravité décroissante)

## À valider
<choix de produit pris pendant l'implémentation, avec l'alternative>

## Non vérifiable
<élément, règle, raison, manière de vérifier>

## Tableau des règles
| Règle | Occurrences vérifiées | Écarts avant | Écarts après | Verdict |
(une ligne par identifiant du référentiel, sans exception)

## Inventaires
<I1 à I4, numérotés>
```

En mode audit seul, retire « Après correctifs » et remplace « Correctif » par le correctif proposé, avec le code.

---

## Référentiel

Gr. = gravité par défaut (B bloquant, M majeur, m mineur).

### A. Cibles et placement (loi de Fitts)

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

### B. Choix (loi de Hick)

Chaque choix en plus fait hésiter.

| ID | Règle | Gr. |
|---|---|---|
| HIC-01 | Un menu a 7 entrées au plus. Au-delà, regrouper, ou ranger les choix rares sous « Plus ». | M |
| HIC-02 | Une vue n'a qu'une seule action primaire, avec un seul style de bouton primaire. Compte-les, modales comprises (une modale est une vue). | M |
| HIC-03 | Un formulaire ne demande que ce qui est utile maintenant. Le reste vient après. | M |
| HIC-04 | Une bonne valeur par défaut remplace un choix de plus. Tout sélecteur sans valeur par défaut se justifie. | m |

### C. Réactivité (seuil de Doherty)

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

### D. États de chargement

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

### E. Transitions : courbes et durées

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

### F. Pop-overs et menus

| ID | Règle | Gr. |
|---|---|---|
| POP-01 | Un pop-over démarre à l'échelle 0.95. | m |
| POP-02 | Il apparaît depuis l'élément qui l'ouvre, jamais depuis le centre : le `transform-origin` est posé sur le déclencheur. | M |
| POP-03 | Il disparaît vers ce même élément, jamais par un fondu vers le centre. | M |
| POP-04 | Échap et un clic à l'extérieur le ferment, et le focus revient au déclencheur. Une modale garde le focus à l'intérieur tant qu'elle est ouverte. | B |

### G. Objets en mouvement

| ID | Règle | Gr. |
|---|---|---|
| MVT-01 | Un objet se déplace en courbe, jamais en ligne droite : x et y sont animés sur deux courbes différentes, ou avec un `offset-path` en arc. | m |
| MVT-02 | En milieu de course, il s'étire jusqu'à 12 % sur l'axe du mouvement, puis revient à sa taille normale. | m |

### H. Réussite

| ID | Règle | Gr. |
|---|---|---|
| SUC-01 | Une réussite donne une seule petite pulsation (échelle 1.04, 360 ms), jamais en boucle. | m |
| SUC-02 | La pulsation se fait sur l'élément qui vient de réussir, au lieu d'un simple message « enregistré ». Un texte peut l'accompagner, il ne la remplace pas. | M |
| SUC-03 | Sur un grand bloc, la pulsation reste petite : il ne grandit jamais de plus de 8 px sur son grand côté. Au-delà de 200 px de grand côté, 1.04 dépasse déjà : l'échelle devient `1 + 8 / L`. | m |

### I. Pas de ressort

| ID | Règle | Gr. |
|---|---|---|
| RES-01 | Les transitions ordinaires n'ont pas d'effet de ressort. Sont des ressorts : `type: "spring"`, `bounce`, une `cubic-bezier` dont le 2e ou le 4e paramètre sort de [0, 1], une fonction `linear()` qui dépasse 1. | M |
| RES-02 | Seule exception : un effet élastique au bout d'un glissement (rubber band). Formule : `(1 - 1/(d × 0.55 / L + 1)) × L`, où d est le dépassement et L la dimension du conteneur. Le retour est amorti, sans rebond. | m |
| RES-03 | Un glissement ne s'arrête jamais net en bout de course : un arrêt net ressemble à un bug, une résistance paraît naturelle. | m |

### J. Changements d'état

| ID | Règle | Gr. |
|---|---|---|
| ETA-01 | Le nouvel état entre pendant que l'ancien s'en va : un fondu enchaîné qui se chevauche, jamais une sortie suivie d'une entrée. Avec Motion, `AnimatePresence` en mode `sync` ou `popLayout`, pas `wait`. | M |
| ETA-02 | Une révélation ou un changement de couleur prend son temps : 480 ms en ease-out à l'entrée, 384 ms à la sortie. Une couleur ne change jamais d'un coup. | m |
| ETA-03 | Une icône qui change fait un fondu enchaîné avec un peu d'échelle (0.8) et de flou (4 px), en 200 ms. Elle n'est jamais remplacée d'un coup. | m |
| ETA-04 | Quand un élément devient un autre (un bouton qui devient un champ, une carte qui devient un panneau, un onglet actif), il se transforme au lieu d'être remplacé. Avec Motion for React, le même `layoutId` ; sans bibliothèque, l'API View Transitions (`document.startViewTransition` et `view-transition-name`), disponible dans Chrome, Edge, Safari 18 et Firefox 144 ou plus récents. | M |

### K. Entrée par masque

| ID | Règle | Gr. |
|---|---|---|
| ENT-01 | Un élément qui fait son entrée (titre de section, image, carte mise en avant) apparaît par un balayage en 480 ms, ease-out. | m |
| ENT-02 | Le balayage va de gauche à droite, avec `clip-path: inset(0 100% 0 0)` → `inset(0 0 0 0)`. | m |
| ENT-03 | Pour un titre, il va de bas en haut, avec `inset(100% 0 0 0)` → `inset(0 0 0 0)`. | m |
| ENT-04 | Le simple fondu reste pour les petits éléments et les changements d'état. | m |

### L. Un seul point à la fois, et fréquence

| ID | Règle | Gr. |
|---|---|---|
| FOC-01 | Quand un élément est mis en avant (étape en cours, série survolée, champ actif), le reste passe à 40 % d'opacité, en 480 ms. | m |
| FOC-02 | Une seule mise en avant à la fois : si tout attire l'œil, plus rien ne ressort. | M |
| FOC-03 | Le texte estompé reste lisible pour qui le cherche, et le lecteur d'écran le lit toujours (ni `aria-hidden`, ni `display: none`). | M |
| FRQ-01 | **Palier quotidien** (raccourci clavier, bascule, onglet, saisie, navigation au clavier dans un menu) : aucune animation, ou 120 ms au plus. Pas de ressort ni de changement d'échelle à l'ouverture. L'appui à 0.97 reste. Le fondu d'icône passe à 120 ms. | M |
| FRQ-02 | **Palier courant** (ouvrir un menu, un pop-over, un panneau) : les durées des familles E et F. | m |
| FRQ-03 | **Palier rare** (premier succès, onboarding, moment fort du produit) : seul palier qui garde la pulsation, le balayage ou une animation signature. | M |
| FRQ-04 | Un menu ouvert au clavier ne s'anime pas. | M |

Classe chaque mouvement de I3 dans un palier avant de le juger : plus une action est fréquente, moins elle est animée.

### M. Accessibilité

| ID | Règle | Gr. |
|---|---|---|
| ACC-01 | Sous `prefers-reduced-motion`, toute animation se fige. L'interface reste entièrement compréhensible sans mouvement. Vérifie les animations CSS, celles pilotées en JavaScript, les View Transitions, le défilement animé et les vidéos en lecture automatique. | B |
| ACC-02 | Un loader figé se lit encore comme un chargement : il porte un libellé texte (« Chargement… »). | M |
| ACC-03 | Le focus clavier est toujours visible (`:focus-visible`), jamais d'`outline: none` sans remplacement, et l'élément focusé n'est pas caché sous un bandeau collant (WCAG 2.4.7, 2.4.11). | B |
| ACC-04 | Tout ce qui se fait au pointeur se fait au clavier, et l'ordre de tabulation suit l'ordre visuel. | B |
| ACC-05 | Rien n'est accessible seulement au survol : les effets de survol sont sous `@media (hover: hover)` et ont un équivalent au focus et au toucher. | M |
| ACC-06 | Rien ne clignote plus de 3 fois par seconde (WCAG 2.3.1), et tout mouvement automatique de plus de 5 s peut se mettre en pause (2.2.2). | B |
| ACC-07 | Les messages d'état (chargement, succès, erreur) sont annoncés sans déplacer le focus : `role="status"` ou `aria-live` (WCAG 4.1.3). | M |
| ACC-08 | Le zoom n'est pas bloqué : ni `user-scalable=no`, ni `maximum-scale=1`. | B |

### N. Formulaires, erreurs et notifications

| ID | Règle | Gr. |
|---|---|---|
| FRM-01 | Chaque champ a un label visible. Un placeholder n'est pas un label. | M |
| FRM-02 | La validation se fait à la sortie du champ ou à la soumission, pas à chaque frappe. L'erreur s'affiche à côté du champ et dit comment corriger. La saisie est conservée. | M |
| FRM-03 | Chaque champ a le bon `type`, `autocomplete` et `inputmode`. Sur mobile, le texte des champs fait au moins 16 px (en dessous, iOS zoome à la prise de focus). | m |
| FRM-04 | Une action destructrice se rattrape : annulation possible pendant quelques secondes plutôt qu'une confirmation à chaque fois. La confirmation est réservée à l'irréversible. | M |
| FRM-05 | Une notification éphémère ne porte jamais seule une information critique, reste lisible au moins 5 s et se met en pause au survol et au focus. | m |

---

## Fichiers du skill

- `scripts/inventaire.py` : inventaire exhaustif d'un dossier de code (étapes 2 et 6).
- `scripts/mesure-dom.js` : mesures dans une page qui tourne (étapes 2, 3 et 6).
- `assets/motion-tokens.css` : le barème complet en variables CSS, à installer dans les tokens du projet (étape 5).
- `references/recettes.md` : implémentations de référence par famille de règles. À lire avant d'implémenter ou de construire.
