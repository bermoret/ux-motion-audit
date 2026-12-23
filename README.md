# ux-motion-audit

Un skill pour Claude qui audite une interface contre un référentiel chiffré de règles UX et de mouvement, implémente les correctifs, les fait relire, puis ré-audite jusqu'à zéro écart.

Il part d'une idée simple : une interface rapide et sobre passe avant une interface animée. Le mouvement aide à comprendre, il ne doit jamais être nécessaire pour comprendre.

## Ce qu'il fait

1. **Inventorie** tout ce qui doit être vérifié : vues (bureau et mobile), éléments interactifs, mouvements, actions asynchrones et zones qui chargent.
2. **Vérifie** chaque élément contre chaque règle applicable. Chaque verdict a une preuve (`fichier:ligne`, valeur mesurée ou zone de capture). « Non vérifiable » est un verdict, « probablement conforme » n'en est pas un.
3. **Contre-vérifie** : le nombre d'éléments vérifiés doit être égal au nombre d'éléments inventoriés, et chaque règle a une ligne dans le rapport.
4. **Implémente** les correctifs, des tokens aux composants partagés puis aux vues. Les décisions de produit (rétrograder un bouton, fusionner des onglets, déplacer une action) se proposent en une fois et ne s'appliquent qu'acceptées.
5. **Fait relire** le diff par quelqu'un qui ne l'a pas écrit, avant de livrer.
6. **Ré-audite** ce qui a été modifié, et recommence tant qu'il reste des écarts.

Il sert aussi de référentiel quand on conçoit ou code une interface neuve.

## Le référentiel

126 règles identifiées, en 19 familles :

| Famille | Exemples |
|---|---|
| A. Cibles et placement (Fitts) | cibles de 44 × 44 px au moins, action principale la plus grosse et la plus proche |
| B. Choix (Hick, Miller) | 7 entrées par menu au plus, une seule action primaire par vue, 3 actions visibles par ligne de tableau, paquets de 7 |
| C. Réactivité (Doherty) | retour à l'appui en moins de 100 ms, réponse en moins de 400 ms, INP ≤ 200 ms |
| D. États de chargement | loader dans le bouton, squelette pour les sections, quatre états par zone asynchrone |
| E. Transitions | trois courbes, un barème de durées, sorties 20 % plus courtes que les entrées |
| F. Pop-overs et menus | échelle 0.95, origine sur le déclencheur, Échap rend le focus, défilement retenu, infobulle qui attend, couche qui se replace |
| G. Objets en mouvement | trajectoire courbe, étirement de 12 %, soulèvement à la saisie, contenu qui suit son conteneur |
| H. Réussite | une seule pulsation (1.04, 360 ms) sur l'élément qui réussit |
| I. Pas de ressort | aucun rebond, sauf l'effet élastique en bout de glissement |
| J. Changements d'état | fondu enchaîné qui se chevauche, élément qui se transforme au lieu d'être remplacé |
| K. Entrée par masque | balayage `clip-path` en 480 ms |
| L. Un seul point à la fois, fréquence | le reste à 40 % d'opacité ; un seul mouvement secondaire ; plus une action est fréquente, moins elle est animée |
| M. Accessibilité | `prefers-reduced-motion`, focus visible, clavier, annonces d'état, repli à 320 px, alternative au glisser, structure de page |
| N. Formulaires, erreurs, notifications | labels visibles, validation à la sortie du champ, saisie tolérante (Postel), annulation plutôt que confirmation, focus sur la première erreur, collage jamais bloqué, Entrée envoie |
| O. Profondeur | échelle d'ombres et de `z-index`, pas de `box-shadow` animé, perspective pour la 3D |
| P. Conventions (Jakob) | repères là où on les attend, icônes au sens habituel avec un nom accessible, même composant = même comportement |
| Q. Détail et densité | panneau latéral plutôt que nouvelle page, en-tête toujours visible, contexte gardé, informations liées proches |
| R. Tableaux de données | environ 5 colonnes d'abord, première colonne figée, ligne cliquable, chiffres à droite, couleur réservée à ce qui demande une action |
| S. Navigation et adresse | vrais liens, état de la vue dans l'adresse, précédent et suivant qui le rejouent, page courante marquée, défilement du système |

