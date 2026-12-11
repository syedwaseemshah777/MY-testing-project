#!/usr/bin/env python3
"""
Builds google-sheet-template.xlsx: the admin workbook for the WDD Data Portal, ready to import into
Google Sheets (File > Import > Upload > Replace spreadsheet).

Reads the columns and rules from schema/datasets.schema.json and today's figures from
sheet-templates/<dataset>.csv, so the first load of the portal looks exactly like the current one.

Tabs created:
  README            how the workbook works
  settings          single figures and texts (key, value), one "last_updated" row per section
  in_<dataset>      where admins type; every row has approved (Y/N), updated_by, updated_on, note
  pub_<dataset>     only the approved rows, built with FILTER formulas. Only these tabs are published.
  lists             names used by the dropdowns (districts, offices, pay groups, helpline categories)
  change_log        filled in by the Apps Script (docs/appsscript/Code.gs)
  check_results     filled in by the Check data menu
  _schema           column rules read by the Apps Script (hidden)

Usage:  python tools/make_template.py            (needs: pip install openpyxl)
"""
import csv
import json
import os
import sys

try:
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    from openpyxl.worksheet.datavalidation import DataValidation
    from openpyxl.utils import get_column_letter
except ImportError:
    sys.exit("openpyxl is needed: run  python -m pip install openpyxl")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "google-sheet-template.xlsx")
MAX_ROW = 2000  # rows covered by formulas and validation in each tab
META = ["approved", "updated_by", "updated_on", "note"]
TAB_SECTION = {"ft": "footprint", "po": "positions", "bu": "budget", "ps": "psdp", "sb": "sbbwc", "om": "ombudsperson",
               "wd": "wedp", "en": "fund", "hl": "helpline", "wz": "women_bazar", "ho": "hostels", "wb": "wbic", "all": "settings"}

HEAD_FILL = PatternFill("solid", fgColor="0F6B5C")
META_FILL = PatternFill("solid", fgColor="5B6B67")
PUB_FILL = PatternFill("solid", fgColor="1B78B8")
WHITE = Font(bold=True, color="FFFFFF")


def load_schema():
    with open(os.path.join(ROOT, "schema", "datasets.schema.json"), encoding="utf-8") as f:
        return json.load(f)


def resolve(doc, s):
    if "$ref" in s:
        base = resolve(doc, doc["$defs"][s["$ref"].split("/")[-1]])
        return {**base, **{k: v for k, v in s.items() if k != "$ref"}}
    return s


def columns(doc, name):
    ds = doc["datasets"][name]
    req = set(ds["items"].get("required", []))
    out = []
    for col, s in ds["items"]["properties"].items():
        r = resolve(doc, s)
        out.append({"name": col, "type": r.get("type"), "enum": r.get("enum"), "min": r.get("minimum"), "max": r.get("maximum"),
                    "pattern": r.get("pattern"), "list": r.get("x-list"), "required": col in req})
    return out


def seed(name):
    path = os.path.join(ROOT, "sheet-templates", name + ".csv")
    if not os.path.exists(path):
        return [], []
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))
    rows = [r for r in rows if any(c.strip() for c in r)]
    return rows[0], rows[1:]


def typed(value, col):
    v = value.strip()
    if v == "":
        return None
    if col["type"] in ("integer", "number"):
        try:
            n = float(v.replace(",", ""))
            return int(n) if col["type"] == "integer" or n.is_integer() else n
        except ValueError:
            return v  # leave it as typed so Check data reports it
    return v


def header(ws, names, fills):
    for i, (n, fill) in enumerate(zip(names, fills), start=1):
        c = ws.cell(row=1, column=i, value=n)
        c.font = WHITE
        c.fill = fill
        c.alignment = Alignment(vertical="center")
        ws.column_dimensions[get_column_letter(i)].width = max(14, min(48, len(n) + 6))
    ws.freeze_panes = "A2"


