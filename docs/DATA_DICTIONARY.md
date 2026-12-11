# Data dictionary: `data/portal-data.json`

Every figure on the portal comes from this one JSON object. This document lists each field, what it means, and where it is used. The file `sheet-templates/*.csv` holds the same tables in spreadsheet form.

**Conventions**
- `Rs. M` means rupees in millions. Amounts in lacs are named as such.
- A *row list* such as `["Quetta", 315]` is `[label, value]`, in the order shown.
- Fields marked **raw** are entered data. Fields marked **KPI text** are finished display text that should eventually be generated from raw fields (see README section 6).
- The page calculates all percentages, shares and totals itself from the raw fields.

---

## overview (tab: Overview)

| Field | Type | Meaning |
|---|---|---|
| `kpis` | list of `[label, value, note]` | 13 headline cards. **KPI text.** |
| `funnel` | list of `[stage, count]` | WEDP funnel. First row is the total applicants and is the 100% base. **Raw.** |

## footprint (tab: Divisional footprint)

| Field | Type | Meaning |
|---|---|---|
| `total_divisional_hqs` | number | All divisional headquarters (11). |
| `total_districts` | number | All districts in the province (41). |
| `active_hqs` | list of text | Divisional headquarters where the department has a presence (6). Each active headquarters is counted as one district. |

## positions (tab: Number of positions)

| Field | Type | Meaning |
|---|---|---|
| `sanctioned` | number | Total sanctioned posts, BS 1 to 19 (260). The four categories below must add up to this. |
| `categories` | list of `[label, posts]` | Filled and vacant posts by pay scale group. Order matters for colours: filled BS 1 to 15, filled BS 16+, vacant BS 1 to 15, vacant BS 16+. **Raw.** |
| `kpis` | list | 4 cards. **KPI text.** |

## budget (tab: Budget)

| Field | Type | Meaning |
|---|---|---|
| `split_2025_26`, `split_2026_27` | `{salaried, non_salaried}` | Rs. M. Their sum is the year's total budget. **Raw.** |
| `offices` | list of `[office, budget_m, salaried_pct, non_salaried_pct]` | Rs. M and percentage split per office for 2026-27. The two percentages add to 100. **Raw.** |
| `law_charges_unit` | text | Unit for `law_charges` (lacs). |
| `law_charges` | list of `[centres and year, amount]` | Law charges allocation. 0 is shown as "none". **Raw.** |
| `kpis` | list | 4 cards. **KPI text.** |

## psdp (tab: PSDP)

| Field | Type | Meaning |
|---|---|---|
| `total_cost_m` | number | Approved cost of all ongoing schemes, Rs. M. Base for the "Share of cost" view. |
| `top_schemes` | list of `[scheme, cost_m]` | Top 5 schemes plus a final "remaining schemes combined" row (highlighted because it is last). **Raw.** |
| `budget_vs_expenditure` | list of `[label, rs_m]` | Exactly 3 rows in order: allocated, released, actual expenditure. The page computes "released as % of allocation" and "spent as % of released". **Raw.** |
| `new_schemes` | list of `[scheme, cost_m]` | Schemes approved for 2026-27. Shares use the sum of these rows. **Raw.** |
| `kpis` | list | 5 cards. **KPI text.** |

## sbbwc (tab: SBBWC statistics)

### sbbwc.quetta

| Field | Type | Meaning |
|---|---|---|
| `classifications` | list of `[classification, cases]` | Case types 2005 to 2021. The last row is a balancing "Other" row so rows add to the reported total. **Raw.** |
| `eras` | list of `{label, per_year, per_month, per_day}` | Exactly 3 eras: surge, all years, recent. **Raw.** |
| `gbv.categories` | list of `[category, cases]` | GBV caseload 2023 to 2025. **Raw.** |
| `gbv.kpis`, `kpis` | list | Cards. **KPI text.** |

### sbbwc.sibi

| Field | Type | Meaning |
|---|---|---|
| `start_year` | number | First year in `yearly_cases` (2007). |
| `yearly_cases` | list of numbers | Cases per year, one per year from `start_year`. The highest year is highlighted and the last year is shown grey (partial year). **Raw.** |
| `total_cases` | number | Reported total (1,410). Base for the services percentages. |
| `services` | list of `[service, count]` | Counseling, Legal Aid, Shelter. A case can use more than one service, so these do not add to the total. **Raw.** |
| `case_dashboard.categories` | list of `[category, cases]` | Case dashboard, Jan 2024 to Oct 2026. Shares use the sum of these rows. **Raw.** |
| `case_dashboard.kpis`, `kpis` | list | Cards. **KPI text.** |

