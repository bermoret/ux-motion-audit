---
name: ux-motion-audit
description: Audite une interface contre un référentiel chiffré de règles UX et de mouvement, puis implémente les correctifs, les fait relire et ré-audite jusqu'à zéro écart. Couvre cibles tactiles et lois de Fitts, Hick, Miller, Doherty, Postel et Jakob, états de chargement (loader dans le bouton, skeleton pour les sections), courbes et durées de transition, pop-overs, changements d'état, profondeur, actions de ligne, saisie tolérante, conventions, panneau latéral plutôt que nouvelle page, mise en page compacte, tableaux de données, focus, accessibilité et prefers-reduced-motion. À utiliser dès qu'on demande d'auditer, relire, vérifier, contrôler ou passer en revue une interface, un composant, un écran, des animations, des transitions ou des loaders (« check mon UI », « review UX », « est-ce conforme », « audit motion »), avant toute livraison front, et aussi quand on conçoit, code ou corrige une interface et qu'il faut appliquer ces règles, même si le mot « audit » n'est pas prononcé.
---

# Audit UX et mouvement d'interface

Tu audites une interface contre le référentiel ci-dessous, tu implémentes les correctifs, tu les fais relire, puis tu ré-audites. Le travail est fini quand chaque règle a un verdict prouvé et que chaque écart est soit corrigé, soit en attente d'une décision de produit, soit listé avec la raison précise qui empêche de le corriger.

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
| Concevoir ou coder une interface neuve | Lis d'abord le référentiel et `references/recettes.md`, construis en appliquant chaque règle, puis passe les étapes 2 à 8 sur ce que tu viens de construire avant de livrer. |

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

Le script liste chaque déclaration de transition, d'animation, de courbe, de durée, de ressort, de loader, de skeleton, d'action asynchrone et d'élément interactif, avec `fichier:ligne`. Il ouvre sur les **écarts quasi certains** (ressort, `mode="wait"`, `transition: all`, contour de focus supprimé, zoom bloqué, bouton `disabled` pendant un chargement), signale les durées hors barème et les courbes hors référentiel, et surtout les **absences** (aucun `prefers-reduced-motion`, aucun skeleton, aucun `aria-live`). Une absence est un constat à part entière. Le script ne juge pas à ta place : lis le fichier produit en entier, chaque ligne doit finir classée dans I2, I3 ou I4, ou écartée avec une raison. Deux « quasi certains » se confirment toujours à la source : un `disabled` peut être légitime (formulaire invalide, action en conflit avec celle en cours, CHG-07), et un contour retiré peut avoir son remplacement dans une autre règle.

**Sur une interface qui tourne** : `scripts/mesure-dom.js` mesure une page, `scripts/mesure-emulee.mjs` le lance sur toutes les vues sans rien injecter à la main.

```bash
node scripts/mesure-emulee.mjs vues --base http://localhost:3000 --routes / /tarifs /connexion --out <dossier-hors-du-dépôt>
```

