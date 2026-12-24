#!/usr/bin/env python3
"""Consolide les tableaux des règles de plusieurs rapports de zone.

Usage :
    python3 tableau-regles.py docs/audit-ux-motion/2026-12-06/*.md [--strict]

Chaque rapport de zone porte un tableau dont l'en-tête a ces cinq colonnes, dans n'importe
quel ordre :
    | Règle | Occurrences vérifiées | Écarts avant | Écarts après | Verdict |
Le script additionne ces tableaux, règle par règle, et écrit le tableau consolidé sur la
sortie standard. Sur la sortie d'erreur, il signale ce qui empêche de s'y fier : une règle
du référentiel absente d'un rapport, un identifiant inconnu, une cellule illisible, un
tableau sans ses cinq colonnes.

Une règle ne sort « conforme » que si toutes les zones l'ont jugée et qu'aucune ne porte
un ❌. Le tableau du rapport final vient de ces comptes, jamais d'une estimation.

Avec --strict, le code de sortie est 1 dès qu'un signalement existe.
Lecture seule sur les rapports. Python 3.8 ou plus, sans dépendance.
"""
import os
import re
import sys
from pathlib import Path

RULE_ID = re.compile(r"\b([A-Z]{3}-\d{2})\b")
COLUMNS = {
    "occurrences": ("occurrence",),
    "avant": ("avant",),
    "apres": ("après", "apres"),
    "verdict": ("verdict",),
}


def referentiel():
    """Les identifiants de règle, dans l'ordre de `references/referentiel.md`.

    Un skill d'avant le déplacement du référentiel les tient dans son SKILL.md : on y revient
    si le fichier de référence manque.
    """
    racine = Path(__file__).resolve().parent.parent
    ids = []
    for source in (racine / "references" / "referentiel.md", racine / "SKILL.md"):
        if not source.exists():
            continue
        for line in source.read_text(encoding="utf-8").splitlines():
            match = re.match(r"\|\s*([A-Z]{3}-\d{2})\s*\|", line)
            if match and match.group(1) not in ids:
                ids.append(match.group(1))
        if ids:
            break
    return ids


def cells(line):
    return [cell.strip() for cell in line.strip().strip("|").split("|")]


def number(cell):
    """Premier entier de la cellule ; une cellule vide ou un tiret vaut 0. None si illisible."""
    text = cell.strip("* `")
    if text.lower() in ("", "-", "—", "–", "n/a", "s.o.", "sans objet"):
        return 0
    # « 1 308 », « 1'308 » : un séparateur de milliers ne coupe pas le nombre.
    match = re.search(r"\d{1,3}(?:[   '’]\d{3})+|\d+", text)
    return int(re.sub(r"\D", "", match.group())) if match else None


def header_columns(parts):
    """Position des cinq colonnes si `parts` est l'en-tête d'un tableau des règles, sinon None.
    Deuxième valeur : les colonnes manquantes quand la ligne y ressemble sans être complète."""
    lowered = [part.lower() for part in parts]
    if not lowered or not ("règle" in lowered[0] or "regle" in lowered[0]):
        return None, []
    found = {}
    for key, needles in COLUMNS.items():
        found[key] = next((i for i, part in enumerate(lowered) if i and any(n in part for n in needles)), None)
    missing = [key for key, index in found.items() if index is None]
    # Un autre tableau qui commence par « Règle » (liste de constats) : ce n'est pas le nôtre.
    if len(missing) >= 3:
        return None, []
    return (None, missing) if missing else (found, [])