## ombudsperson (tab: Ombudsperson)

| Field | Type | Meaning |
|---|---|---|
| `yearly` | list of `[year, registered, disposed]` | Workplace harassment cases per year. The page sums these for the cumulative totals and the disposal rate. **Raw.** |
| `kpis` | list | 4 cards. Registered, disposed and pending must agree with the sums of `yearly`. **KPI text.** |

## wedp (tab: WEDP)

| Field | Type | Meaning |
|---|---|---|
| `total_applicants`, `total_selected` | number | Bases for shares (1,237 and 500). |
| `pipeline` | list of `[stage, count]` | Selected, reserve pool, rejected, dropped out. Share of total applicants. **Raw.** |
| `rejections` | list of `[reason, count]` | Reasons for the rejected applicants. The last row is a balancing row. **Raw.** |
| `districts` | list of `{name, applicants, selected, toolkits, incubated}` | Top 8 districts. The table and bars sort by any column. Selection rate is `selected / applicants`. **Raw.** |
| `trades` | list of `[trade, applicants, selected]` | **Raw.** |
| `sectors` | list of `{label, short_name, examples, applicants, selected, seed_grants}` | Exactly 2 sectors: core, then emerging. **Raw.** |
| `age_groups` | list of `[group, applicants, incubation_rate_pct]` | Rate is entered as reported. **Raw.** |
| `toolkit_dispatch` | list of `[period, count, text]` | `text` is shown at the end of the bar. **Raw.** |
| `kpis` | list | 4 cards. **KPI text.** |

## fund (tab: Women Economic Empowerment Fund)

| Field | Type | Meaning |
|---|---|---|
| `first_instalment_date` | `YYYY-MM-DD` | Drives the "First instalment due" card and its countdown. |
| `tranches` | `{both, first_only}` | Beneficiaries by tranche. The sum is the total beneficiaries. **Raw.** |
| `districts` | list of `[district, women]` | Beneficiaries by district. Keep the row named `Other (all)`. The first two rows are shown as named districts in the pie. **Raw.** |
| `allocation` | `{allocated, disbursed, closing_balance}` | Rs. M for 2025-26. **Raw.** |
| `pool` | `{new_budget, carryover}` | Rs. M for 2026-27. Their sum is the available pool. **Raw.** |
| `recovery` | `{women_repaying, instalment_pkr}` | Monthly recovery is `women_repaying * instalment_pkr`, shown in Rs. M. **Raw.** |
| `kpis` | list | 4 cards. The fifth card (first instalment) is built by the page. **KPI text.** |

## helpline (tab: Helpline 1089)

| Field | Type | Meaning |
|---|---|---|
| `years` | list of `{label, cases, per_month, per_day}` | One per year. The latest label includes the months covered, for example `2026 (9m)`. **Raw.** |
| `categories` | list of `[category, cases]` | Cases by category. Sorted largest first. **Raw.** |
| `other_cases` | list of numbers | "Other" category cases per year, in the same order as `years`. **Raw.** |
| `kpis` | list | 4 cards. **KPI text.** |

## women_bazar, hostels, wbic

| Field | Type | Meaning |
|---|---|---|
| `women_bazar.bazars` | list of text | Bazar locations. |
| `women_bazar.shops_per_bazar` | number | Shops at each bazar. |
| `hostels.sites` | list of text | Hostel locations. |
| `hostels.rooms_per_site`, `suites_per_site` | number | Same at each site. |
| `wbic.districts` | list of text | Districts with a Women Business Incubation Centre. |
| `*.kpis` | list | Cards. **KPI text.** |

---

## KPI cards that should be generated, not typed

The portal shows these as finished text. When the data is live they should be computed from the raw fields above so they cannot go out of date:

Overview (all 13), Number of positions (4), Budget (4), PSDP (5), SBBWC Quetta (4), Quetta GBV (3), Sibi (4), Sibi case dashboard (2), Ombudsperson (4), WEDP (4), Fund (4), Helpline (4), Women Bazar (2), Hostels (4).

---

## Appendix: sentences in `index.html` that contain typed figures

