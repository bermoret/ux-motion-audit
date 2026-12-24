---
name: ux-motion-audit
description: Audite une interface contre un référentiel chiffré de 126 règles UX et de mouvement, puis implémente les correctifs, les fait relire et ré-audite jusqu'à zéro écart. Couvre cibles tactiles et lois de Fitts, Hick, Miller, Doherty, Postel et Jakob, états de chargement (loader dans le bouton, skeleton), courbes et durées de transition, pop-overs, changements d'état, profondeur, actions de ligne, formulaires et saisie tolérante, conventions, panneau latéral, tableaux de données, navigation et état dans l'adresse, repli à 320 px, focus, accessibilité et prefers-reduced-motion. À utiliser dès qu'on demande d'auditer, relire, vérifier ou passer en revue une interface, un composant, un écran, des animations, des transitions ou des loaders (« check mon UI », « review UX », « est-ce conforme », « audit motion »), avant toute livraison front, et aussi quand on conçoit, code ou corrige une interface et qu'il faut appliquer ces règles, même si le mot « audit » n'est pas prononcé.
---

# Audit UX et mouvement d'interface

Tu audites une interface contre le référentiel de `references/referentiel.md`, tu implémentes les correctifs, tu les fais relire, puis tu ré-audites. Le travail est fini quand chaque règle a un verdict prouvé et que chaque écart est soit corrigé, soit en attente d'une décision de produit, soit listé avec la raison précise qui empêche de le corriger.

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
| Auditer ou relire une interface existante | Étapes 0 à 8 : audit complet, correctifs, relecture, ré-audit. |
| « Audite sans rien toucher », « juste le rapport » | Étapes 0 à 4, puis le rapport. Pas d'implémentation. |
| Concevoir ou coder une interface neuve | Lis d'abord `references/referentiel.md` et `references/recettes.md`, construis en appliquant chaque règle, puis passe les étapes 2 à 8 sur ce que tu viens de construire avant de livrer. |

Par défaut, tu implémentes. Un audit qui laisse les écarts en place n'a servi qu'à moitié. Seule exception : les décisions de produit (étape 5), qui se proposent avant de s'appliquer.

## Étape 0 : préparer le terrain

Quatre vérifications avant de lire la première ligne. Chacune a coûté une passe entière ou un retour arrière quand elle a manqué.

1. **Le dépôt est à jour.** `git fetch`, puis compare avec la branche par défaut du dépôt distant. En retard : mets à jour d'abord, sinon tu audites une interface qui n'existe plus. Travaille sur une branche dédiée. Si la branche par défaut avance pendant l'audit, intègre-la et audite les vues nouvelles avant de livrer.
2. **Les vues connectées se verront, ou pas.** Regarde où pointe l'environnement local (base, API, authentification). S'il pointe sur des données réelles, ne t'y connecte pas. Cherche dans cet ordre : un jeu de données ou un contournement de dev que le projet prévoit déjà, une base locale jetable, une préversion protégée. Si rien ne marche, dis-le tout de suite et écris « non vu au rendu » en tête du rapport pour ces vues : elles ne seront vérifiées que dans le code.
3. **Rien de l'audit ne reste dans le projet.** Les scripts de mesure s'exécutent depuis le dossier du skill, jamais copiés dans `public/` ou ailleurs dans le dépôt. Tout ce que tu crées pour mesurer (base, compte, donnée de test) est supprimé à la fin si les règles du projet le permettent, sinon listé dans le rapport sous « Laissé sur place ».
4. **La source de design du projet prime.** Si le projet déclare une maquette ou une charte comme référence, une valeur qu'elle fixe (durée, position, taille) n'est pas un écart à corriger : note la différence une fois, au niveau du token ou du composant, sous « Décisions », et laisse le code conforme à la maquette.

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

Au-delà d'une trentaine de vues ou de quinze mille lignes de front, une seule passe ne tient pas : découpe en lots dès maintenant, selon « Gros périmètre » plus bas.

**Interface native** (SwiftUI, UIKit, Compose, React Native) : le référentiel s'applique, les unités changent. `inventaire.py`, `mesure-dom.js` et `mesure-emulee.mjs` ne servent pas : les inventaires se font par recherche dans le code et la mesure au simulateur. `tableau-regles.py` sert toujours.

