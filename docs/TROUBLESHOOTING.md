# Troubleshooting

## The portal shows "Showing data last updated …"

One or more tables could not be read or did not pass the checks, so the last good copy is shown for them.

1. In the Sheet, run **Check data > Run all checks** and fix every *Error*.
2. If there are no errors: open the browser console (F12 > Console) on the portal. A line "Live data not used for:" names each table and the reason.
3. *"the link returned a web page, not CSV"*: that `pub_` tab is not published, or was unpublished. Publish it again (see SHEETS_CONNECTION.md step 4).
4. *"the Sheet answered 404"* or *400*: the gid or published ID in `config/sources.json` is wrong, or the tab was deleted. Run **Check data > Show portal links** and compare.
5. *"took too long"*: Google was slow. It usually clears on its own.

## A change in the Sheet does not show on the portal

- Is **approved** set to **Y** on that row?
- Does the `pub_` tab show the row? If not, the FILTER formula is broken: run **Check data > Set up the workbook**.
- Has it been at least 5 minutes? Google republishes CSVs with a delay.
- Reload the page. On a phone, close the tab and open it again.
- Is **Automatically republish when changes are made** ticked in **File > Share > Publish to web > Published content and settings**?

## The GitHub "Refresh data" run is red

Open the run and read the job summary. It lists each problem by table.
- *"could not be read"*: see the 404 and web-page items above.
- *"N problems … Kept the last good copy"*: the Sheet has data errors. Run **Check data** in the Sheet.
- A failure in the **push** step: check **Settings > Actions > General > Workflow permissions** is **Read and write**.

A red run is deliberate: bad data is held back and the failure makes it visible. The portal keeps working with the last good data.

## The schedule stopped running

GitHub pauses scheduled workflows after 60 days without commits. The monthly heartbeat should prevent this. If it happens: **Actions > Refresh data > Enable workflow**, then **Run workflow**.

Scheduled runs can start late, sometimes by more than 15 minutes, when GitHub is busy. Visitors' browsers read the Sheet directly, so they still see changes promptly.

## The site does not update after a code change

Open **Actions > Deploy to GitHub Pages**. If it failed, open it and read the error. **Settings > Pages > Source** must be **GitHub Actions**.

## The page is blank or says "The data could not be loaded"

- If you opened `index.html` by double-clicking it: browsers do not allow a page opened from a file to read other files. Run `npm start` (or `python -m http.server 8000`) in the folder and open http://localhost:8000.
- On the live site: check `data/snapshot.json` exists in the repository and is valid. Run **Refresh data** to rebuild it.

## Numbers look wrong

Every figure is calculated from the tables. Download the table behind any chart with its **Download CSV** button and compare with the Sheet. If the source figures disagree with each other (for example the Sibi total), the portal shows both and **Check data** shows a warning; the data owner must decide which is right.

## Google turned "2025-26" into a date

Select the column, **Format > Number > Plain text**, and type the values again. **Check data > Set up the workbook** also formats text columns as plain text.

## For developers

- Run the tests: `npm ci`, `npx playwright install chromium`, `npm test`.
- Build the snapshot from the seed CSVs: `npm run snapshot:seed`. From the live Sheet: `npm run snapshot`.
- Serve locally: `npm start`, then open http://localhost:8000.