These are written directly into the page. Each one needs to be made dynamic, or reviewed whenever the data changes. (Section ids match the tab names: `ov` Overview, `ft` Footprint, `po` Positions, `bu` Budget, `ps` PSDP, `sb` SBBWC, `om` Ombudsperson, `wd` WEDP, `en` Fund, `hl` Helpline, `wz` Women Bazar, `ho` Hostels, `wb` WBIC.)

**ov**
- 2026 covers January to September only.
- From 1,237 applicants to 100 incubated founders.
- Helpline demand is rising fast. 2026 is running at 88.0 cases a month, about 2.2 times the 2025 pace of 39.5.
- WEDP hit its targets. 500 trainees selected and 100 founders incubated. Toolkit delivery stands at 97.8%, with 11 still pending in Awaran.
- Early drop-off is the main risk. 28 of the 34 trainees who dropped out left after Day 1.
- PSDP spending trails releases. Rs. 242.00M has been spent of Rs. 335.54M released for 2025-26, a utilisation rate of 72.13%.
- Endowment recovery starts soon. The first instalments from 187 women are due on 12 December 2026, expected at Rs. 7.667M a month.
- Salaries dominate the budget. They take 83.2% of the Rs. 525.56M for 2026-27, and the five regional SBBWC shelters have no non-salaried funds.

**ft**
- Hostels and the new 2026-27 schemes are placed in Sibi, Loralai and Naseerabad, three of the six active headquarters.

**hl**
- 2026 year to date is 67% above the full 2025 total, after only nine months.
- The "Other" share fell from 45.6% in 2024 to 16.4% in 2026, so more calls now fall into named service categories. Legal Aid reached an all-time high of 246 cases in nine months, and Police and Financial cases both set records.

**wd**
- Of the 288 rejected, 103 were phone-confirmed no-shows and 69 declined during verification.
- Share of the 288 rejections.
- Awaran: 3 toolkits delivered, 11 pending.
- Open actions: complete 11 pending toolkits in Awaran, and reconcile 9 attendance call flags for toolkit recipients.

**ps**
- The top 5 schemes hold Rs. 1,185M, or 64.6% of the Rs. 1,835M total.
- 14 of 15 schemes are actively executing, and 1 scheme is completed.
- Rs. 119.89M across 3 schemes.

**ho**
- Each of the 4 hostels has the same capacity.
- Allotment: under the Balochistan Women Hostels SoPs, 2025.

**po**
- All 260 sanctioned posts are accounted for: 226 filled (86.9%) and 34 vacant (13.1%).

**en**
- Awaran has the most beneficiaries, with 97 (39.3%). "Other" covers all remaining districts.
- 187 women repay Rs. 41,000 a month. Move the slider to see the expected total.
- 60 women are awaiting their second tranche and are not yet in the recoverable group. Projections beyond 6 months multiply the reported monthly figure.

**bu**
- The total budget rises 22.8% to Rs. 525.56M, while salaries take over 83%. The five regional SBBWC shelters operate with zero non-salaried funds.
- Quetta, Sibi and Khuzdar see a Rs. 1 lac reduction in 2026-27. Turbat, Naseerabad and Loralai are unfunded across both fiscal years.
- Per-case honorarium: Rs. 5,000 paid per case.

**sb**
- SBBWC and Shelter Home Quetta, 2005 to 2021.
- Share of 3,229 cases.
- Intake stabilised below 75 cases a year after 2015. One slide quotes 322 cases a year for the surge era and another gives 283.9. The 283.9 figure matches the 61.5% surge share, so it is used here.
- SBBWC Sibi, 2007 to 2024.
- Cases surged between 2010 and 2014, then settled at 63 to 81 a year. The yearly figures shown add up to 1,415, which is 5 more than the reported total of 1,410.
- Share of 1,410 cases.
- Peak years: Counseling 108 (2013), Legal Aid 54 (2022), Shelter 15 (2014 and 2015). The shares add up to more than 100%, so a case can use more than one service.

**om**
- Provincial Ombudsperson Balochistan: workplace harassment cases, 2019 to 2026.
- Peak volume was 39 cases in 2022, and 100% disposal was reached in 5 of the 8 years. Penalties peaked at 6 in 2020.
- The yearly figures add up to the cumulative totals: 181 registered, 176 disposed and 5 pending.

**wz**
- Allotment: the Balochistan Women Shops Allotment Policy, 2025 governs shop allotment.