| Web | Natif |
|---|---|
| 44 × 44 px | 44 × 44 pt (iOS), 48 × 48 dp (Android) |
| texte des champs à 16 px | Dynamic Type, tailles de police du système, rien de figé |
| `prefers-reduced-motion` | `accessibilityReduceMotion`, `isReduceMotionEnabled`, `ANIMATOR_DURATION_SCALE` |
| `aria-live`, `role="status"` | annonces VoiceOver et TalkBack |
| `:focus-visible`, clavier | focus du clavier externe et du contrôle de sélection |
| `:active` à l'échelle 0.97 | style de bouton à l'appui, même échelle, même durée |

Un widget n'anime rien lui-même et ses cibles suivent la grille du système : note-le une fois, ne le compte pas en écart.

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

Le script liste chaque déclaration de transition, d'animation, de courbe, de durée, de ressort, de loader, de skeleton, d'action asynchrone et d'élément interactif, et ce qui touche à la navigation (navigation par programme, état dans l'adresse, page courante, défilement), aux gestes (glisser, coller, défilement retenu, infobulles) et à l'envoi des formulaires, avec `fichier:ligne`. Il ouvre sur les **écarts quasi certains** (ressort, `mode="wait"`, `transition: all`, contour de focus supprimé, zoom bloqué, bouton `disabled` pendant un chargement, collage annulé, défilement détourné, lien sans adresse), signale les durées hors barème et les courbes hors référentiel, et surtout les **absences** (aucun `prefers-reduced-motion`, aucun skeleton, aucun `aria-live`). Une absence est un constat à part entière. Le script ne juge pas à ta place : lis le fichier produit en entier, chaque ligne doit finir classée dans I2, I3 ou I4, ou écartée avec une raison. Deux « quasi certains » se confirment toujours à la source : un `disabled` peut être légitime (formulaire invalide, action en conflit avec celle en cours, CHG-07), et un contour retiré peut avoir son remplacement dans une autre règle.

**Sur une interface qui tourne** : `scripts/mesure-dom.js` mesure une page, `scripts/mesure-emulee.mjs` le lance sur toutes les vues sans rien injecter à la main.

```bash
node scripts/mesure-emulee.mjs vues --base http://localhost:3000 --routes / /tarifs /connexion --out <dossier-hors-du-dépôt>
```

Le lanceur pilote un Chrome installé sur la machine, ou le Chromium de Playwright s'il est là (Node 22 ou plus, aucune dépendance). Pour chaque route, à 1280 puis 375 px (ajoute 320 avec `--largeurs 1280,375,320` pour juger le repli, ACC-09), il écrit la mesure complète dans un fichier JSON et affiche une ligne de synthèse. `--cookie nom=valeur` (ou `--cookie-fichier`, pour ne rien laisser dans l'historique du shell) ouvre les vues connectées d'une session de dev locale, jamais d'une session de production. `node scripts/mesure-emulee.mjs --help` liste les autres modes, utilisés à l'étape 3.

Dans un navigateur que tu pilotes toi-même (états ouverts, modale, menu déplié), évalue le fichier tel quel : son expression renvoie l'objet de mesure. Pour le charger dans la page, sers-le depuis le dossier du skill avec `node scripts/mesure-emulee.mjs servir`, puis `eval(await (await fetch('http://127.0.0.1:4178/mesure-dom.js')).text())`. Pose `window.__uxAuditCompact = true` avant, pour une sortie sans la liste de toutes les cibles.

Ce que `mesure-dom.js` renvoie :

