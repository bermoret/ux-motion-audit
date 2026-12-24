#!/usr/bin/env python3
"""Inventaire exhaustif UX et mouvement d'un dossier de code.

Liste, avec fichier:ligne, tout ce qu'un audit doit classer : transitions,
animations, courbes, durées, ressorts, loaders, skeletons, actions asynchrones,
éléments interactifs, motifs à risque. Signale aussi les absences.

Le script ne juge pas : il garantit que rien n'échappe à l'inventaire.
Chaque ligne de sa sortie doit finir classée ou écartée par l'auditeur.

Usage :
    python3 inventaire.py <dossier> [--out inventaire.md] [--json]
                          [--categories transitions,chargement] [--max-par-categorie N]
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from collections import Counter, defaultdict

EXTENSIONS = {
    ".css", ".scss", ".sass", ".less", ".styl", ".pcss",
    ".html", ".htm", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs",
    ".vue", ".svelte", ".astro", ".mdx", ".php", ".erb", ".twig", ".liquid", ".hbs",
}
IGNORED_DIRS = {
    "node_modules", ".git", "dist", "build", ".next", ".nuxt", ".output", "out",
    "coverage", ".turbo", ".vercel", "vendor", ".cache", ".svelte-kit",
    "storybook-static", "__pycache__", ".venv", "venv", "target", ".idea", ".vscode",
}
MAX_LINE = 2000  # au-delà : fichier minifié ou généré

# Barème du référentiel (ms)
REFERENCE_DURATIONS = {30, 120, 160, 176, 200, 220, 320, 360, 384, 480}
MENU_RANGE = (150, 250)
SKELETON_RANGE = (1500, 2000)
MAX_DURATION = 480
REFERENCE_CURVES = {
    (0.22, 1.0, 0.36, 1.0): "entrée (ease-out)",
    (0.65, 0.0, 0.35, 1.0): "déplacement (ease-in-out)",
    (0.55, 0.0, 1.0, 0.45): "sortie (ease-in)",
}

# (identifiant, titre, règles concernées, motifs)
CATEGORIES: list[tuple[str, str, str, list[str]]] = [
    ("alertes", "Écarts quasi certains (à confirmer à la source)", "RES-01, ETA-01, TRA-08, TRA-09, ACC-03, ACC-08, POP-02, CHG-03, FRM-08, NAV-01, NAV-05", [
        r"type\s*:\s*[\"']spring[\"']",
        r"\bmode\s*=\s*[\"'{]\s*[\"']?wait\b",
        r"transition\s*:\s*all\b|transition-property\s*:\s*all\b|(?<![\w-])transition-all\b",
        r"transition(?:-property)?\s*:[^;{}]*\b(?:width|height|top|left|right|bottom|margin|padding)\b",
        r"outline\s*:\s*(?:none|0)\b|(?<![\w-])outline-none\b",
        r"user-scalable\s*=\s*(?:no|0)|maximum-scale\s*=\s*1(?:\.0)?\b",
        r"transform-origin\s*:\s*(?:center|50%\s+50%)|(?<![\w-])origin-center\b",
        r"(?<![\w-])animate-(?:bounce|ping)\b",
        r"<\s*button\b[^>]*\bdisabled\s*=\s*\{[^}]*(?:[Ll]oading|[Pp]ending|[Ss]ubmitting)",
        r"<\s*Button\b[^>]*\bdisabled\s*=\s*\{[^}]*(?:[Ll]oading|[Pp]ending|[Ss]ubmitting)",
        # Collage refusé (FRM-08), défilement détourné (NAV-05), lien sans adresse (NAV-01).
        r"\bonPaste\s*=\s*\{[^}]*preventDefault|addEventListener\(\s*[\"']paste[\"'][^)]*preventDefault",
        r"addEventListener\(\s*[\"'](?:wheel|touchmove)[\"'][^)]*passive\s*:\s*false",
        r"<\s*a\b[^>]*\bhref\s*=\s*[\"'](?:#|javascript:[^\"']*)[\"']",
    ]),
    ("transitions", "Transitions déclarées", "TRA, POP, ETA, FRQ", [
        r"\btransition(?:-duration|-timing-function|-property|-delay|-behavior)?\s*:",
        r"(?<![\w-])transition(?:-(?:all|colors|opacity|shadow|transform|none|\[[^\]]+\]))?(?=[\s\"'`])",
        r"(?<![\w-])(?:duration|delay)-(?:\d+|\[[^\]]+\]|\([^)]+\))",
        r"(?<![\w-])ease-(?:in-out|in|out|linear|\[[^\]]+\]|[a-z]+)(?=[\s\"'`;,)])",
        r"\btransition\s*[=:]\s*\{",
    ]),
    ("animations", "Animations et images clés", "TRA, ENT, SUC, CHG-13", [
        r"\banimation(?:-[a-z-]+)?\s*:",
        r"@keyframes\s+[\w-]+",
        r"(?<![\w-])animate-(?:[\w-]+|\[[^\]]+\])",
        r"\.animate\s*\(",
        r"\b(?:gsap|anime|TweenMax|TweenLite)\s*[.(]",
        r"\bkeyframes\s*[`(]",
        r"animation-timeline|scroll-timeline|view-timeline",
    ]),
    ("courbes", "Courbes", "TRA-01 à TRA-03, RES-01", [
        r"cubic-bezier\s*\([^)]*\)",
        r"\blinear\s*\(",
        r"\bsteps\s*\(",
        r"\bease\s*:\s*[\[\"'`]",
    ]),
    ("ressorts", "Ressorts et rebonds", "RES-01", [
        r"type\s*:\s*[\"']spring[\"']",
        r"\b(?:stiffness|damping|bounce|mass)\s*:",
        r"\b(?:useSpring|withSpring|spring)\s*\(",
        r"@react-spring|react-spring",
        r"\b(?:bounce|elastic|back)\.(?:in|out|inOut)\b",
        r"(?<![\w-])animate-bounce\b",
    ]),
    ("bibliotheques", "Bibliothèques de mouvement et API", "ETA-01, ETA-04", [
        r"framer-motion|from\s+[\"']motion(?:/react)?[\"']|motion/react",
        r"<\s*motion\.\w+|\bmotion\(\s*\w+",
        r"AnimatePresence",
        r"\bmode\s*=\s*[\"'{]\s*[\"']?(?:wait|sync|popLayout)",
        r"\blayoutId\b|\blayout(?:=|\s|>)",
        r"\b(?:whileTap|whileHover|whileFocus|whileInView|initial|exit)\s*=",
        r"startViewTransition|view-transition-name|::view-transition|<ViewTransition",
        r"@starting-style|transition-behavior|allow-discrete",
        r"react-transition-group|CSSTransition|TransitionGroup|<Transition\b",
        r"offset-path|offset-distance",
    ]),
    ("reduced_motion", "Reduced motion", "ACC-01, ACC-02", [
        r"prefers-reduced-motion",
        r"useReducedMotion|reducedMotion",
        r"(?<![\w-])motion-(?:reduce|safe):",
    ]),
    ("chargement", "Indicateurs de chargement", "DOH-04, CHG-01 à CHG-19", [
        r"(?i)\b(?:spinner|loader|loading|isLoading|isPending|isFetching|isRefetching|isSubmitting|isValidating|pending|busy)\b",
        r"(?i)skeleton|shimmer|placeholder-glow|content-?loader",
        r"<\s*Suspense\b|\bfallback\s*=",
        r"<\s*progress\b|role\s*=\s*[\"']progressbar[\"']",
        r"(?<![\w-])animate-(?:spin|pulse)\b",
    ]),
    ("annonces", "Annonces et états ARIA", "CHG-04, CHG-16, ACC-07", [
        r"aria-busy|aria-live|aria-disabled|aria-atomic",
        r"role\s*=\s*[\"'](?:status|alert|log)[\"']",
    ]),
    ("asynchrone", "Actions asynchrones", "DOH-02 à DOH-06, CHG-01, CHG-18", [
        r"\bfetch\s*\(|\baxios\b|\$\.ajax|XMLHttpRequest",
        r"\buse(?:Query|Mutation|SWR|InfiniteQuery|SuspenseQuery|LazyQuery|Subscription)\b",
        r"\buse(?:FormStatus|ActionState|Transition|Optimistic|Fetcher|Navigation|AsyncData|Fetch)\b",
        r"\bonSubmit\s*=|@submit|on:submit|\baction\s*=\s*\{",
        r"[\"']use server[\"']",
        r"\.(?:mutate|mutateAsync|refetch|invalidateQueries)\s*\(",
        r"supabase\.|\.from\(\s*[\"']\w+[\"']\s*\)\.(?:select|insert|update|delete|upsert)",
    ]),
    ("interactifs", "Éléments interactifs", "FIT, HIC, DOH-01, CHG-03", [
        r"<\s*(?:button|a|input|select|textarea|summary|dialog|details)\b",
        r"<\s*(?:Button|IconButton|Link|NavLink|Input|Select|Textarea|Checkbox|Switch|Toggle|Radio|Slider|Tabs?|TabsTrigger)\b",
        r"<\s*(?:DropdownMenu|Menu|MenuItem|Popover|Dialog|Modal|Drawer|Sheet|Tooltip|Combobox|ContextMenu|HoverCard|Accordion)\w*\b",
        r"role\s*=\s*[\"'](?:button|link|tab|menu|menuitem|menuitemcheckbox|menuitemradio|option|switch|checkbox|radio|slider|dialog|listbox|combobox)[\"']",
        r"\bon(?:Click|PointerDown|PointerUp|MouseDown|TouchStart|KeyDown|Press)\s*=|@click|on:click|\(click\)",
        r"\bpopover(?:target)?\b\s*=|\bshowModal\s*\(|\bshowPopover\s*\(",
    ]),
    ("primaires", "Boutons primaires et destructeurs", "FIT-01, FIT-05, HIC-02", [
        r"(?i)variant\s*=\s*[\"'{]\s*[\"']?(?:primary|default|cta|destructive|danger)",
        r"(?i)\bbtn-(?:primary|danger|destructive)\b|\bbutton--(?:primary|danger)\b",
        r"(?i)type\s*=\s*[\"']submit[\"']",
        r"(?i)\b(?:delete|remove|destroy|supprimer|effacer)\b",
    ]),
    ("tailles", "Tailles sous 44 px (candidats cibles)", "FIT-03, FIT-04", [
        r"(?<![\w-])(?:min-)?(?:width|height|inline-size|block-size)\s*:\s*(?:[0-3]?\d|4[0-3])px\b",
        r"(?<![\w:-])(?:min-)?(?:w|h|size)-(?:[0-9]|10)(?![\w./\[-])",
        r"(?<![\w:-])(?:min-)?(?:w|h|size)-\[(?:[0-3]?\d|4[0-3])px\]",
        r"\bsize\s*=\s*[\"'{]\s*[\"']?(?:xs|sm|icon|icon-sm|small|mini)\b",
    ]),
    ("pop_overs", "Origine et échelle des pop-overs", "POP-01 à POP-03", [
        r"transform-origin|transformOrigin|(?<![\w-])origin-(?:\[[^\]]+\]|\([^)]+\)|[a-z-]+)",
        r"scale\s*\(\s*[\d.]+|\bscale\s*:\s*[\d.\[]|(?<![\w:-])scale-\d+",
    ]),
    ("masques", "Masques, flou, opacité estompée", "ENT, ETA-03, FOC-01", [
        r"clip-path|clipPath",
        r"filter\s*:\s*[^;]*blur|\bblur\s*\(|backdrop-filter",
        r"opacity\s*:\s*0?\.4\b|(?<![\w:-])opacity-40\b",
    ]),
    ("lignes", "Lignes de tableau et de liste (actions par ligne)", "HIC-06, FIT-05", [
        r"<\s*(?:tr|TableRow|Tr|DataTable|DataGrid)\b",
        r"role\s*=\s*[\"'](?:row|listitem)[\"']",
        r"(?i)\b(?:row-?actions|actions-?cell|RowActions|ActionsCell|columnHelper|ColumnDef)\b",
    ]),
    ("icones", "Boutons en icône et noms accessibles", "JAK-02, ACC-05", [
        r"<\s*IconButton\b|<\s*\w*Icon\b",
        r"\baria-label(?:ledby)?\s*=|\b(?:ariaLabel|accessibilityLabel)\s*[=:]",
        r"(?<![\w-])(?:sr-only|visually-hidden|screen-reader-text)\b",
        r"(?<![\w.-])title=[\"'{$]",
    ]),
    ("saisie", "Saisie : ce qui refuse, coupe ou normalise", "FRM-06, FRM-03, HIC-05", [
        r"(?<![\w.-])max[Ll]ength=|(?<![\w.-])pattern=[\"'{]",
        r"type\s*=\s*[\"'](?:number|tel|email|url)[\"']",
        r"\binput[Mm]ode\s*=",
        r"\bz\.(?:string|number|coerce)\b|\byup\.(?:string|number)\b",
        r"(?i)\b(?:iban|phone|telephone|téléphone|npa|postal)\b",
    ]),
    ("profondeur", "Profondeur : ombres, z-index, 3D, soulèvement", "PRO-01 à PRO-03, MVT-03", [
        r"box-shadow\s*:|\bboxShadow\s*:|(?<![\w:-])shadow-(?:xs|sm|md|lg|xl|2xl|inner|none|\[[^\]]+\])(?![\w-])",
        r"class(?:Name)?\s*=[^>]*(?<![\w:-])shadow(?![\w-])",
        r"z-index\s*:|\bzIndex\s*:|(?<![\w:-])z-(?:\d+|\[[^\]]+\])(?![\w-])",
        r"transition(?:-property)?\s*:[^;{}]*\bbox-shadow\b|(?<![\w-])transition-shadow\b",
        r"\bperspective\s*[:(]|backface-visibility|backfaceVisibility|transform-style|preserve-3d",
        r"rotate[XY]\s*\(|rotate3d\s*\(|\brotate[XY]\s*:",
        r"\bdraggable\b|\bonDrag(?:Start|End|Over)?\s*=|@dnd-kit|react-dnd|\buse(?:Draggable|Sortable|Drag)\b|cursor\s*:\s*grab",
    ]),
    ("risques", "Motifs à risque", "TRA-08, TRA-09, ACC-03, ACC-05, ACC-08, FRM, MVT-05", [
        r"transition\s*:\s*all\b|transition-property\s*:\s*all\b|(?<![\w-])transition-all\b",
        r"transition(?:-property)?\s*:[^;{}]*\b(?:width|height|top|left|right|bottom|margin|padding|inset)\b",
        r"outline\s*:\s*(?:none|0)\b|(?<![\w-])outline-none\b",
        r"\binfinite\b",
        r"user-scalable\s*=\s*(?:no|0)|maximum-scale\s*=\s*1(?:\.0)?\b",
        r":hover\b|(?<![\w-])hover:",
        r"(?<![\w-])disabled(?:\s*=|\s|>|:)",
        r"\bplaceholder\s*=",
        r"scroll-behavior\s*:\s*smooth|behavior\s*:\s*[\"']smooth[\"']",
        r"will-change",
        r"\bautoFocus\b|\bautofocus\b|\bautoplay\b|\bautoPlay\b",
        r"setTimeout\s*\(|setInterval\s*\(|requestAnimationFrame\s*\(",
    ]),
    ("focus", "Focus et clavier", "ACC-03, ACC-04, POP-04", [
        r":focus-visible|(?<![\w-])focus-visible:",
        r":focus(?!-)\b|(?<![\w-])focus:",
        r"\btabindex\s*=|\btabIndex\s*=",
        r"\bon(?:KeyDown|KeyUp)\s*=|@keydown|on:keydown|\.key\s*===?\s*[\"'](?:Escape|Enter|Tab|ArrowDown|ArrowUp| )[\"']",
        r"focus-?trap|FocusScope|inert\b",
    ]),
    ("survol", "Média survol et tactile", "ACC-05, FIT-07", [
        r"@media[^{]*\(\s*(?:hover|pointer|any-hover|any-pointer)\s*:",
        r"safe-area-inset|touch-action",
    ]),
    ("navigation", "Navigation, adresse et historique", "NAV-01 à NAV-05, DET-03, JAK-03", [
        # Navigation par programme : un lien suffirait-il ?
        r"\b(?:router|navigation|history)\.(?:push|replace|navigate)\s*\(|\bnavigate\s*\(\s*[\"'`/]|\bredirect\s*\(",
        r"(?:window\.|document\.)?location(?:\.href)?\s*=(?!=)|location\.(?:assign|replace)\s*\(",
        r"<\s*(?:div|span|li|tr|td|p|img|svg)\b[^>]*\bon(?:Click|click)\s*=|<\s*(?:div|span|li|tr|td)\b[^>]*@click",
        # État lu ou écrit dans l'adresse.
        r"\buse(?:SearchParams|QueryState|QueryStates|Params|Pathname)\b|\bsearchParams\b|\bURLSearchParams\b",
        r"history\.(?:pushState|replaceState)\s*\(|\bpopstate\b|\bscrollRestoration\b",
        # Où suis-je : page courante, titre du document.
        r"\baria-current\b|\bariaCurrent\b",
        r"<\s*title\b|\bdocument\.title\b|\bgenerateMetadata\b|\bmetadata\s*(?::\s*Metadata\s*)?=|\buseHead\b|<\s*Helmet\b",
        # Défilement : lissage, écouteurs, ancres sous un en-tête collant, saisie non enregistrée.
        r"scroll-behavior\s*:\s*smooth|behavior\s*:\s*[\"']smooth[\"']|(?<![\w-])scroll-smooth\b",
        r"\bon(?:Wheel|TouchMove)\s*=|addEventListener\(\s*[\"'](?:wheel|touchmove|scroll)[\"']|scroll-snap-type|(?<![\w-])snap-(?:x|y|mandatory)\b",
        r"scroll-margin|scroll-padding|(?<![\w-])scroll-m[tby]?-|(?<![\w-])scroll-p[tby]?-",
        r"\bbeforeunload\b|\buseBlocker\b|\bonBeforeUnload\b",
    ]),
    ("gestes", "Glisser, coller, défilement retenu, infobulles", "ACC-10, FRM-08, POP-05, POP-06, POP-07", [
        r"\bdraggable\b|\bonDrag(?:Start|End|Over)?\s*=|@dnd-kit|react-dnd|react-beautiful-dnd|\buse(?:Draggable|Sortable|Drag)\b|\bSortable\b",
        r"type\s*=\s*[\"']range[\"']|role\s*=\s*[\"'](?:slider|separator)[\"']|<\s*Slider\b|\bonPointerMove\s*=|\bsetPointerCapture\b",
        r"\bonPaste\s*=|addEventListener\(\s*[\"']paste[\"']|\bautoComplete\s*=|\bautocomplete\s*=",
        r"overscroll-behavior|(?<![\w-])overscroll-(?:contain|none|auto)\b",
        r"<\s*Tooltip\w*\b|role\s*=\s*[\"']tooltip[\"']|\b(?:delayDuration|skipDelayDuration|openDelay|closeDelay)\b",
        r"\b(?:flip|shift|autoPlacement|collisionPadding|avoidCollisions|position-try|anchor-name)\b",
    ]),
    ("envoi", "Envoi de formulaire et erreurs", "FRM-07, FRM-09, FRM-10, FRM-11", [
        r"<\s*form\b|<\s*Form\b|\bonSubmit\s*=|\baction\s*=\s*\{|\buseActionState\b|\buseFormState\b",
        r"type\s*=\s*[\"']submit[\"']",
        r"\baria-invalid\b|\baria-describedby\b|\baria-errormessage\b|\bariaInvalid\b",
        r"\.focus\s*\(|\bsetFocus\s*\(|\bshouldFocusError\b|\bscrollIntoView\s*\(",
        r"<\s*(?:button|Button)\b[^>]*\bdisabled\s*=\s*\{\s*!|<\s*(?:button|Button)\b[^>]*\bdisabled\s*=\s*\{[^}]*(?:[Ii]s[Vv]alid|[Ii]nvalid|[Dd]irty|[Ee]mpty|\.length)",
        r"\(\s*(?:e|event)\.(?:metaKey|ctrlKey)\b[^)]*\)|\b(?:metaKey|ctrlKey)\b[^\n]*Enter|Enter[^\n]*\b(?:metaKey|ctrlKey)\b",
    ]),
    ("tokens", "Tokens de mouvement", "TRA-10", [
        r"--(?:motion|ux|duration|ease|easing|transition|anim)[\w-]*\s*:",
        r"var\(\s*--(?:motion|ux|duration|ease|easing|transition|anim)[\w-]*",
        r"\b(?:transitionDuration|transitionTimingFunction|keyframes|animation)\s*:\s*\{",
        # Tokens tenus dans une constante JS/TS plutôt qu'en variables CSS
        # (Lit, CSS-in-JS, objet de thème) : la déclaration, puis ses usages.
        # `motion.div` (Motion) n'en est pas un : seul le nom en capitales,
        # ou un objet de thème, compte comme usage.
        r"\bconst\s+(?:MOTION\w*|\w*[Mm]otionTokens|DURATIONS?|EASINGS?)\s*(?::[^=\n]+)?=\s*(?:\{|Object\.freeze\()",
        r"\bMOTION(?:_[A-Z0-9]+)*\.[A-Za-z_]\w*",
        r"\b(?:tokens|theme)\.(?:motion|durations?|easings?)\b|\b\w*[Mm]otionTokens\.[A-Za-z_]\w*",
    ]),
]

ABSENCE_CHECKS = [
    ("reduced_motion", "Aucun traitement de prefers-reduced-motion", "ACC-01 (bloquant)"),
    ("chargement", "Aucun indicateur de chargement", "DOH-04, CHG-01, CHG-10"),
    ("annonces", "Aucune annonce aria-live, role=status ni aria-busy", "CHG-04, CHG-16, ACC-07"),
    ("tokens", "Aucun token de mouvement", "TRA-10"),
    ("survol", "Aucun @media (hover: hover)", "ACC-05"),
]
ABSENCE_PATTERNS = [
    (r"(?i)skeleton|shimmer", "Aucun squelette (skeleton)", "CHG-10"),
    (r":focus-visible|focus-visible:", "Aucun style :focus-visible", "ACC-03"),
    (r"(?i)\b(?:error|erreur|onError|isError|catch\s*\()", "Aucun état d'erreur repérable", "CHG-18"),
    (r"(?i)\b(?:empty|vide|no-?results|aucun)\b", "Aucun état vide repérable", "CHG-18"),
    (r"aria-disabled", "Aucun aria-disabled (garde anti double soumission à vérifier)", "CHG-03"),
    (r"scale\s*\(\s*0?\.97|scale\s*:\s*0?\.97|scale-\[0?\.97\]|scale-97", "Aucune échelle 0.97 à l'appui", "DOH-01, TRA-06"),
    (r":active\b|(?<![\w-])active:|whileTap", "Aucun état :active ni whileTap", "DOH-01"),
    (r"aria-label|ariaLabel|accessibilityLabel|sr-only|visually-hidden", "Aucun aria-label ni texte masqué (boutons en icône à vérifier)", "JAK-02"),
    (r"(?i)--(?:shadow|elevation|z)[\w-]*\s*:|\b(?:box-?shadows?|shadows?|elevation|z-?index)\s*:\s*[\{\[]"
     r"|(?<![\w:-])shadow-(?:xs|sm|md|lg|xl|2xl)(?![\w-])|(?<![\w:-])z-\d+(?![\w-])",
     "Aucune échelle d'ombres ni de z-index (ni tokens, ni échelle d'un framework)", "PRO-01"),
    (r"overscroll-behavior|(?<![\w-])overscroll-(?:contain|none)\b", "Aucun overscroll-behavior (couches qui défilent à vérifier)", "POP-05"),
    (r"aria-current|ariaCurrent", "Aucun aria-current (page courante à vérifier)", "NAV-04"),
    (r"aria-invalid|aria-errormessage|ariaInvalid", "Aucun aria-invalid (erreurs de champ à vérifier)", "FRM-07"),
    (r"(?i)<\s*main\b|role\s*=\s*[\"']main[\"']", "Aucun <main> (structure de page à vérifier)", "ACC-11"),
]

TIME_CONTEXT = re.compile(
    r"transition|animation|motion|duration|delay|animate|keyframes|ease|timeout|stagger|setTimeout|setInterval",
    re.I,
)
CSS_TIME = re.compile(r"(?<![\w.#-])(\d*\.?\d+)(ms|s)\b")
JS_DURATION = re.compile(r"\b(duration|delay|staggerChildren|delayChildren)\s*:\s*(\d*\.?\d+)\b")
TW_DURATION = re.compile(r"(?<![\w-])(?:duration|delay)-(?:\[(\d*\.?\d+)(ms|s)\]|(\d+))(?![\w-])")
BEZIER = re.compile(r"cubic-bezier\s*\(\s*([^)]*)\)")
ARRAY_EASE = re.compile(r"\bease\s*:\s*\[\s*([^\]]*)\]")
KEYWORD_EASE = re.compile(
    r"(?:transition|animation)[^;{}\n]*?(?<![\w-])(ease-in-out|ease-in|ease-out|ease|linear)(?![\w(-])"
)


def iter_files(root: str):
    if os.path.isfile(root):
        yield root
        return
    for current, dirs, files in os.walk(root):
        dirs[:] = sorted(d for d in dirs if d not in IGNORED_DIRS and not d.startswith(".git"))
        for name in sorted(files):
            if os.path.splitext(name)[1].lower() not in EXTENSIONS:
                continue
            if ".min." in name or name.endswith((".map", ".lock")):
                continue
            yield os.path.join(current, name)


def parse_curve(raw: str):
    try:
        values = tuple(round(float(part.strip()), 3) for part in raw.split(","))
    except ValueError:
        return None
    return values if len(values) == 4 else None


def judge_curve(values) -> str:
    for reference, label in REFERENCE_CURVES.items():
        if all(abs(a - b) <= 0.02 for a, b in zip(values, reference)):
            return f"référentiel : {label}"
    if values[1] > 1 or values[1] < 0 or values[3] > 1 or values[3] < 0:
        return "HORS RÉFÉRENTIEL, dépassement (effet de ressort, RES-01)"
    return "hors référentiel"


def judge_duration(ms: float) -> str:
    value = round(ms)
    if any(abs(value - ref) <= 10 for ref in REFERENCE_DURATIONS):
        return "barème"
    if MENU_RANGE[0] <= value <= MENU_RANGE[1]:
        return "barème (fourchette menu 150 à 250)"
    if SKELETON_RANGE[0] <= value <= SKELETON_RANGE[1]:
        return "boucle de loader possible (1.5 à 2 s), sinon hors barème"
    if value == 0:
        return "nul"
    if value == 300:
        return "seuil UX possible (durée minimale d'un loader), sinon hors barème"
    if value == 400:
        return "seuil UX possible (délai d'apparition d'un loader), sinon hors barème"
    if value > MAX_DURATION:
        return f"HORS BARÈME, dépasse {MAX_DURATION} ms (TRA-07), sauf boucle de loader"
    return "hors barème"


def scan(root: str, wanted: set[str] | None):
    compiled = [
        (cid, [re.compile(p) for p in patterns])
        for cid, _, _, patterns in CATEGORIES
        if wanted is None or cid in wanted
    ]
    absence_patterns = [(re.compile(p), label, rules) for p, label, rules in ABSENCE_PATTERNS]
    hits: dict[str, list[dict]] = defaultdict(list)
    durations: dict[int, list[str]] = defaultdict(list)
    curves: dict[str, list[str]] = defaultdict(list)
    keyword_eases: list[str] = []
    seen_absence = [False] * len(absence_patterns)
    files_count = 0
    skipped: list[str] = []

    for path in iter_files(root):
        rel = os.path.relpath(path, root) if os.path.isdir(root) else os.path.basename(path)
        try:
            with open(path, encoding="utf-8", errors="replace") as handle:
                lines = handle.read().splitlines()
        except OSError as error:
            skipped.append(f"{rel} (illisible : {error})")
            continue
        if any(len(line) > MAX_LINE for line in lines):
            skipped.append(f"{rel} (minifié ou généré)")
            continue
        files_count += 1

        for number, line in enumerate(lines, 1):
            where = f"{rel}:{number}"
            excerpt = line.strip()[:200]
            for cid, patterns in compiled:
                if any(p.search(line) for p in patterns):
                    hits[cid].append({"ou": where, "extrait": excerpt})
            for index, (pattern, _, _) in enumerate(absence_patterns):
                if not seen_absence[index] and pattern.search(line):
                    seen_absence[index] = True

            if TIME_CONTEXT.search(line):
                for match in CSS_TIME.finditer(line):
                    ms = float(match.group(1)) * (1000 if match.group(2) == "s" else 1)
                    durations[round(ms)].append(where)
                for match in JS_DURATION.finditer(line):
                    raw = float(match.group(2))
                    # Motion et GSAP comptent en secondes, Web Animations en millisecondes
                    durations[round(raw * 1000 if raw < 10 else raw)].append(where)
                for match in TW_DURATION.finditer(line):
                    if match.group(3) is not None:
                        durations[int(match.group(3))].append(where)
                    else:
                        ms = float(match.group(1)) * (1000 if match.group(2) == "s" else 1)
                        durations[round(ms)].append(where)
            for match in list(BEZIER.finditer(line)) + list(ARRAY_EASE.finditer(line)):
                values = parse_curve(match.group(1))
                if values:
                    curves[", ".join(f"{v:g}" for v in values)].append(where)
            for match in KEYWORD_EASE.finditer(line):
                keyword_eases.append(f"{where} ({match.group(1)})")

    absences = []
    for cid, label, rules in ABSENCE_CHECKS:
        if (wanted is None or cid in wanted) and not hits.get(cid):
            absences.append({"constat": label, "regles": rules})
    for index, (_, label, rules) in enumerate(absence_patterns):
        if not seen_absence[index]:
            absences.append({"constat": label, "regles": rules})

    return {
        "racine": os.path.abspath(root),
        "fichiers_analyses": files_count,
        "fichiers_ecartes": skipped,
        "absences": absences,
        "durees": {
            str(ms): {"verdict": judge_duration(ms), "occurrences": places}
            for ms, places in sorted(durations.items())
        },
        "courbes": {
            curve: {
                "verdict": judge_curve(tuple(float(v) for v in curve.split(", "))),
                "occurrences": places,
            }
            for curve, places in sorted(curves.items())
        },
        "courbes_par_mot_cle": keyword_eases,
        "categories": {cid: hits.get(cid, []) for cid, _ in compiled},
    }


def to_markdown(result: dict, limit: int | None) -> str:
    titles = {cid: (title, rules) for cid, title, rules, _ in CATEGORIES}
    out = [f"# Inventaire UX et mouvement : {result['racine']}", ""]
    out.append(f"Fichiers analysés : {result['fichiers_analyses']}")
    if result["fichiers_ecartes"]:
        out.append(f"Fichiers écartés ({len(result['fichiers_ecartes'])}) : à vérifier à la main s'ils sont dans le périmètre.")
        out += [f"- {item}" for item in result["fichiers_ecartes"]]
    out += ["", "## Synthèse", "", "| Catégorie | Règles | Occurrences |", "|---|---|---|"]
    for cid, items in result["categories"].items():
        title, rules = titles[cid]
        out.append(f"| {title} | {rules} | {len(items)} |")

    out += ["", "## Absences", ""]
    if result["absences"]:
        out.append("Une absence est un constat à confirmer, pas une ligne à ignorer.")
        out.append("")
        out += [f"- **{item['constat']}** ({item['regles']})" for item in result["absences"]]
    else:
        out.append("Aucune absence détectée par motif. Vérifie quand même la qualité de chaque traitement.")

    out += ["", "## Durées relevées", "", "| Durée | Verdict | Nb | Où |", "|---|---|---|---|"]
    for ms, info in result["durees"].items():
        places = info["occurrences"]
        shown = ", ".join(places[:6]) + (f" … (+{len(places) - 6})" if len(places) > 6 else "")
        out.append(f"| {ms} ms | {info['verdict']} | {len(places)} | {shown} |")
    if not result["durees"]:
        out.append("| (aucune) | | 0 | |")

    out += ["", "## Courbes relevées", "", "| cubic-bezier | Verdict | Nb | Où |", "|---|---|---|---|"]
    for curve, info in result["courbes"].items():
        places = info["occurrences"]
        shown = ", ".join(places[:6]) + (f" … (+{len(places) - 6})" if len(places) > 6 else "")
        out.append(f"| {curve} | {info['verdict']} | {len(places)} | {shown} |")
    if not result["courbes"]:
        out.append("| (aucune) | | 0 | |")
    if result["courbes_par_mot_cle"]:
        out += ["", f"Courbes par mot-clé, hors référentiel ({len(result['courbes_par_mot_cle'])}) :"]
        out += [f"- {item}" for item in result["courbes_par_mot_cle"]]

    for cid, items in result["categories"].items():
        title, rules = titles[cid]
        out += ["", f"## {title} ({len(items)})", "", f"Règles : {rules}", ""]
        shown = items if limit is None else items[:limit]
        out += [f"- `{item['ou']}` {item['extrait']}" for item in shown]
        if limit is not None and len(items) > limit:
            out.append(f"- … {len(items) - limit} autres : relance sans --max-par-categorie pour tout voir.")
        if not items:
            out.append("- (aucune occurrence)")
    return "\n".join(out) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="Inventaire exhaustif UX et mouvement d'un dossier de code.")
    parser.add_argument("racine", help="Dossier (ou fichier) à analyser")
    parser.add_argument("--out", help="Fichier de sortie (sinon : sortie standard)")
    parser.add_argument("--json", action="store_true", help="Sortie JSON au lieu de Markdown")
    parser.add_argument("--categories", help="Liste de catégories séparées par des virgules")
    parser.add_argument("--max-par-categorie", type=int, default=None,
                        help="Tronque l'affichage (déconseillé : un audit lit tout)")
    args = parser.parse_args()

    if not os.path.exists(args.racine):
        print(f"Introuvable : {args.racine}", file=sys.stderr)
        return 2

    known = {cid for cid, _, _, _ in CATEGORIES}
    wanted = None
    if args.categories:
        wanted = {item.strip() for item in args.categories.split(",") if item.strip()}
        unknown = wanted - known
        if unknown:
            print(f"Catégories inconnues : {', '.join(sorted(unknown))}. Connues : {', '.join(sorted(known))}",
                  file=sys.stderr)
            return 2

    result = scan(args.racine, wanted)
    text = (json.dumps(result, ensure_ascii=False, indent=2) if args.json
            else to_markdown(result, args.max_par_categorie))
    if args.out:
        with open(args.out, "w", encoding="utf-8") as handle:
            handle.write(text)
        counts = Counter({cid: len(items) for cid, items in result["categories"].items()})
        print(f"{result['fichiers_analyses']} fichiers analysés, {sum(counts.values())} occurrences, "
              f"{len(result['absences'])} absences. Inventaire écrit dans {args.out}")
    else:
        sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