def add_validation(ws, col_idx, col, lists_ref):
    letter = get_column_letter(col_idx)
    rng = f"{letter}2:{letter}{MAX_ROW}"
    dv = None
    if col["enum"]:
        dv = DataValidation(type="list", formula1='"' + ",".join(col["enum"]) + '"', allow_blank=True)
        dv.error = "Choose one of: " + ", ".join(col["enum"])
    elif col["list"] and col["list"] in lists_ref:
        dv = DataValidation(type="list", formula1=lists_ref[col["list"]], allow_blank=True)
        dv.error = "Choose a name from the list. To add a new name, add it to the lists tab first."
    elif col["type"] in ("integer", "number"):
        kind = "whole" if col["type"] == "integer" else "decimal"
        lo = col["min"] if col["min"] is not None else -1e12
        if col["max"] is not None:
            dv = DataValidation(type=kind, operator="between", formula1=str(lo), formula2=str(col["max"]), allow_blank=True)
            dv.error = f"Enter a {'whole ' if kind == 'whole' else ''}number from {lo} to {col['max']}."
        else:
            dv = DataValidation(type=kind, operator="greaterThanOrEqual", formula1=str(lo), allow_blank=True)
            dv.error = f"Enter a {'whole ' if kind == 'whole' else ''}number of {lo} or more."
    if dv:
        dv.errorTitle = "Check this value"
        dv.showErrorMessage = True
        dv.errorStyle = "stop"
        ws.add_data_validation(dv)
        dv.add(rng)


