# Connecting the Google Sheet

Done once by the Sheet owner. About 20 minutes.

## 1. Create the Sheet

1. Open Google Drive and choose **New > Google Sheets > Blank spreadsheet**. Name it, for example, *WDD Data Portal: admin data*.
2. **File > Import > Upload**, and choose `google-sheet-template.xlsx` from this folder.
3. Choose **Replace spreadsheet** and **Import data**.

Check the import:
- Open `pub_women_bazars`. Row 2 onwards should show the three bazars. If cell A2 shows an error or the raw formula, the next step rewrites it.
- Open `in_budget_totals`. The `fiscal_year` column should show `2025-26`, not a date. If Google turned any of these into dates, select the column, choose **Format > Number > Plain text**, and type the values again.

## 2. Add the Apps Script

1. **Extensions > Apps Script**.
2. Delete what is in `Code.gs`, paste the whole of `docs/appsscript/Code.gs`, and press **Save**.
3. Close the Apps Script tab and reload the Sheet. A **Check data** menu appears.
4. **Check data > Set up the workbook (first time only)**. Google asks you to authorise the script: choose your account, then **Advanced > Go to (project name)**, then **Allow**. The script runs only inside this Sheet. It does not send data anywhere.

Set up rewrites the `pub_` formulas, protects header rows and `pub_` tabs so only you can change them, and installs the trigger that stamps `updated_by`, `updated_on` and the `change_log`.

5. **Check data > Run all checks**. You should see no errors, and warnings only for the known source issues.

## 3. Share with the admins, and keep the Sheet restricted

1. **Share**. Add each admin's Google account by name, with **Editor** access.
2. Under **General access**, keep **Restricted**. Never choose "Anyone with the link".

Only the `pub_` tabs become public in the next step. Restricted access stops anyone else from opening the Sheet itself, including the `in_` tabs, `change_log` and the admins' email addresses.

## 4. Publish only the `pub_` tabs

1. **File > Share > Publish to web**.
2. Under **Link**, open the first menu (it says *Entire document*) and choose **one** tab, for example `pub_women_bazars`. In the second menu choose **Comma-separated values (.csv)**. Choose **Publish** and confirm.
3. Repeat for every `pub_` tab (30 in all, including `pub_settings`). Each time choose the tab by name. **Never publish "Entire document", an `in_` tab, `settings`, `change_log`, `check_results`, `lists` or `_schema`.**
4. Under **Published content and settings**, make sure **Automatically republish when changes are made** is ticked.

To see what is published: open **Publish to web > Published content and settings**. It lists the published tabs.

## 5. Put the addresses into the portal

1. In the Sheet, **Check data > Show portal links**. A box shows each table with its gid (the number that identifies a tab).
2. Open any one published link from step 4. It looks like
   `https://docs.google.com/spreadsheets/d/e/2PACX-1vQ.../pub?gid=123&single=true&output=csv`
   The **published ID** is the part between `/d/e/` and `/pub`, starting with `2PACX-`. It is not the ID in the Sheet's normal address, and it is safe to make public: it can only read what you published.
3. In GitHub, open `config/sources.json` and choose the pencil (Edit).
   - Paste the published ID between the quotes of `"published_id": ""`.
   - Replace the whole `"datasets": { ... }` block with the text from **Show portal links**.
   - **Commit changes**.
4. Run **Actions > Refresh data > Run workflow**. The summary should say "No problems found".

## 6. Check nothing private is public

Do this once now, and again if you ever change publishing:

1. Copy a published link and change the `gid=` number to the gid of an `in_` tab. (Get it from the address bar: open the `in_` tab and look for `#gid=` in the URL.)
2. Open it in a private browser window. It must **fail** (an error or a "not published" page). If it shows data, go to **Publish to web**, choose **Stop publishing**, and publish again tab by tab.
3. Open the Sheet's own address in a private window. It must ask you to sign in or request access.

## Notes

- **Delay.** Google refreshes published CSVs a few minutes after a change, usually within 5 minutes. The portal asks for a fresh copy each time, so nothing else is needed.
- **Adding a column or table** needs a code change: update `schema/datasets.schema.json`, then run `python tools/make_template.py` and `node tools/make_dictionary.mjs`, and add the new tabs to the Sheet. Adding **rows** never needs a code change.
- **Renaming or deleting tabs** breaks the gids. If you rename by mistake, rename back. If a tab is deleted, recreate it and run **Show portal links** again.
- **Moving tabs** around is fine: gids do not change.
