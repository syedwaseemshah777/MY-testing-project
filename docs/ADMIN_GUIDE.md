# Admin guide: updating the portal

You update the portal by editing the Google Sheet. You never need to touch GitHub or any code.

## The short version

1. Open the Sheet. Find the tab for what you want to change (for example `in_helpline_yearly`).
2. Change the figure, or add a new row at the bottom.
3. Set **approved** to **Y** for rows that are ready to be public. Use **N** for drafts.
4. **Check data > Run all checks.** Fix anything marked *Error*.
5. Wait. The portal shows the change within about 5 to 15 minutes. Reload the page to see it.

## Which tab to use

| You want to change | Tab |
|---|---|
| A single figure, a date or a description (targets, totals, notes) | `settings` |
| Divisional headquarters | `in_footprint_active_hqs` |
| Posts | `in_positions` |
| Budget | `in_budget_totals`, `in_budget_offices`, `in_budget_law_charges` |
| PSDP | `in_psdp_finance`, `in_psdp_schemes`, `in_psdp_new_schemes` |
| SBBWC | the `in_sbbwc_...` tabs |
| Ombudsperson | `in_ombudsperson_yearly` |
| WEDP | the `in_wedp_...` tabs |
| Endowment fund | `settings` (section `fund`), `in_fund_districts` |
| Helpline 1089 | `in_helpline_yearly`, `in_helpline_categories` |
| Women bazars, hostels, WBIC | `in_women_bazars`, `in_hostels`, `in_wbic_centres` |

`docs/DATA_DICTIONARY.md` lists every column and what it means.

**Never edit** the `pub_` tabs, `lists` (except to add names), `change_log`, `check_results` or hidden tabs. `pub_` tabs fill themselves from the `in_` tabs.

## Rules that keep the portal working

- **One row per record.** A new year is a new row. Never add a new column.
- **Numbers only in number columns.** Type `1250`, not `1,250 cases` or `about 1250`. Commas are fine.
- **Percentages** are numbers from 0 to 100 without the % sign.
- **Fiscal years** are written `2026-27`. **Dates** are written `2026-12-12`.
- **District, office and category names** come from the dropdown. To add a new one, add it at the bottom of the right column in the `lists` tab first.
- **Do not change header rows** (row 1) or rename tabs. They are protected for this reason.
- **No personal information.** The portal shows counts and totals only. Never type a name, phone number, CNIC or address of a beneficiary or case anywhere in the Sheet.

## Partial years

For the helpline, set `months_covered` to the number of months the figure covers (for example `9` for January to September). The portal works out the monthly and daily rates and labels the year "(9m)". When the year is complete, change it to `12`.

## What happens if something is wrong

If an approved row has a problem (text in a number cell, a blank cell, a duplicate year, a name not in the list), the portal **does not use the new figures for that table**. It keeps showing the last good copy, with a note at the top of the page: *"Showing data last updated <date> …"*. Every other table keeps updating normally.

Run **Check data** to see exactly what is wrong. Fix it and the portal picks up the new figures at the next update.

## What Check data messages mean

| Message | What to do |
|---|---|
| *is not a number* | Remove letters, units or symbols from the cell. |
| *is blank in an approved row* | Fill in the cell, or set approved to N until you have the figure. |
| *repeats year "2025" already used in row 4* | Each year appears once. Correct the existing row instead of adding another. |
| *is not in the districts list* | Check the spelling. If it really is a new district, add it to the `lists` tab. |
| *is not in the expected format (write fiscal years as 2026-27)* | Google may have changed it into a date. Format the column as plain text (Format > Number > Plain text) and type it again. |
| *must be a date written as YYYY-MM-DD* | Same as above, for dates. |
| *percentages add up to 99.5, not 100* | Salaried and non-salaried shares of an office must add up to 100. |
| *toolkits are more than selected* | Toolkits cannot be more than trainees selected. Check both figures. |
| **Warning:** *add up to 1,415, but the reported total is 1,410* | The yearly figures and the reported total disagree. The portal shows both. Confirm with the data owner which is right; do not change one just to make them match. |
| **Note:** *is a balancing figure* | Information only. |
| *There are no approved rows without problems* | The whole table is held back. Fix the errors above it. |

## Who changed what

- `updated_by` and `updated_on` fill in automatically when you edit a row. With personal Gmail accounts, Google sometimes does not share the editor's address with the script; the cell then says "unknown". Version history (**File > Version history**) always shows who changed what.
- `change_log` records each edit: when, who, which tab, row and column, old and new value.
- The "Data last updated" date on each portal tab comes from the `last_updated` row for that section in `settings`. It updates automatically when you edit that section's tabs; you can also set it by hand.

## If the portal stops updating

The portal is updated by a free GitHub service. GitHub emails the account owner if a run fails. See [TROUBLESHOOTING.md](TROUBLESHOOTING.md), or ask the account owner to check **Actions** in the GitHub repository. If GitHub has paused the schedule, the owner chooses **Actions > Refresh data > Enable workflow**.

## Future option: a web form instead of the Sheet

If the department later wants admins to enter data through a web form with its own login, it can be added as a "Phase 2" using a free tier of Firebase or Supabase, with real sign-in and per-section permissions. The Sheet would then be replaced by that database, and `config/sources.json` would point at it. This is not built: for now the Google Sheet, shared with named accounts only, is the admin interface.
