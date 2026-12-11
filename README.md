# Women Development Department Data Portal

**Government of Balochistan, Women Development Department**

A public, view-only data portal with 13 tabs: Overview, Divisional footprint, Number of positions, Budget, PSDP, SBBWC statistics, Ombudsperson, WEDP, Women Economic Empowerment Fund, Helpline 1089, Women Bazar, Hostels and WBIC.

Admins update a Google Sheet. The portal reads it and every figure, chart and sentence updates on its own. Nobody edits code or redeploys by hand.

Everything is free: GitHub Pages hosts the site, GitHub Actions keeps a saved copy of the data, and Google Sheets with Apps Script is the admin side. There is no server to run.

## Guides

| Who | Read |
|---|---|
| Setting it up the first time | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), then [docs/SHEETS_CONNECTION.md](docs/SHEETS_CONNECTION.md) |
| Admins who update the figures | [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md) |
| When something goes wrong | [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) |
| Every table and column | [docs/DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md) |

## How it works

```
Google Sheet (restricted to named admins)
  in_<table> tabs      admins type here; approved = Y or N
  pub_<table> tabs     approved rows only (FILTER formula); the only tabs published as CSV
  settings             single figures, texts and "last updated" dates
        │
        │  "Publish to web" CSV, one link per pub_ tab
        ▼
Visitor's browser                                GitHub Actions, every 30 minutes
  1. draws at once from data/snapshot.json          reads the same CSVs, validates them,
  2. reads the live CSVs, validates each one        keeps the last good copy of any bad table,
  3. uses each table that passes; keeps the         commits data/snapshot.json only if it
     saved copy for any that fail, with a note      changed, then redeploys the site
```

- **Compute, never type.** Every KPI card, percentage, total, average, colour and sentence with a number is calculated in `js/build.js` from the tables. The few reported figures and texts that cannot be calculated are entered in the `settings` tab and listed in the data dictionary.
- **One broken table never breaks another.** Each table is checked on its own against `schema/datasets.schema.json`.
- **New rows appear on their own**: a new year, district, office or scheme needs no code change. Colours come from a palette by position.
- **Problems are reported, never fixed silently.** Cross-table checks (posts add up to the sanctioned total, yearly sums match reported totals, budget shares add to 100, and so on) run in the Sheet (**Check data** menu), in the refresh job and in the browser console.

## Features

Year range selectors on time series, district selectors on WEDP and the Fund, financial-year selectors on Budget and PSDP, a searchable and sortable district table, Reset buttons, **Download CSV** on every chart, a shareable address for each tab (for example `#budget`), keyboard-operable tabs and controls, text alternatives for every chart, dark mode, a print layout that prints all tabs, and loading, empty and error messages. No cookies, no tracking and no third-party requests other than the Google Sheet.

## Folder layout

```
index.html                 the page
css/styles.css             all styling, including dark mode and print
js/app.js                  start-up, tabs, addresses, filters, downloads, messages
js/data.js                 loads the snapshot and the live CSVs
js/csv.js                  CSV reading and writing
js/validate.js             checks a table against the schema
js/build.js                tables → every figure and sentence; cross-table checks
js/render.js               figures → charts
vendor/                    third-party libraries (none needed at present)
schema/datasets.schema.json  the 30 tables: columns, types, rules (single source of truth)
config/sources.json        published Sheet ID and the gid of each pub_ tab
data/snapshot.json         last good copy of every table (written by GitHub Actions)
sheet-templates/*.csv      today's figures, one CSV per table (seed data and test fixtures)
google-sheet-template.xlsx the admin workbook to import into Google Sheets
tools/make_template.py     builds the xlsx from the schema and seed data
tools/build_snapshot.mjs   builds data/snapshot.json (used by GitHub Actions)
tools/make_dictionary.mjs  builds docs/DATA_DICTIONARY.md from the schema
tools/serve.mjs            small local web server
docs/appsscript/Code.gs    the Sheet's Check data menu, edit stamps and change log
.github/workflows/         refresh-data.yml, deploy.yml, tests.yml
tests/                     unit tests (node --test) and browser tests (Playwright)
```

## Run it on your computer

The site needs no build step, but browsers will not let a page opened by double-clicking read its data files. Serve the folder instead:

```
npm start
```

and open http://localhost:8000. Any static server works, for example `python -m http.server 8000`.

## Tests

```
npm ci
npx playwright install chromium
npm test
```

- Unit tests check the CSV reader, the validator, every computed figure against the original portal, new rows, broken data and the snapshot builder.
- Browser tests replace the Google Sheet with the CSVs in `sheet-templates/` and check every tab on desktop and phone sizes: no blank charts, no `NaN` or `undefined`, no console errors, fallback to the saved copy with the banner when a table is broken, filters, search, sorting, keyboard tabs, shared links, downloads and chart text alternatives.

GitHub runs the same tests on every push.

## Changing the tables

Rows: never needs code. Columns or new tables: edit `schema/datasets.schema.json`, update `js/build.js` and `js/render.js` if the new data is drawn, then run:

```
python tools/make_template.py
node tools/make_dictionary.mjs
npm run snapshot:seed
npm test
```

If the change is not backward compatible, raise `schema_version` in the schema and in `js/build.js`.

Text from the data is always escaped before it is placed in the page (`esc()` in `js/render.js`). Keep it that way.

## Points to confirm with the data owners

These come from the source slides. The portal does not change any of them: it shows the figures as entered, and **Check data** reports them as warnings or notes.

1. **SBBWC Sibi yearly cases** add up to 1,415, but the reported total is 1,410. The portal shows both.
2. **SBBWC Quetta surge-era average** appears as 322 a year in one slide and 283.9 in another. The Sheet holds 283.9.
3. **Law charges:** confirm whether Rs. 3 lacs and Rs. 2 lacs are per centre or combined for the three centres.
4. **Active divisional headquarters:** 6 (Quetta, Khuzdar, Sibi, Naseerabad, Loralai, Turbat) of 11, and 41 districts. Confirm the list and the totals.
5. **PSDP expenditure:** the slide says 72.13% of released funds; Rs. 242.00M of Rs. 335.54M is 72.12%. The portal shows the calculated 72.12%.
6. **PSDP scheme count:** read as 14 ongoing (5 named plus 9 combined) and 1 completed.
7. **Recovery projection (Endowment Fund):** only the 1, 3 and 6 month totals were reported. Longer periods multiply the monthly instalment.
8. **Age-group incubation rates (WEDP):** the slide does not say what the percentages are divided by, so they are shown as reported.
9. **Derived rows:** "Not itemised (derived)" in WEDP rejections (38) and "Other (derived)" in Quetta classifications (720) are balancing figures.
10. **Reported figures that cannot be recalculated**, for example the +18.4% Quetta GBV intake growth: see the list at the end of the data dictionary.

## Data and security

- The repository is public. It holds no secrets, no API keys and no personal data. The published ID in `config/sources.json` only gives read access to the tabs that were deliberately published.
- Only `pub_` tabs are published. They contain approved counts and totals only. The Sheet itself stays **Restricted** to named admin accounts.
- `updated_by`, `approved`, `note` and the change log never leave the Sheet: `pub_` formulas exclude them, and the validator drops any column not in the schema.
- The department head's approval is needed before the portal address is shared publicly.
