# Deployment: putting the portal online with GitHub Pages

This is done once, by the person who owns the GitHub account. It takes about 30 minutes. Everything used is free.

You will need:
- a GitHub account (here: `syedwaseemshah777`)
- the Google account that will own the Sheet
- Git on your computer (or use GitHub's web upload)

## 1. Create the repository

1. On GitHub, choose **New repository**.
2. Name: `wdd-data-portal` (any name works; it becomes part of the address).
3. Visibility: **Public**. GitHub Pages is free only for public repositories, so the code and `data/snapshot.json` can be seen by anyone. That is acceptable because they contain only approved counts and totals: no names, no contact details, no keys.
4. Do not add a README, licence or .gitignore (this folder already has them). Choose **Create repository**.

## 2. Upload this folder

In a terminal in this folder:

```
git remote add origin https://github.com/syedwaseemshah777/wdd-data-portal.git
git push -u origin main
```

GitHub asks you to sign in the first time.

## 3. Switch on GitHub Pages

1. In the repository: **Settings > Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open the **Actions** tab. If GitHub asks, choose **I understand my workflows, go ahead and enable them**.
4. Run **Deploy to GitHub Pages** (Actions > Deploy to GitHub Pages > Run workflow), or push any change.
5. When it finishes (about one minute), the address appears on the run and in Settings > Pages:
   `https://syedwaseemshah777.github.io/wdd-data-portal/`

At this point the portal works, using the figures in `data/snapshot.json`.

## 4. Allow the data job to save its work

**Settings > Actions > General > Workflow permissions**: choose **Read and write permissions** and save. The refresh job needs this to commit `data/snapshot.json`. (Each workflow file also states the narrowest permissions it needs.)

## 5. Connect the Google Sheet

Follow [SHEETS_CONNECTION.md](SHEETS_CONNECTION.md). In short: import `google-sheet-template.xlsx` into Google Sheets, add the Apps Script, publish only the `pub_` tabs, then put the published ID and gids into `config/sources.json` and commit.

## 6. Check it works

1. **Actions > Refresh data > Run workflow.** The run should be green, and the job summary should say "No problems found" (warnings about known source issues are expected).
2. Open the portal. Under the title it should say "Live figures from the department's published data".
3. In the Sheet, change a value in an `in_` tab that is approved, for example `in_women_bazars` shops, and wait. The portal page reads the Sheet directly when it is opened, so a reload shows the change once Google has republished it (usually within 5 minutes). The saved copy in the repository is updated by the next scheduled run (within 30 minutes, sometimes later: GitHub runs scheduled jobs on a best-effort basis).
4. Change it back.

## How updates reach the site

```
Admin edits in_ tab, sets approved = Y
        │
        ▼
pub_ tab (FILTER formula) ── Google "Publish to web" CSV (Google refreshes it about every 5 minutes)
        │                                   │
        │                                   ▼
        │                    Visitors' browsers read it directly when the page opens,
        │                    validate it, and use it if it passes.
        ▼
GitHub Actions "Refresh data" (every 30 minutes) reads the same CSVs, validates them,
and commits data/snapshot.json only when something changed. Then it redeploys the site.
The snapshot is what visitors see first, and what they keep seeing if the Sheet cannot be read.
```

## Keeping the schedule alive

GitHub switches off scheduled workflows in a public repository after **60 days without any commit**. Two things prevent this:
- The refresh job commits whenever data changes.
- On the 1st of every month it writes `data/heartbeat.txt` and commits it, even if nothing else changed.

If the schedule is ever switched off anyway, GitHub emails the repository owner and shows a banner in the Actions tab. To restart it: **Actions > Refresh data > Enable workflow**, then **Run workflow**.

## Notifications

GitHub emails the repository owner when a workflow fails. Check **Settings > Notifications > Actions** (in your personal GitHub settings) is set to send emails for failed workflows.

## Using your own domain later

If the department later wants an address such as `data.<department-domain>`: add the domain in **Settings > Pages > Custom domain**, and ask the department's IT focal person to add a CNAME record pointing to `syedwaseemshah777.github.io`. Tick **Enforce HTTPS** once it is available. No code changes are needed: all paths in the site are relative.

## Updating the code

Any push to `main` redeploys the site. Run the tests first (see the README).