| Clé | Contenu |
|---|---|
| `page`, `fenetre` | l'adresse et la taille de la fenêtre mesurée |
| `synthese` | les comptes : cibles, sous 44, sous 24, zones mortes, mouvements hors barème, menus de plus de 7, racines sans reduced motion |
| `cibles` | `sous24`, `sous44`, `tropProches`, et `toutes` hors mode compact |
| `mouvements` | chaque transition ou animation distincte : propriété, durée, courbe, verdicts, occurrences, exemples |
| `reducedMotion` | `actifMaintenant`, `racinesSansRegle`, `mouvementsEncoreActifs` |
| `focus`, `survol` | contours supprimés, règles `:hover` hors `@media (hover: hover)` |
| `menus`, `chargement`, `formulaires`, `zoom` | menus trop longs, indicateurs présents, champs sous 16 px, sans label ou contraints (`maxlength`, `pattern`, `type="number"`), zoom bloqué |
| `lignes` | les tableaux et listes dont une ligne montre plus de 3 actions (HIC-06) |
| `noms` | les boutons et liens sans nom accessible (JAK-02) |
| `profondeur` | les ombres portées et `z-index` distincts, les transitions qui nomment `box-shadow`, les rotations 3D sans perspective (famille O) |
| `debordement` | ce qui fait défiler la page à l'horizontale, et les conteneurs qui défilent chez eux (ACC-09) |
| `structure` | le titre du document, `<main>`, les `h1`, les sauts de niveau de titre, les navigations sans nom, le lien d'évitement, `aria-current` (ACC-11, NAV-04) |
| `navigation` | ce qui se clique sans être un lien ni un bouton, et les liens sans adresse (NAV-01) |
| `couches`, `gestes` | les couches ouvertes qui ne retiennent pas leur défilement (POP-05), ce qui se glisse (ACC-10) |

À savoir pour lire sa sortie :

- **Champ masqué derrière son label.** Une case ou un bouton radio visuellement masqué (`sr-only`, 1 px) est mesuré par la zone de son label, avec `mesure: "sondée (label)"`. Un lien ou un bouton placé dans ce label garde son clic et ne compte pas dans la zone. Sans label visible, le champ sort en « SOUS 24 px » : c'est alors un vrai écart.
- **Cible masquée jusqu'au focus.** Un lien d'évitement ou un bouton `sr-only` fait 1 px tant qu'il n'a pas le focus : le pointeur ne l'atteint pas, il sort en « masquée (clavier seulement) » et ne compte ni sous 24 ni sous 44 px. Vérifie-le au clavier : il doit devenir visible au focus (ACC-03).
- **Shadow DOM.** Il traverse les shadow roots ouverts (composants web, Lit, Stencil) et décrit chaque élément avec la chaîne de ses hôtes. Une feuille du document ne s'applique pas dans un shadow root : `reducedMotion.racinesSansRegle` liste les racines où quelque chose bouge sans aucune règle `prefers-reduced-motion`. Les shadow roots fermés et les iframes ne sont pas lus : mesure-les à part, ou dis-le.
- **`mesure` de chaque cible.** « sondée » = la zone réelle. « recouvert », « inerte » ou « hors écran » = le dessin seul, parce qu'un autre élément passe devant (barre collante, rail fixe), que la cible est désactivée, ou qu'elle n'a pas pu venir à l'écran : confirme ces cibles à la main avant de les compter en écart.
- **`cibles.tropProches`.** Seulement les zones mortes confirmées : pour deux cibles à moins de 8 px, le script sonde le milieu de l'interstice, et deux zones agrandies qui se touchent comptent dans `synthese.ciblesJointives`, pas en écart.
- **Zone agrandie plus petite que prévu.** Un `::before` ou `::after` en `position: absolute` part de l'intérieur de la bordure : sur un bouton de 28 px à bordure de 1 px, un débord de 8 px donne 42 px, pas 44. Corrige le débord, pas le seuil.
- **`profondeur`.** Des indices, pas des verdicts. Les anneaux de focus, les bordures en `box-shadow` et les ombres internes ne comptent pas dans `ombres`. Une transition qui nomme `box-shadow` n'est un écart PRO-02 que si l'ombre change vraiment entre les deux états ; les listes par défaut d'un framework (classe `transition` de Tailwind, `.btn` de Bootstrap) ne sont pas signalées.
- **`lignes` et `noms`.** Une ligne compte ses boutons et ses liens visibles, pas ses cases ni ses champs ; l'en-tête d'un tableau est ignoré. Un lien qui ouvre la fiche compte comme une action : confirme à la source avant de compter l'écart. Un nom accessible se lit dans `aria-label`, `aria-labelledby`, le texte (masqué compris), l'`alt` d'une image ou le `<title>` d'un SVG ; un `title=` seul est signalé à part.
- **`debordement`.** Le lanceur garde les barres de défilement classiques, comme Windows ou un Mac avec une souris : un débord de la largeur de la barre (15 px) s'y voit, là où un navigateur de test les masque. Une application qui défile dans son `<main>` est jugée sur ce conteneur. Un tableau, un graphique ou du code qui défile chez lui est permis ; « autre : à justifier » se lit à la source (un tableau de colonnes à glisser est permis, une rangée de cartes ne l'est pas).
- **`structure` et `navigation`.** Des indices. Un saut de titre « h∅ → h2 » dit que le premier titre du document n'est pas le `h1` (souvent un titre de navigation placé avant le contenu). `fauxLiens` liste ce qui porte un curseur de main sans rôle : c'est un écart NAV-01 si le clic navigue, ACC-04 s'il agit sans équivalent au clavier, sans objet si c'est la zone d'un composant déjà accessible. Ce que la mesure ne voit pas se vérifie à la main : Cmd + clic sur chaque lien d'une liste, précédent après un filtre, rechargement sur une vue filtrée, collage dans chaque champ.
- **Défilement.** Pour sonder une cible, le script l'amène à l'écran puis remet chaque défilement où il était. Pour limiter la mesure à une partie de la page, pose `window.__uxAuditScope` (un élément ou un sélecteur) avant de le lancer.