Le lanceur pilote un Chrome installé sur la machine (Node 22 ou plus, aucune dépendance). Pour chaque route, à 1280 puis 375 px, il écrit la mesure complète dans un fichier JSON et affiche une ligne de synthèse. `--cookie nom=valeur` (ou `--cookie-fichier`, pour ne rien laisser dans l'historique du shell) ouvre les vues connectées d'une session de dev locale, jamais d'une session de production. `node scripts/mesure-emulee.mjs --help` liste les autres modes, utilisés à l'étape 3.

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

À savoir pour lire sa sortie :

- **Champ masqué derrière son label.** Une case ou un bouton radio visuellement masqué (`sr-only`, 1 px) est mesuré par la zone de son label, avec `mesure: "sondée (label)"`. Un lien ou un bouton placé dans ce label garde son clic et ne compte pas dans la zone. Sans label visible, le champ sort en « SOUS 24 px » : c'est alors un vrai écart.
- **Shadow DOM.** Il traverse les shadow roots ouverts (composants web, Lit, Stencil) et décrit chaque élément avec la chaîne de ses hôtes. Une feuille du document ne s'applique pas dans un shadow root : `reducedMotion.racinesSansRegle` liste les racines où quelque chose bouge sans aucune règle `prefers-reduced-motion`. Les shadow roots fermés et les iframes ne sont pas lus : mesure-les à part, ou dis-le.
- **`mesure` de chaque cible.** « sondée » = la zone réelle. « recouvert », « inerte » ou « hors écran » = le dessin seul, parce qu'un autre élément passe devant (barre collante, rail fixe), que la cible est désactivée, ou qu'elle n'a pas pu venir à l'écran : confirme ces cibles à la main avant de les compter en écart.
- **`cibles.tropProches`.** Seulement les zones mortes confirmées : pour deux cibles à moins de 8 px, le script sonde le milieu de l'interstice, et deux zones agrandies qui se touchent comptent dans `synthese.ciblesJointives`, pas en écart.
- **Zone agrandie plus petite que prévu.** Un `::before` ou `::after` en `position: absolute` part de l'intérieur de la bordure : sur un bouton de 28 px à bordure de 1 px, un débord de 8 px donne 42 px, pas 44. Corrige le débord, pas le seuil.
- **`profondeur`.** Des indices, pas des verdicts. Les anneaux de focus, les bordures en `box-shadow` et les ombres internes ne comptent pas dans `ombres`. Une transition qui nomme `box-shadow` n'est un écart PRO-02 que si l'ombre change vraiment entre les deux états ; les listes par défaut d'un framework (classe `transition` de Tailwind, `.btn` de Bootstrap) ne sont pas signalées.
- **`lignes` et `noms`.** Une ligne compte ses boutons et ses liens visibles, pas ses cases ni ses champs ; l'en-tête d'un tableau est ignoré. Un lien qui ouvre la fiche compte comme une action : confirme à la source avant de compter l'écart. Un nom accessible se lit dans `aria-label`, `aria-labelledby`, le texte (masqué compris), l'`alt` d'une image ou le `<title>` d'un SVG ; un `title=` seul est signalé à part.
- **Défilement.** Pour sonder une cible, le script l'amène à l'écran puis remet chaque défilement où il était. Pour limiter la mesure à une partie de la page, pose `window.__uxAuditScope` (un élément ou un sélecteur) avant de le lancer.

Sans script possible (maquette, capture), fais les inventaires à la main, vue par vue, et mesure sur l'image.

## Étape 3 : vérifier, famille par famille

Parcours le référentiel une famille à la fois sur tout l'inventaire, plutôt qu'un écran à la fois sur toutes les règles : on compare mieux vingt boutons entre eux qu'un bouton à cent règles.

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

Gr. = gravité par défaut (B bloquant, M majeur, m mineur). Deux lettres : la règle dit quel cas prend laquelle.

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
| FIT-08 | Grille dense (cases d'un calendrier, cases à cocher d'un tableau de données, nuancier) : 24 px au moins au pointeur fin, 44 px au toucher (`@media (pointer: coarse)`). Si 44 px ne tient pas à 320 px de large (7 colonnes), l'écart est accepté quand la grille tient à 375 px ; il se note une fois, sur la grille. | m |

FIT-02 et FIT-05 déplacent des actions : ce sont des décisions de produit (étape 5).

### B. Choix (lois de Hick et de Miller)

Chaque choix en plus fait hésiter, et on ne garde en tête que quelques éléments à la fois. Les règles de cette famille se constatent toujours, et leur correctif est une décision de produit (étape 5) : il se propose, il ne s'applique pas d'office. Seule exception : afficher un numéro par blocs (HIC-05), qui est mécanique.

| ID | Règle | Gr. |
|---|---|---|
| HIC-01 | Un menu a 7 entrées au plus. Au-delà, regrouper, ou ranger les choix rares sous « Plus ». | M |
| HIC-02 | Une vue n'a qu'une seule action primaire, avec un seul style de bouton primaire. Compte-les, modales comprises (une modale est une vue). | M |
| HIC-03 | Un formulaire ne demande que ce qui est utile maintenant. Le reste vient après. | M |
| HIC-04 | Une bonne valeur par défaut remplace un choix de plus. Tout sélecteur sans valeur par défaut se justifie. | m |
| HIC-05 | Au-delà de 7 éléments de même niveau (champs d'un formulaire, réglages, liens d'une navigation, cartes d'un tableau de bord), ils sont regroupés en paquets titrés de 7 au plus (loi de Miller). Les lignes d'une liste de données ne sont pas concernées. Un numéro long s'affiche par blocs (IBAN par 4, téléphone, référence). Rien n'est à retenir d'un écran à l'autre : ce qu'il faut recopier ou comparer reste affiché. | M |
| HIC-06 | Dans un tableau ou une liste, une ligne montre 3 actions au plus ; les autres sont sous un menu « … », lui-même soumis à HIC-01. Aucune n'a le style primaire : répété sur chaque ligne, il fait autant d'actions primaires que de lignes (HIC-02). La suppression est dans le menu, en dernier et séparée, ou à l'écart des autres (FIT-05). Les actions s'atteignent au clavier et au toucher, pas seulement au survol de la ligne (ACC-05). | M |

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
| MVT-03 | Un mouvement s'annonce par un changement d'état, jamais par un recul (anticipation). L'appui à 0.97 tient lieu d'élan (TRA-06). Un élément qu'on saisit pour le glisser se soulève avant de suivre le pointeur : échelle 1.03 et un niveau d'élévation de plus, en 120 ms. Un recul avant le départ retarde la réponse (DOH-01), et sa courbe compte comme un ressort (RES-01). | m |
| MVT-04 | Quand le contenu d'un conteneur qui entre (panneau, modale, carte) a sa propre animation, il suit le conteneur d'un cran de décalage (30 ms, comme TRA-05), sur la même courbe (follow through). Il ne part jamais avant lui, et rien ne dépasse sa position d'arrivée pour y revenir (RES-01). Sans animation propre, le contenu entre avec son conteneur : conforme. | m |
| MVT-05 | Un mouvement relie deux états déclarés (classe, attribut, variante, images clés) et se rejoue à l'envers par les mêmes états (pose to pose). Pas de boucle JavaScript qui écrit des styles image par image (`setInterval`, `requestAnimationFrame`) là où une transition, des images clés ou Web Animations suffisent. Elle reste admise pour suivre un geste (glissement, défilement). | m |

### H. Réussite

| ID | Règle | Gr. |
|---|---|---|
| SUC-01 | Une réussite donne une seule petite pulsation (échelle 1.04, 360 ms), jamais en boucle. | m |
| SUC-02 | La pulsation se fait sur l'élément qui vient de réussir, au lieu d'un simple message « enregistré ». Un texte peut l'accompagner, il ne la remplace pas. | M |
| SUC-03 | Sur un grand bloc, la pulsation reste petite : il ne grandit jamais de plus de 8 px sur son grand côté. Au-delà de 200 px de grand côté, 1.04 dépasse déjà : l'échelle devient `1 + 8 / L`. | m |

### I. Pas de ressort

| ID | Règle | Gr. |
|---|---|---|
| RES-01 | Les transitions ordinaires n'ont pas d'effet de ressort. Sont des ressorts : `type: "spring"`, `bounce`, une `cubic-bezier` dont le 2e ou le 4e paramètre sort de [0, 1] (recul au départ ou dépassement à l'arrivée), une fonction `linear()` qui dépasse 1. | M |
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
| FOC-04 | Un mouvement secondaire (le compteur du panier qui pulse quand l'article arrive, la flèche d'un bouton qui avance de 2 px au survol) accompagne l'action principale sans lui disputer l'attention : un seul par action, sur un élément lié à elle, d'amplitude et de durée au plus égales aux siennes, et jamais avant elle. Il suit le palier de fréquence de son action. | m |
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
| ACC-05 | Rien n'est accessible seulement au survol : les effets de survol sont sous `@media (hover: hover)` et ont un équivalent au focus et au toucher. Un `title=` qui porte une information ne suffit pas ; l'équivalent garde la même discrétion que le survol (infobulle au focus et au toucher), il n'affiche pas l'information en clair. | M |
| ACC-06 | Rien ne clignote plus de 3 fois par seconde (WCAG 2.3.1), et tout mouvement automatique de plus de 5 s peut se mettre en pause (2.2.2). | B |
| ACC-07 | Les messages d'état (chargement, succès, erreur) sont annoncés sans déplacer le focus : `role="status"` ou `aria-live` (WCAG 4.1.3). | M |
| ACC-08 | Le zoom n'est pas bloqué : ni `user-scalable=no`, ni `maximum-scale=1`. | B |

### N. Formulaires, erreurs et notifications

| ID | Règle | Gr. |
|---|---|---|
| FRM-01 | Chaque champ a un label visible. Un placeholder n'est pas un label. | M |
| FRM-02 | La validation se fait à la sortie du champ ou à la soumission, pas à chaque frappe. L'erreur s'affiche à côté du champ et dit comment corriger. La saisie est conservée. | M |
| FRM-03 | Chaque champ a le bon `type`, `autocomplete` et `inputmode`. Sur mobile, le texte des champs fait au moins 16 px (en dessous, iOS zoome à la prise de focus). | m |
| FRM-04 | Une action destructrice se rattrape : annulation possible pendant quelques secondes plutôt qu'une confirmation à chaque fois. La confirmation est réservée à l'irréversible. Passer de l'une à l'autre est une décision de produit (étape 5), et demande souvent du code serveur. | M |
| FRM-05 | Une notification éphémère ne porte jamais seule une information critique, reste lisible au moins 5 s et se met en pause au survol et au focus. | m |
| FRM-06 | Un champ accepte ce que les gens tapent et normalise lui-même (loi de Postel) : espaces en tête et en fin, espaces et tirets dans un numéro (IBAN, téléphone, carte), majuscules ou minuscules dans un code, virgule ou point décimal, séparateur de milliers (`1'308`, `1 308`). Il ne refuse que ce qu'il ne sait pas interpréter, et ne coupe jamais une saisie en silence (`maxlength` sur un champ où l'on colle). Le nettoyage se fait à la sortie du champ et avant l'envoi ; assouplir une validation du serveur est une décision de produit (étape 5). | M |

### O. Profondeur

Ce qui est devant se lit comme étant devant, partout de la même façon.

| ID | Règle | Gr. |
|---|---|---|
| PRO-01 | Les ombres et les `z-index` viennent d'une échelle nommée (3 à 5 niveaux en tokens), pas de valeurs en dur. Plus un élément est haut, plus son ombre est large : page, carte, menu et pop-over, modale, notification. Toutes les ombres tombent dans la même direction. | m |
| PRO-02 | Un élément qui change de niveau (carte cliquable survolée, élément saisi) n'anime pas `box-shadow`, redessiné à chaque image : l'ombre d'arrivée est portée par un pseudo-élément dont on anime l'`opacity`. | m |
| PRO-03 | Une rotation en 3D (carte qui se retourne) a une `perspective` sur son parent et `backface-visibility: hidden` sur ses deux faces. Sans perspective, la rotation s'aplatit ; sans face cachée, le dos se lit à l'envers. La face cachée est `inert`. | m |

PRO-01 range les ombres existantes dans une échelle. Il n'en change ni la couleur ni le dessin, qui relèvent de l'identité visuelle.

### P. Conventions (loi de Jakob)

Les gens passent leur temps sur d'autres interfaces, et attendent de la tienne qu'elle marche pareil.

| ID | Règle | Gr. |
|---|---|---|
| JAK-01 | Les repères sont là où les autres interfaces les mettent : logo en haut à gauche et lié à l'accueil, recherche, compte et panier en haut à droite, navigation principale en haut ou à gauche sur bureau et en barre basse sur mobile, fermeture d'une modale en haut à droite, validation au bout du formulaire. Dans une langue qui se lit de droite à gauche, les côtés s'inversent. | M |
| JAK-02 | Une icône garde son sens habituel : loupe pour chercher, corbeille pour supprimer, crayon pour modifier, roue pour les réglages, maison pour l'accueil. Un bouton en icône seule a un nom accessible (`aria-label` ou texte masqué) et une infobulle. Sans nom accessible, c'est un échec WCAG 4.1.2 : bloquant. Une icône sans sens établi porte un libellé visible. | M / B |
| JAK-03 | Ce qui ressemble à un composant connu se comporte comme lui, et de la même façon partout : un texte souligné ou coloré comme un lien est un lien, Entrée valide un formulaire, Échap ferme, le retour du navigateur ramène à l'écran précédent et ferme une vue ouverte par une URL, un même geste ne fait pas deux choses selon l'écran. | M |

JAK-01 déplace des repères et JAK-02 peut changer une icône : ce sont des décisions de produit (étape 5), et la maquette déclarée prime (étape 0). Ajouter un nom accessible est mécanique.

### Q. Détail et densité

Changer de page pour chaque détail fait perdre le fil, et des informations liées trop éloignées obligent l'œil à de grands allers-retours.

| ID | Règle | Gr. |
|---|---|---|
| DET-01 | Le détail d'un élément de liste, de tableau ou de tableau de bord s'ouvre dans un panneau latéral, par-dessus la vue, sans la quitter. La pleine page est réservée à ce qui a besoin de la place ou du temps : édition longue, parcours en plusieurs étapes, document, comparaison large, page publique à référencer. Sur mobile, le panneau prend tout l'écran. | M |
| DET-02 | Le panneau a un en-tête qui reste visible (titre, précédent, suivant, fermer) et un contenu qui défile seul, sans faire défiler la vue derrière. Précédent et suivant parcourent la liste dans son ordre affiché, filtres compris, et sont inactifs aux deux bouts. Des onglets seulement si le détail couvre plusieurs sujets : un sujet unique n'en a pas. | M |
| DET-03 | Le contexte est gardé : la vue derrière conserve son défilement, ses filtres et sa sélection, et la ligne ouverte y est marquée. Le panneau a son URL : elle se partage, se recharge, et le retour du navigateur ferme le panneau (JAK-03). Un voile, avec le focus gardé à l'intérieur (POP-04), seulement quand la tâche demande toute l'attention. Sans voile, la vue derrière reste utilisable et un clic sur une autre ligne change le contenu du panneau au lieu de le fermer. Une saisie non enregistrée n'est jamais perdue à la fermeture. | M |
| DET-04 | Les informations liées sont proches : une étiquette touche sa valeur, une action touche ce qu'elle modifie, et l'écart dans un groupe est plus petit que l'écart entre deux groupes. Pas d'étiquette et de valeur poussées aux deux bords d'un écran large, ni de carte pleine largeur pour deux chiffres. Resserrer ne réduit ni les cibles (FIT-03, FIT-06) ni la taille du texte. | m |

DET-01, DET-04 et les onglets de DET-02 changent la structure d'un écran : ce sont des décisions de produit (étape 5), et la maquette déclarée prime (étape 0). Dans un panneau existant, l'en-tête visible, le défilement séparé, le bouton fermer et le retour du navigateur sont mécaniques.

### R. Tableaux de données

Un tableau n'est pas la base de données affichée, c'est la réponse à une question. Écris cette question avant de juger ou de coder le tableau (« qui dois-je relancer ? »).

| ID | Règle | Gr. |
|---|---|---|
| TAB-01 | Le tableau montre d'abord les colonnes qui servent à décider, environ 5. Les autres restent accessibles : un bouton « Colonnes », dont le choix est gardé d'une visite à l'autre, et le détail de la ligne (DET-01). Un tableau fait pour comparer ou saisir en masse peut en montrer plus, s'il le justifie. | M |
| TAB-02 | La première colonne, celle qui nomme la ligne, reste visible au défilement horizontal, et l'en-tête au défilement vertical. Leur fond est opaque. Sur mobile, la colonne figée prend moins de la moitié de l'écran. | M |
| TAB-03 | La ligne entière ouvre le détail, au clic et au toucher. Au clavier, un vrai lien dans la première cellule fait la même chose. Les boutons et cases de la ligne gardent leur propre action, Cmd ou Ctrl + clic ouvre un onglet, et sélectionner du texte n'ouvre rien. | M |
| TAB-04 | Les montants et quantités sont alignés à droite, en-tête compris, en chiffres de même largeur (`tabular-nums`) et avec le même nombre de décimales. L'unité est écrite une fois, dans l'en-tête, sauf si la colonne mélange les unités ou les devises. Dates, numéros de référence et téléphones ne sont pas des quantités : ils restent alignés au début. | m |
| TAB-05 | Seules les lignes qui demandent une action portent une couleur. La couleur ne porte jamais l'information seule : le statut est aussi écrit (WCAG 1.4.1). | m |

TAB-01 et TAB-05 sont des décisions de produit (étape 5), et la maquette déclarée prime (étape 0). TAB-02, TAB-03 et TAB-04 sont mécaniques.

---

## Fichiers du skill

- `scripts/inventaire.py` : inventaire exhaustif d'un dossier de code (étapes 2 et 7).
- `scripts/mesure-dom.js` : mesures dans une page qui tourne (étapes 2, 3 et 7).
- `scripts/mesure-emulee.mjs` : lance `mesure-dom.js` sur une liste de vues, et émule mouvement réduit, réseau lent, panne et processeur ralenti (étapes 2, 3 et 7).
- `scripts/tableau-regles.py` : consolide les tableaux des règles des rapports de zone (audit par lots).
- `assets/motion-tokens.css` : le barème complet en variables CSS, à installer dans les tokens du projet (étape 5).
- `references/recettes.md` : implémentations de référence par famille de règles. À lire avant d'implémenter ou de construire.