Le texte exact de chaque règle est dans [`references/referentiel.md`](references/referentiel.md), la méthode dans [`SKILL.md`](SKILL.md).

### Les douze principes d'animation et les lois d'UX

Où retrouver chaque principe classique dans le référentiel. Le parti pris reste le même : sobre et rapide. Trois principes sont donc repris dans une forme bornée, sans recul ni rebond.

| Principe | Règles | Forme retenue |
|---|---|---|
| Squash & stretch | MVT-02 | étirement de 12 % en milieu de course |
| Anticipation | MVT-03, TRA-06 | un changement d'état (appui à 0.97, soulèvement à la saisie), jamais un recul |
| Staging | FOC-01, FOC-02 | une seule mise en avant, le reste à 40 % |
| Pose to pose | MVT-05, DOH-08 | deux états déclarés, rejouables à l'envers |
| Follow through | MVT-04, TRA-05 | le contenu suit son conteneur de 30 ms, sans dépassement |
| Slow in & slow out | TRA-01 à TRA-03 | trois courbes : entrée, déplacement, sortie |
| Arcs | MVT-01 | trajectoire courbe |
| Secondary action | FOC-04 | un seul, plus petit, jamais avant l'action |
| Timing | TRA-04, TRA-07, FRQ-01 à FRQ-04 | barème de durées, paliers de fréquence |
| Exaggeration | SUC-01 à SUC-03, DOH-01 | pulsation de 1.04, une fois |
| Solid drawing | PRO-01 à PRO-03 | échelle de plans, perspective |
| Appeal | aucune règle propre | c'est ce qui reste quand les autres tiennent : TRA-10, CHG-15, JAK-03 |
| Loi de Fitts, zones agrandies | FIT-01 à FIT-08 | |
| Loi de Hick | HIC-01 à HIC-04, HIC-06 | |
| Loi de Miller | HIC-05 | |
| Seuil de Doherty | DOH-01 à DOH-08 | |
| Loi de Postel | FRM-06 | |
| Loi de Jakob | JAK-01 à JAK-03 | |

## Contenu

```
SKILL.md                    méthode d'audit, carte du référentiel, format du rapport
scripts/inventaire.py       inventaire exhaustif d'un dossier de code
scripts/mesure-dom.js       mesures dans une page qui tourne
scripts/mesure-emulee.mjs   mesure-dom.js sur une liste de vues, et émulation : mouvement réduit,
                            réseau lent, panne, processeur ralenti (Node 22+, Chrome installé)
scripts/tableau-regles.py   consolide les tableaux des règles d'un audit mené par lots
assets/motion-tokens.css    le barème en variables CSS
references/referentiel.md   les 126 règles, leur texte exact et leur gravité
references/recettes.md      implémentations de référence par famille de règles
evals/evals.json            les scénarios qui disent ce que le skill doit faire
```

## Installation

**Claude Code** : clone le dépôt dans ton dossier de skills.

```bash
git clone https://github.com/bermoret/ux-motion-audit ~/.claude/skills/ux-motion-audit
```

**Claude (application)** : zippe le dossier et ajoute-le comme skill.

## Utilisation

Demande simplement :

- « Audite l'UX et les animations de cette app. »
- « Vérifie que cet écran respecte nos règles de mouvement, et corrige tout. »
- « Audite sans rien toucher, je veux juste le rapport. »
- « Code ce formulaire en appliquant le référentiel UX et mouvement. »

Les scripts s'utilisent aussi seuls :

```bash
python3 scripts/inventaire.py ./src --out inventaire.md
node scripts/mesure-emulee.mjs vues --base http://localhost:3000 --routes / /tarifs --out /tmp/audit
node scripts/mesure-emulee.mjs reduit --base http://localhost:3000 --routes / /tarifs
node scripts/mesure-emulee.mjs --help
```