Sans script possible (maquette, capture), fais les inventaires à la main, vue par vue, et mesure sur l'image.

## Étape 3 : vérifier, famille par famille

Ouvre `references/referentiel.md` et parcours-le une famille à la fois sur tout l'inventaire, plutôt qu'un écran à la fois sur toutes les règles : on compare mieux vingt boutons entre eux qu'un bouton à cent règles.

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
- largeur 320 px (repli, ACC-09), et processeur ralenti ×4 pour la fluidité ;
- pour chaque vue filtrable : filtre, recharge, puis précédent (NAV-02, NAV-03) ; Cmd ou Ctrl + clic sur une ligne et sur un lien de navigation (NAV-01, TAB-03) ;
- pour chaque formulaire : envoi vide (où va le focus, FRM-07), collage dans chaque champ (FRM-08), Entrée depuis un champ (FRM-09).

L'outil de navigateur d'un agent n'émule en général ni le mouvement réduit, ni un réseau lent, ni un processeur ralenti. `scripts/mesure-emulee.mjs` le fait, avec les mêmes `--base`, `--routes`, `--cookie` et `--out` :

| Mode | Ce qu'il mesure |
|---|---|
| `reduit` | sous mouvement réduit : `mouvementsEncoreActifs` et les animations en cours (CSS, Web Animations, View Transitions). Les deux listes doivent être vides (ACC-01). |
| `lent` | réseau 3G lente : ce que chaque vue affiche à 100 ms, 400 ms, 2 s et 10 s (squelettes, `aria-busy`, statuts, spinners, « Réessayer »). |
| `panne --bloquer '*/api/*'` | les requêtes qui correspondent échouent : la vue doit montrer une erreur et « Réessayer », pas un vide ni un faux « aucun résultat » (CHG-18). |
| `muette --bloquer '*/api/*'` | les mêmes requêtes ne répondent jamais : état à 2, 10, 20 et 30 s. Aucun chargement n'est sans fin (CHG-18). |
| `fluidite` | processeur ralenti ×4 : images par seconde pendant un défilement, et tâches longues (TRA-11). |

Ce que ces modes ne couvrent pas reste « non vérifiable » avec sa procédure : INP de terrain, lecteur d'écran, vrai téléphone. Une mesure de temps prise sur une machine saturée ne vaut rien : le mode `fluidite` affiche la charge de la machine, et au-delà de deux fois le nombre de cœurs, reporte la mesure et dis-le.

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
3. **Chaque ❌ est relu à la source** pour écarter les faux positifs (zone cliquable agrandie par un pseudo-élément, ligne entière cliquable par son label, animation déjà neutralisée par une règle globale, composant jamais monté). Un faux positif écarté se compte à part, avec sa raison.
4. **Cherche ce qui manque**, pas seulement ce qui est faux : état d'erreur absent, état vide absent, skeleton absent, annonce pour lecteur d'écran absente, version mobile absente.
5. **Cohérence** : le même composant a le même verdict partout. S'il diffère, l'un des deux verdicts est faux ou le composant est dupliqué, ce qui est aussi un constat.

## Étape 5 : implémenter les correctifs

