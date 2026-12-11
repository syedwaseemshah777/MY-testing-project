# Women Development Department Data Portal: developer hand-off

**Government of Balochistan, Women Development Department**
Prepared by: Waseem Shah
Date: 11 December 2026
Contact: [add phone / email here]

---

## 1. What this is and what I need

This is a working dashboard for the department. It has 13 tabs: Overview, Divisional footprint, Number of positions, Budget, PSDP, SBBWC statistics, Ombudsperson, WEDP, Women Economic Empowerment Fund, Helpline 1089, Women Bazar, Hostels and WBIC.

Today every figure comes from one fixed file, `data/portal-data.json`. The department's real data sits in Google Sheets and in PDF reports, and it changes over time.

**What I need from you:** connect the portal to the department's data, so that when the source data changes, the dashboard changes without anyone editing code.

The page, styling and charts are built. The remaining work is the data feed (section 5).

## 2. What is in this folder

```
index.html                 The page structure (tabs, headings, empty chart containers)
css/styles.css             All styling, including dark mode
js/app.js                  Draws every chart from the data. One block per tab.
data/portal-data.json      ALL the figures. This is the file to replace or generate.
sheet-templates/*.csv      One CSV per table, with the exact column names and today's values
docs/DATA_DICTIONARY.md    Every field in portal-data.json: meaning, unit, which chart uses it
README.md                  This file
```

There is no build step, no framework and no package to install. It is plain HTML, CSS and JavaScript.

## 3. Run it on your computer

Browsers block a page from reading local files, so double-clicking `index.html` will show a "data could not be loaded" message. Run a small web server in this folder instead:

```
python3 -m http.server 8000
```

Then open http://localhost:8000. (Any static server works, for example VS Code Live Server.)

To publish as a test, drag this whole folder onto Netlify (Add new site, Deploy manually).

## 4. How the page works

1. `index.html` loads and `js/app.js` runs.
2. `app.js` fetches the address in `DATA_URL` (top of the file, currently `data/portal-data.json`).
3. `render(D)` fills each tab from that data. Percentages, shares and totals are calculated in the code from the raw numbers.

To use a live source, change `DATA_URL` to an endpoint that returns JSON in the same structure. Nothing else in the code needs to change.

## 5. The data feed (the actual task)

The source data is in Google Sheets (and some PDFs that have not been entered yet). Any one of these approaches is acceptable. Please tell me which you recommend and why.

**A. Google Sheets as the source (preferred for now)**
- One tab per table. Column names in `sheet-templates/*.csv` are the proposed headers.
- A small job (Google Apps Script, or a script on a schedule) reads the tabs and produces JSON in the structure in `docs/DATA_DICTIONARY.md`, served from a URL the portal can fetch.
- Please advise whether "Publish to web" CSV links are acceptable or whether access must be restricted, since published links are readable by anyone.

**B. A database with an API**, if the department prefers this.

**C. A scheduled job that rewrites `data/portal-data.json`** on the hosting every few minutes or hours. This is the simplest and needs no API.

### Acceptance checks

- Changing a number in the source changes the matching chart after a refresh, within an agreed time (suggest 5 to 15 minutes).
- Adding a new year or district row appears on the dashboard without editing code.
- The JSON produced matches `docs/DATA_DICTIONARY.md` exactly. Missing or wrong data shows a clear message and does not break the other tabs.
- No personal data is in the feed. Only totals and counts are shown.
- The portal still loads quickly on a mobile connection.

## 6. Known gaps in the current code (please read)

1. **KPI cards are typed text.** Cards such as `["Posts filled", "226 of 260", "86.9% of sanctioned"]` are stored as finished text in the JSON. They should be generated from the underlying tables so they cannot disagree with the charts. The list of cards is in the data dictionary.
2. **Some sentences in `index.html` contain figures.** For example notes such as "The top 5 schemes hold Rs. 1,835M". They are listed in the appendix of `docs/DATA_DICTIONARY.md`. Each one needs to become dynamic or be reviewed whenever the data changes.
3. **Some labels in `app.js` are fixed**, for example the recovery slider's month labels and which bars are highlighted. They are marked with comments.
4. **Colours** are set by position in `app.js` (for example, the latest year is red). If rows are added in a different order, the colours may need adjusting.
5. Text from the data is escaped before it is placed in the page (`esc()` in `app.js`). Please keep that when changing the code.

## 7. Hosting and domain

- It is a static site, so any static host works (Netlify, the department's web server, or similar).
- Preferred address: a subdomain of the department site, for example `data.<department-domain>`, over HTTPS. The department's IT focal person must approve the address.
- If the data endpoint is on a different domain from the page, it needs to allow cross-origin requests (CORS).
- `app.js` fetches the data with caching switched off, so updates show on refresh.

## 8. Points to confirm with the data owners before the portal goes public

These are places where the source slides disagreed with themselves, or where the portal makes an assumption that needs a data owner's confirmation.

1. **SBBWC Sibi yearly cases** add up to 1,415 but the reported total is 1,410.
2. **SBBWC Quetta surge-era average** appears as 322 a year in one slide and 283.9 in another. The portal uses 283.9.
3. **Law charges:** confirm whether the Rs. 3 lacs and Rs. 2 lacs are per centre or the combined amount for the three centres.
4. **Active divisional headquarters:** the portal lists 6 active headquarters (Quetta, Khuzdar, Sibi, Naseerabad, Loralai, Turbat) out of 11 divisions and 41 districts. Confirm the list.
5. **Recovery slider (Endowment Fund):** only the 1, 3 and 6 month totals were reported. Longer periods multiply the monthly figure of Rs. 7.667M.
6. **PSDP scheme count:** the slides say "14 ongoing" and "14 of 15 executing". The portal reads this as 15 schemes in total, 1 completed.
7. **Age-group incubation rates (WEDP):** the slide does not say what the percentages are divided by, so they are shown exactly as reported.
8. **Derived rows:** "Not itemised (derived)" in WEDP rejections (38) and "Other (derived)" in Quetta classifications (720) are balancing figures, not reported numbers.
9. **Sibi "Categories with data":** shows 6 of 13, with 7 categories blank in the source.
10. **Reported growth figure:** the +18.4% three-year intake growth (Quetta GBV caseload) is shown as reported and cannot be recalculated from the data given.

## 9. Data and security

- Everything in the feed becomes visible to anyone who opens the portal. Only publish figures approved for release.
- The department head's approval is needed before the portal is made public.
- The figures in this package were taken from departmental slides and reports and are shown as reported in those documents.