`mesure-emulee.mjs` pilote un Chrome installé (ou le Chromium de Playwright), sans fenêtre et sans dépendance : il mesure chaque vue à 1280 et 375 px (et à 320 px sur demande, pour le repli), puis ce qui bouge encore sous mouvement réduit, ce que la vue affiche en 3G lente, quand l'API tombe ou ne répond plus, et la fluidité avec un processeur ralenti ×4. Il n'écrit rien dans le projet audité.

`scripts/mesure-dom.js` se colle aussi dans la console du navigateur. Il renvoie la taille réelle de chaque cible (zones agrandies par pseudo-élément comprises), les zones mortes entre cibles voisines, les transitions et animations calculées, les menus de plus de 7 entrées, les lignes de tableau qui montrent plus de 3 actions, les boutons sans nom accessible, les ombres et `z-index` distincts, ce qui fait défiler la page à l'horizontale, la structure (titres, `<main>`, lien d'évitement, page courante), ce qui se clique sans être un lien ni un bouton, et ce qui bouge encore sous `prefers-reduced-motion`. Il traverse les shadow roots ouverts (composants web, Lit, Stencil) ; les shadow roots fermés et les iframes ne sont pas lus.

## Le barème en bref

| Mouvement | Entrée | Sortie | Courbe |
|---|---|---|---|
| Appui sur un bouton (échelle 0.97) | 120 ms | | ease-out |
| Menu déroulant | 200 ms (150 à 250) | 160 ms | ease-out, puis ease-in |
| Pop-over (échelle 0.95) | 220 ms | 176 ms | ease-out, puis ease-in |
| Changement d'icône | 200 ms | | fondu, échelle 0.8, flou 4 px |
| Déplacement à l'écran | 320 ms | | ease-in-out |
| Pulsation de réussite (1.04) | 360 ms | | une seule fois |
| Révélation, couleur, balayage | 480 ms | 384 ms | ease-out, puis ease-in |

Courbes : entrée `cubic-bezier(.22,1,.36,1)`, déplacement `cubic-bezier(.65,0,.35,1)`, sortie `cubic-bezier(.55,0,1,.45)`.

## Sources

- WCAG 2.2, critères 2.5.8 et 2.5.5 (taille des cibles) : <https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html>
- Interaction to Next Paint, web.dev : <https://web.dev/articles/inp>
- Skeleton screens, Nielsen Norman Group : <https://www.nngroup.com/articles/skeleton-screens/>
- Loading patterns et état de chargement des boutons, Primer : <https://primer.style/ui-patterns/loading/>, <https://primer.style/product/components/button/accessibility>
- `aria-busy`, MDN : <https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Attributes/aria-busy>
- `prefers-reduced-motion`, web.dev : <https://web.dev/prefers-reduced-motion/>
- View Transitions, état 2025, Chrome for Developers : <https://developer.chrome.com/blog/view-transitions-in-2025>
- Lois de Fitts, de Hick, de Miller, de Postel et de Jakob, seuil de Doherty : <https://lawsofux.com/>
- Les douze principes d'animation : Frank Thomas et Ollie Johnston, *The Illusion of Life*, 1981.
- Nom, rôle et valeur des composants, WCAG 4.1.2 : <https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html>
- Couleur et information, WCAG 1.4.1 : <https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html>
- Repli, WCAG 1.4.10 : <https://www.w3.org/WAI/WCAG22/Understanding/reflow.html>
- Contenu au survol ou au focus, WCAG 1.4.13 : <https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html>
- Mouvements de glissement, WCAG 2.5.7 : <https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html>
- Saisie redondante et authentification accessible, WCAG 3.3.7 et 3.3.8 : <https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html>, <https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html>
- Web Interface Guidelines, Vercel (liens, état dans l'adresse, formulaires) : <https://github.com/vercel-labs/web-interface-guidelines>

## Licence

MIT. Voir [`LICENSE`](LICENSE).