Corrige tous les écarts, des bloquants aux mineurs, sauf les décisions de produit. Chaque constat reçoit un statut : **corrigé** (avec `fichier:ligne`), **à décider** (décision de produit en attente) ou **non corrigé** (avec la raison précise). Aucun constat ne reste sans statut.

### Les décisions de produit se proposent, elles ne s'appliquent pas

Certains correctifs changent ce que l'interface dit ou hiérarchise. Une règle ne suffit pas à les trancher : la personne qui porte le produit sait pourquoi « Clôturer la paie » est en bouton plein ou pourquoi deux onglets restent séparés. Appliqués d'office, ces correctifs partent en production puis se défont un par un.

Sont des décisions de produit :

- rétrograder un bouton primaire, ou choisir lequel reste primaire (HIC-02) ;
- regrouper, fusionner ou masquer des entrées de menu, des onglets ou des filtres (HIC-01) ;
- retirer, replier ou déplacer un champ de formulaire (HIC-03), imposer une valeur par défaut (HIC-04) ;
- regrouper des champs, des réglages ou des liens sous des titres (HIC-05) ;
- ranger des actions de ligne sous « … », ou rétrograder un bouton répété sur chaque ligne (HIC-06) ;
- déplacer une action dans la page (FIT-02, FIT-05), déplacer un repère ou changer une icône (JAK-01, JAK-02) ;
- remplacer une page de détail par un panneau, ou l'inverse (DET-01), répartir un détail en onglets (DET-02), resserrer une mise en page (DET-04) ;
- choisir les colonnes affichées d'abord (TAB-01) ou changer ce qui porte une couleur dans un tableau (TAB-05) ;
- assouplir une validation tenue par le serveur (FRM-06) ;
- remplacer une confirmation par une annulation, ou l'inverse (FRM-04) ;
- arrêter, limiter ou mettre en pause une animation voulue par le produit (boucle signature, décor animé) ;
- tout texte qui affirme quelque chose sur le fonctionnement, au-delà d'un état de chargement, de vide ou d'erreur ;
- tout écart qu'une maquette de référence impose.

Ce que tu fais :

1. Continue les correctifs mécaniques pendant ce temps : ils ne dépendent pas de ces décisions.
2. Pour chaque décision, prépare l'option que tu recommandes, l'alternative, et ce que chacune change à l'écran.
3. Pose-les **en une seule fois**, regroupées par thème (hiérarchie des boutons, menus et filtres, suppressions, formulaires), avec l'outil de question de la session. La liste détaillée est dans le message qui précède la question. Jamais une décision à la fois.
4. Applique seulement ce qui est accepté. Le reste garde le statut « à décider » dans le rapport, avec la recommandation.

Personne pour répondre (tâche planifiée, sous-agent, session sans interaction) : n'applique rien, liste tout sous « Décisions ». Si la personne a dit de trancher sans elle, tranche, applique l'option la moins destructrice et liste chaque choix avec la ligne qui permet de revenir en arrière.

### Ordre des correctifs

Travaille du plus partagé au plus local, pour qu'un correctif profite à toutes ses occurrences :

1. **Tokens.** Installe le barème de `assets/motion-tokens.css` dans le système de tokens du projet (variables CSS, thème Tailwind, objet de thème), ou aligne les tokens existants. Remplace ensuite les valeurs en dur par les tokens.
2. **Règles globales.** Reduced motion, focus visible, survol réservé aux pointeurs qui survolent.
3. **Composants partagés.** Bouton (appui, loader intégré, anti double soumission), skeleton, pop-over et menu (origine, entrée, sortie), changement d'icône, notification. Corrige le composant, pas chaque usage.
4. **Vues.** Taille de l'action principale, cibles, états, et les décisions de produit une fois acceptées.
5. **Zones asynchrones.** Les quatre états de chaque zone de I4, l'interface optimiste là où le résultat est prévisible.

Ce qui manque se crée : pas de composant skeleton, tu en crées un qui reprend la forme du contenu ; pas d'état d'erreur, tu l'écris avec un texte neutre dans la langue de l'interface et un bouton « Réessayer ».

`references/recettes.md` donne une implémentation de référence pour chaque famille de règles. Lis-le avant de coder les correctifs.

Garde-fous :