def main():
    doc = load_schema()
    names = list(doc["datasets"].keys())
    wb = Workbook()
    readme = wb.active
    readme.title = "README"

    # ---- lists: every name already used in the data, so dropdowns start complete ----
    list_values = {"districts": set(), "offices": set(), "pay_groups": set(), "helpline_categories": set()}
    for n in names:
        hdr, rows = seed(n)
        for col in columns(doc, n):
            if col["list"] and col["name"] in hdr:
                i = hdr.index(col["name"])
                list_values.setdefault(col["list"], set()).update(r[i].strip() for r in rows if i < len(r) and r[i].strip())
    lists = wb.create_sheet("lists")
    lists_ref = {}
    for i, (lname, vals) in enumerate(sorted(list_values.items()), start=1):
        lists.cell(row=1, column=i, value=lname)
        for j, v in enumerate(sorted(vals, key=str.lower), start=2):
            lists.cell(row=j, column=i, value=v)
        letter = get_column_letter(i)
        lists_ref[lname] = f"lists!${letter}$2:${letter}$500"
    header(lists, [lists.cell(row=1, column=i).value for i in range(1, len(list_values) + 1)], [HEAD_FILL] * len(list_values))

    # ---- one input tab and one published tab per dataset ----
    schema_rows = []
    for n in names:
        cols = columns(doc, n)
        ds = doc["datasets"][n]
        in_name = "settings" if n == "settings" else f"in_{n}"
        extra = ["description"] if n == "settings" else []
        ws = wb.create_sheet(in_name)
        all_cols = [c["name"] for c in cols] + extra + META
        header(ws, all_cols, [HEAD_FILL] * (len(cols) + len(extra)) + [META_FILL] * len(META))
        hdr, rows = seed(n)
        for r_i, r in enumerate(rows, start=2):
            for c_i, col in enumerate(cols, start=1):
                v = r[hdr.index(col["name"])] if col["name"] in hdr and hdr.index(col["name"]) < len(r) else ""
                ws.cell(row=r_i, column=c_i, value=typed(v, col))
            for e_i, e in enumerate(extra, start=len(cols) + 1):
                ws.cell(row=r_i, column=e_i, value=r[hdr.index(e)] if e in hdr and hdr.index(e) < len(r) else None)
            ws.cell(row=r_i, column=len(cols) + len(extra) + 1, value="Y")
            ws.cell(row=r_i, column=len(cols) + len(extra) + 3, value="2026-12-11")
            ws.cell(row=r_i, column=len(cols) + len(extra) + 4, value="Imported from the portal's starting data")
        for c_i, col in enumerate(cols, start=1):
            add_validation(ws, c_i, col, lists_ref)
            if col["type"] == "string":  # keep values such as 2025-26 as text, not dates
                for r_i in range(2, max(len(rows) + 2, 200)):
                    ws.cell(row=r_i, column=c_i).number_format = "@"
        appr = get_column_letter(len(cols) + len(extra) + 1)
        add_validation(ws, len(cols) + len(extra) + 1, {"enum": ["Y", "N"], "list": None, "type": "string"}, lists_ref)
        uniq = ds.get("x-unique", [])
        if len(uniq) == 1:
            u = get_column_letter([c["name"] for c in cols].index(uniq[0]) + 1)
            dv = DataValidation(type="custom", formula1=f"=COUNTIF(${u}$2:${u}${MAX_ROW},{u}2)=1", allow_blank=True)
            dv.errorTitle = "Already used"
            dv.error = f"This {uniq[0]} is already in another row. Edit that row instead of adding a new one."
            dv.showErrorMessage = True
            ws.add_data_validation(dv)
            dv.add(f"{u}2:{u}{MAX_ROW}")

        pub = wb.create_sheet(f"pub_{n}")
        header(pub, [c["name"] for c in cols], [PUB_FILL] * len(cols))
        last = get_column_letter(len(cols))
        pub["A2"] = f'=IFERROR(FILTER(\'{in_name}\'!A2:{last}{MAX_ROW},\'{in_name}\'!{appr}2:{appr}{MAX_ROW}="Y"),"")'

        tab = ds.get("x-tab", "all")
        for col in cols:
            schema_rows.append([n, in_name, f"pub_{n}", TAB_SECTION.get(tab, "settings"), col["name"], col["type"], "Y" if col["required"] else "N",
                                col["min"], col["max"], ",".join(col["enum"]) if col["enum"] else None, col["list"], col["pattern"],
                                ",".join(uniq), ds.get("minItems", 0), ds.get("title", n)])

    # ---- logs and rules ----
    log = wb.create_sheet("change_log")
    header(log, ["when", "who", "tab", "row", "column", "old_value", "new_value"], [META_FILL] * 7)
    res = wb.create_sheet("check_results")
    header(res, ["level", "tab", "row", "message", "checked_on"], [META_FILL] * 5)
    sch = wb.create_sheet("_schema")
    header(sch, ["dataset", "input_tab", "published_tab", "section", "column", "type", "required", "minimum", "maximum", "allowed", "list", "pattern", "unique", "min_rows", "title"], [META_FILL] * 15)
    for i, r in enumerate(schema_rows, start=2):
        for j, v in enumerate(r, start=1):
            sch.cell(row=i, column=j, value=v)
    meta = doc["datasets"]["settings"]
    sch2 = wb.create_sheet("_settings_rules")
    header(sch2, ["kind", "key"], [META_FILL] * 2)
    r = 2
    for kind in ("x-required-keys", "x-numeric-keys", "x-date-keys"):
        for k in meta.get(kind, []):
            sch2.cell(row=r, column=1, value=kind.replace("x-", "").replace("-keys", ""))
            sch2.cell(row=r, column=2, value=k)
            r += 1
    sch.sheet_state = "hidden"
    sch2.sheet_state = "hidden"

    # ---- README ----
    text = [
        "WDD Data Portal: admin workbook",
        "",
        "How it works",
        "1. Type or change figures only in the settings tab and the in_ tabs. Never edit pub_ tabs: they fill themselves.",
        "2. A row reaches the public portal only when its approved cell is Y. Use N for drafts.",
        "3. Run the Check data menu (added by the Apps Script) before approving. It lists every problem with its tab and row.",
        "4. The public portal reads the pub_ tabs a few minutes after you save. Nothing else is needed.",
        "",
        "Rules",
        "- One row per record. A new year, district or office is a new row, never a new column.",
        "- Do not rename tabs or change the grey and green header rows.",
        "- Write fiscal years as 2026-27 and dates as YYYY-MM-DD (for example 2026-12-12).",
        "- Percentages are numbers from 0 to 100, without the % sign.",
        "- Amounts are in Rs. million unless the column name says otherwise (for example amount_lacs, _pkr).",
        "- To add a new district, office or category name, add it to the lists tab first, then use it.",
        "",
        "Never publish the whole workbook: publish only the pub_ tabs (see docs/SHEETS_CONNECTION.md).",
        "The updated_by column and the change_log tab may contain admins' email addresses. They are not in the pub_ tabs and are never published.",
        "",
        f"Schema version: {doc.get('schema_version')}",
    ]
    for i, line in enumerate(text, start=1):
        c = readme.cell(row=i, column=1, value=line)
        if i == 1:
            c.font = Font(bold=True, size=14)
        elif line in ("How it works", "Rules"):
            c.font = Font(bold=True)
    readme.column_dimensions["A"].width = 120

    wb.save(OUT)
    print(f"Wrote {os.path.relpath(OUT, ROOT)}: {len(names)} datasets, {len(wb.sheetnames)} tabs.")


if __name__ == "__main__":
    main()