def read_report(path, name, warnings):
    """{règle: (occurrences, avant, après, verdict)} pour un rapport."""
    rows = {}
    columns = None
    fenced = False
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.lstrip().startswith("```"):
            fenced = not fenced  # un tableau d'exemple dans un bloc de code n'est pas un tableau
            columns = None
            continue
        if fenced or not line.lstrip().startswith("|"):
            columns = None
            continue
        parts = cells(line)
        if columns is None:
            columns, missing = header_columns(parts)
            if missing:
                warnings.append(f"{name} : tableau des règles ignoré, colonne(s) absente(s) de l'en-tête : {', '.join(missing)}")
            continue
        if set("".join(parts)) <= set("-: "):
            continue
        match = RULE_ID.search(parts[0])
        if not match:
            continue
        rule = match.group(1)
        values = []
        for key in ("occurrences", "avant", "apres"):
            index = columns[key]
            value = number(parts[index]) if index < len(parts) else None
            if value is None:
                shown = parts[index] if index < len(parts) else "cellule absente"
                warnings.append(f"{name} : {rule}, colonne « {key} » illisible ({shown!r}), comptée 0")
                value = 0
            values.append(value)
        verdict = parts[columns["verdict"]] if columns["verdict"] < len(parts) else ""
        if rule in rows:
            warnings.append(f"{name} : {rule} apparaît deux fois, les lignes sont additionnées")
            previous = rows[rule]
            values = [a + b for a, b in zip(previous[:3], values)]
            verdict = f"{previous[3]} {verdict}".strip()
        rows[rule] = (values[0], values[1], values[2], verdict)
    return rows


def main(argv):
    strict = "--strict" in argv
    paths = [Path(arg) for arg in argv if not arg.startswith("--")]
    if not paths:
        print(__doc__, file=sys.stderr)
        return 2
    ids = referentiel()
    warnings = []
    reports = {}  # clé : le chemin tel que donné, pour que deux « zone.md » ne se confondent pas
    for path in paths:
        name = os.path.normpath(str(path))
        if name in reports:
            warnings.append(f"{name} : donné deux fois, compté une fois")
            continue
        if not path.is_file():
            warnings.append(f"{name} : fichier introuvable")
            continue
        rows = read_report(path, name, warnings)
        if not rows:
            warnings.append(f"{name} : aucun tableau des règles lisible")
            continue
        reports[name] = rows
        missing = [rule for rule in ids if rule not in rows]
        if missing:
            warnings.append(f"{name} : {len(missing)} règle(s) sans ligne : {', '.join(missing)}")
        unknown = [rule for rule in rows if rule not in ids]
        if unknown:
            warnings.append(f"{name} : identifiant(s) hors référentiel, gardés en fin de tableau : {', '.join(unknown)}")

    unknown_ids = []
    for rows in reports.values():
        unknown_ids.extend(rule for rule in rows if rule not in ids and rule not in unknown_ids)

    print(f"<!-- Consolidé par tableau-regles.py depuis {len(reports)} rapport(s) : {', '.join(reports)} -->")
    print("| Règle | Occurrences vérifiées | Écarts avant | Écarts après | Verdict |")
    print("|---|---|---|---|---|")
    totals = [0, 0, 0]
    for rule in ids + unknown_ids:
        found = [rows[rule] for rows in reports.values() if rule in rows]
        absent = len(reports) - len(found)
        occurrences, before, after = (sum(row[i] for row in found) for i in range(3))
        verdicts = " ".join(row[3] for row in found)
        if rule in unknown_ids:
            verdict = "⚠️ identifiant hors référentiel"
        elif not found:
            verdict = "⚠️ absente de tous les rapports"
        elif after:
            verdict = f"❌ {after} écart(s) ouvert(s)"
        elif "❌" in verdicts:
            verdict = "⚠️ incohérence : ❌ dans une zone, 0 écart après"
        elif absent:
            verdict = f"⚠️ absente de {absent} rapport(s) sur {len(reports)}"
        elif "⚠" in verdicts or "non vérifiable" in verdicts.lower():
            verdict = "⚠️ non vérifiable dans au moins une zone"
        elif occurrences == 0 and before == 0:
            verdict = "— sans objet"
        else:
            verdict = "✅ conforme"
        print(f"| {rule} | {occurrences} | {before} | {after} | {verdict} |")
        totals = [total + value for total, value in zip(totals, (occurrences, before, after))]
    print(f"| **Total** | **{totals[0]}** | **{totals[1]}** | **{totals[2]}** | |")

    for warning in warnings:
        print(f"⚠ {warning}", file=sys.stderr)
    print(f"{len(ids)} règles, {len(reports)} rapport(s), {len(warnings)} signalement(s).", file=sys.stderr)
    return 1 if strict and warnings else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