- **Applique partout.** Un correctif vaut pour toutes les vues qui ont le même motif, bureau et mobile. Après chaque correctif, cherche les autres occurrences.
- **Reste dans le périmètre UX et mouvement.** Ne touche ni à la logique métier, ni aux textes au-delà des états que tu crées, ni à l'identité visuelle (couleurs, typographie).
- **Respecte la pile du projet.** N'ajoute pas de bibliothèque d'animation si le projet n'en a pas : CSS, View Transitions et Web Animations suffisent. S'il utilise Motion, corrige avec Motion. Suis ses conventions, son linter et ses règles de commit ; sans règle explicite, laisse les changements non commités.
- **Un correctif ne montre rien de plus et ne promet rien de neuf.** Rendre accessible une information lisible au survol seulement (ACC-05), c'est l'ouvrir au focus et au toucher avec le même niveau de discrétion, pas l'afficher en clair dans la page : une remarque, une note ou un montant rangé derrière un survol peut être personnel. Un texte que tu ajoutes décrit ce que le système fait vraiment, vérifié dans le code : « vous pouvez quitter la page » est faux si quitter laisse une action à moitié faite. Dans le doute, c'est une décision de produit.
- **Retirer `disabled` retire aussi la protection du navigateur.** Un bouton passé en `aria-disabled` (CHG-03) soumet de nouveau son formulaire et déclenche ses gestionnaires. Neutralise chaque chemin (clic, Entrée, soumission native), et prouve-le par un test : deux appuis rapides, une seule requête.
- **Une interface nouvelle a ses replis.** View Transitions, `inert`, `:has()`, `@starting-style`, `color-mix()` : vérifie la version minimale des navigateurs que le projet vise, et garde un repli qui laisse l'interface utilisable sans l'effet.
- **Maquette sans code.** Si l'outil permet d'éditer la maquette, corrige-la sur tous les plans de travail. Sinon, livre la liste des corrections cotées et une spécification de mouvement complète (déclencheur, propriétés, durée, courbe pour chaque élément de I3).

## Étape 6 : faire relire le diff

Un audit de cette taille touche des dizaines de boutons, de formulaires et de modales, et les correctifs cassent des choses : une suppression devenue possible en un seul appui, un formulaire qui se soumet à la place d'une puce, une saisie remise à une fausse valeur. L'auteur des correctifs ne les voit pas. Avant de livrer, le diff complet est relu par quelqu'un qui ne l'a pas écrit : un sous-agent de revue, ou la commande de revue de la session.

Donne au relecteur le diff et cette liste, pas tes conclusions :

- une action qui se déclenche plus facilement qu'avant (confirmation perdue, garde retirée, gestionnaire posé sur le mauvais élément) ;
- un formulaire qui se soumet autrement (soumission native réactivée, champ vidé après une erreur, valeur initiale perdue) ;
- un double envoi encore possible, ou au contraire une action bloquée pour toujours après une erreur ;
- un focus piégé, perdu ou rendu au mauvais élément à la fermeture ;
- une donnée affichée qui ne l'était pas, un texte qui promet quelque chose ;
- une API ou une règle CSS sans repli sur les navigateurs visés ;
- un état d'erreur ou un délai qui masque une réussite arrivée tard.

Corrige tout ce qu'il trouve avant de livrer, puis reprends à l'étape 7 sur ce que tu as retouché. Le rapport dit combien de défauts la relecture a trouvés et corrigés.

## Étape 7 : ré-auditer

Un correctif non revérifié n'est qu'une intention.

1. Lance le build, le linter et les tests du projet s'ils existent. Lis le code de sortie, pas seulement le résumé.
2. Relance `inventaire.py`, `mesure-dom.js` et les modes de `mesure-emulee.mjs`, et compare avec la première passe : durées hors barème, courbes hors référentiel et absences doivent avoir disparu.
3. Refais l'étape 3 sur tout ce que tu as modifié et sur tout ce qui en dépend, puis l'étape 4.
4. Si de nouveaux écarts apparaissent (un correctif en crée parfois), reprends à l'étape 5.

Arrête quand il ne reste aucun écart ouvert, ou seulement des écarts « à décider » ou « non corrigés » dont la raison est écrite.

Livrer (commit, fusion, mise en production) suit les règles du projet, pas ce skill. Le skill exige une chose : ce qui n'a pas été vu au rendu est dit en tête du rapport et du message final, pas en bas de liste.

## Gros périmètre : découper en lots

Au-delà d'une trentaine de vues, répartis le travail, dans cet ordre :

1. **Le coordinateur fait seul les étapes 0 à 2 et la couche partagée** : inventaires complets, tokens, règles globales, composants partagés (bouton, squelette, modale, notification). Cette couche est validée (build, tests) et enregistrée avant le premier lot, pour que tous partent de la même base.
2. **Un lot par zone de l'interface** (un dossier de routes, une app, un module). Chaque fichier appartient à un seul lot. Aucun lot ne modifie la couche partagée : s'il lui manque quelque chose, il le demande au coordinateur.
3. **Le brief de chaque lot** donne : le chemin du skill, à lire en entier ; la zone et ses fichiers ; les composants partagés à utiliser ; la règle des décisions de produit (les lister, ne pas les appliquer) ; les garde-fous de l'étape 5 ; le fichier de rapport de zone à rendre.
4. **Chaque lot rend un rapport de zone** de même structure que le rapport final, tableau des règles compris, dans `<dossier du rapport>/<zone>.md`.
5. **Le coordinateur relit le diff de chaque lot** (étape 6) avant de l'intégrer, puis consolide :

```bash
python3 scripts/tableau-regles.py <dossier du rapport>/*.md
```

Le script additionne les tableaux des règles de chaque zone et signale toute règle du référentiel absente d'un rapport. Le tableau final vient de ces comptes, jamais d'une estimation.

6. **La mesure finale** (étape 7) se fait une fois tous les lots intégrés, par le coordinateur.

## Étape 8 : le rapport

Le rapport s'écrit dans `docs/audit-ux-motion/AAAA-MM-JJ.md`, sauf si le projet range ses audits ailleurs ; les rapports de zone d'un audit par lots vont dans `docs/audit-ux-motion/AAAA-MM-JJ/`. Ce qui reste ouvert est reporté dans le backlog que le projet déclare.

Utilise cette structure. Le verdict d'abord, le détail ensuite.

```markdown
# Audit UX et mouvement : <nom de l'interface>

Périmètre : <vues, bureau/mobile> · Forme : <code / rendu / maquette> · Date : <date>

## Verdict
Non vu au rendu : <vues vérifiées dans le code seulement, et pourquoi> (ou « rien »)
Avant : <n> bloquants, <n> majeurs, <n> mineurs, <n> non vérifiables.
Après correctifs : <n> corrigés, <n> à décider, <n> non corrigés, <n> faux positifs écartés.
Couverture : <n>/<n> vues, <n>/<n> éléments interactifs, <n>/<n> mouvements, <n>/<n> zones asynchrones.
Relecture du diff : <n> défauts trouvés, <n> corrigés.

## Constats
### B-01 · <titre court> · <ID de règle> · bloquant
- Où : <vue, composant, fichier:ligne>
- Constaté : <valeur mesurée> · Attendu : <valeur du référentiel>
- Preuve : <extrait ou mesure>
- Correctif : <ce qui a été fait, fichier:ligne> · Statut : corrigé / à décider / non corrigé (<raison>)
(puis M-01…, m-01…, par gravité décroissante)

## Décisions
| Décision | Règle | Recommandé | Alternative | Statut |
(acceptée et appliquée / refusée / à décider / imposée par la maquette)

## Non vérifiable
<élément, règle, raison, manière de vérifier>

## Laissé sur place
<base, compte ou donnée de test créés pour l'audit et pas supprimés, avec la commande pour le faire> (ou « rien »)

## Tableau des règles
| Règle | Occurrences vérifiées | Écarts avant | Écarts après | Verdict |
(une ligne par identifiant du référentiel, sans exception)

## Inventaires
<I1 à I4, numérotés>
```

En mode audit seul, retire « Après correctifs » et « Relecture du diff », et remplace « Correctif » par le correctif proposé, avec le code.

---

## Référentiel

Les 126 règles, leur texte exact et leur gravité sont dans `references/referentiel.md`. Lis ce fichier en entier avant l'étape 3 et avant de construire : le tableau ci-dessous sert à s'orienter, pas à juger. Un verdict cite l'identifiant et la valeur attendue tels que le fichier les écrit.

| Famille | Identifiants | Ce qu'elle tient |
|---|---|---|
| A. Cibles et placement (loi de Fitts) | FIT-01 à 08 | 44 × 44 px au toucher, 24 px plancher, action principale la plus grosse et la plus proche |
| B. Choix (lois de Hick et de Miller) | HIC-01 à 06 | 7 entrées par menu, une action primaire par vue, 3 actions par ligne, paquets de 7 |
| C. Réactivité (seuil de Doherty) | DOH-01 à 08 | retour à l'appui en 100 ms, réponse en 400 ms, texte à 2 s, progression à 10 s, INP ≤ 200 ms |
| D. États de chargement | CHG-01 à 19 | loader dans le bouton, squelette pour les sections, quatre états par zone asynchrone |
| E. Transitions : courbes et durées | TRA-01 à 11 | trois courbes, barème de durées, sorties 20 % plus courtes, `transform` et `opacity` seulement |
| F. Pop-overs et menus | POP-01 à 07 | échelle 0.95, origine sur le déclencheur, Échap rend le focus, défilement retenu, infobulle, replacement |
| G. Objets en mouvement | MVT-01 à 05 | trajectoire courbe, étirement de 12 %, soulèvement à la saisie, contenu qui suit |
| H. Réussite | SUC-01 à 03 | une pulsation (1.04, 360 ms) sur l'élément qui réussit |
| I. Pas de ressort | RES-01 à 03 | aucun rebond, sauf l'effet élastique en bout de glissement |
| J. Changements d'état | ETA-01 à 04 | fondu enchaîné qui se chevauche, élément qui se transforme |
| K. Entrée par masque | ENT-01 à 04 | balayage `clip-path` en 480 ms |
| L. Un seul point à la fois, et fréquence | FOC-01 à 04, FRQ-01 à 04 | le reste à 40 %, un seul mouvement secondaire, paliers quotidien, courant, rare |
| M. Accessibilité | ACC-01 à 11 | reduced motion, focus visible, clavier, annonces, zoom, repli à 320 px, glisser sans glisser, structure |
| N. Formulaires, erreurs et notifications | FRM-01 à 11 | labels, validation à la sortie du champ, saisie tolérante, focus sur l'erreur, collage, Entrée, envoi jamais grisé |
| O. Profondeur | PRO-01 à 03 | échelle d'ombres et de `z-index`, pas de `box-shadow` animé, perspective |
| P. Conventions (loi de Jakob) | JAK-01 à 03 | repères là où on les attend, icônes au sens habituel et nommées, même composant = même comportement |
| Q. Détail et densité | DET-01 à 04 | panneau latéral plutôt que nouvelle page, contexte gardé, informations liées proches |
| R. Tableaux de données | TAB-01 à 05 | 5 colonnes d'abord, première colonne figée, ligne cliquable, chiffres à droite |
| S. Navigation et adresse | NAV-01 à 05 | vrais liens, état dans l'adresse, précédent et suivant, page courante et titre, défilement du système |

Gr. = gravité par défaut (B bloquant, M majeur, m mineur). Les familles B, P, Q, une partie de R et de S touchent la structure d'un écran : leur correctif est une décision de produit (étape 5), le fichier dit lesquelles.

---


## Fichiers du skill

- `scripts/inventaire.py` : inventaire exhaustif d'un dossier de code (étapes 2 et 7).
- `scripts/mesure-dom.js` : mesures dans une page qui tourne (étapes 2, 3 et 7).
- `scripts/mesure-emulee.mjs` : lance `mesure-dom.js` sur une liste de vues, et émule mouvement réduit, réseau lent, panne et processeur ralenti (étapes 2, 3 et 7).
- `scripts/tableau-regles.py` : consolide les tableaux des règles des rapports de zone (audit par lots).
- `assets/motion-tokens.css` : le barème complet en variables CSS, à installer dans les tokens du projet (étape 5).
- `references/referentiel.md` : les 126 règles, leur texte exact et leur gravité. À lire en entier avant de juger ou de construire.
- `references/recettes.md` : implémentations de référence par famille de règles. À lire avant d'implémenter ou de construire.
- `evals/evals.json` : les scénarios qui disent ce que le skill doit faire, à rejouer après chaque changement.
