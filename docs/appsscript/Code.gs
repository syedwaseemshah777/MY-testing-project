/**
 * WDD Data Portal - Google Apps Script for the admin workbook.
 *
 * Paste this whole file into Extensions > Apps Script > Code.gs, save, reload the Sheet,
 * then choose Check data > Set up the workbook (first time only). See docs/ADMIN_GUIDE.md.
 *
 * What it does
 *  - Adds a "Check data" menu that lists every problem in plain words, with the tab and row,
 *    in the check_results tab.
 *  - Stamps updated_by and updated_on when a row in settings or an in_ tab is edited,
 *    records the change in change_log, and refreshes that section's last_updated date.
 *  - Set up: protects header rows and the pub_ tabs, rewrites the pub_ FILTER formulas and
 *    installs the edit trigger.
 *  - Shows the gid of every pub_ tab, ready to paste into config/sources.json.
 *
 * The column rules come from the hidden _schema tab, which tools/make_template.py writes from
 * schema/datasets.schema.json. This script never changes a figure: it only reports problems.
 */

var MAX_ROW = 2000;
var META = ['approved', 'updated_by', 'updated_on', 'note'];
var SECTION_TABS = ['footprint', 'positions', 'budget', 'psdp', 'sbbwc', 'ombudsperson', 'wedp', 'fund', 'helpline', 'women_bazar', 'hostels', 'wbic'];

/* ---------------- menu ---------------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Check data')
    .addItem('Run all checks', 'runChecks')
    .addSeparator()
    .addItem('Show portal links (gids for config/sources.json)', 'showPortalLinks')
    .addItem('Set up the workbook (first time only)', 'setupWorkbook')
    .addToUi();
}

/* ---------------- rules from the _schema tab ---------------- */
function readSchema_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName('_schema');
  if (!sh) throw new Error('The hidden _schema tab is missing. Re-import google-sheet-template.xlsx or ask the portal developer.');
  var v = sh.getDataRange().getValues(), h = v.shift(), idx = {};
  h.forEach(function (n, i) { idx[n] = i; });
  var ds = {};
  v.forEach(function (r) {
    var name = r[idx.dataset];
    if (!name) return;
    if (!ds[name]) ds[name] = { name: name, input: r[idx.input_tab], pub: r[idx.published_tab], section: r[idx.section], title: r[idx.title], unique: String(r[idx.unique] || '').split(',').filter(String), minRows: Number(r[idx.min_rows] || 0), cols: [] };
    ds[name].cols.push({ name: r[idx.column], type: r[idx.type], required: r[idx.required] === 'Y', min: r[idx.minimum] === '' ? null : r[idx.minimum], max: r[idx.maximum] === '' ? null : r[idx.maximum], allowed: r[idx.allowed] ? String(r[idx.allowed]).split(',') : null, list: r[idx.list] || null, pattern: r[idx.pattern] || null });
  });
  return ds;
}
function settingsRules_() {
  var sh = SpreadsheetApp.getActive().getSheetByName('_settings_rules'), out = { required: [], numeric: [], date: [] };
  if (!sh) return out;
  sh.getDataRange().getValues().slice(1).forEach(function (r) { if (out[r[0]]) out[r[0]].push(r[1]); });
  return out;
}
function lists_() {
  var sh = SpreadsheetApp.getActive().getSheetByName('lists'), out = {};
  if (!sh) return out;
  var v = sh.getDataRange().getValues(), h = v.shift();
  h.forEach(function (n, i) { out[n] = v.map(function (r) { return String(r[i]).trim(); }).filter(String).map(function (s) { return s.toLowerCase(); }); });
  return out;
}

/** Rows of an input tab as objects, with their sheet row number. Fully blank rows are skipped. */
function inputRows_(d) {
  var sh = SpreadsheetApp.getActive().getSheetByName(d.input);
  if (!sh) return null;
  var v = sh.getDataRange().getValues(), h = v.shift().map(function (x) { return String(x).trim(); });
  var out = [];
  v.forEach(function (r, i) {
    if (!r.some(function (c) { return String(c).trim() !== ''; })) return;
    var o = { _row: i + 2 };
    h.forEach(function (n, j) { o[n] = r[j]; });
    out.push(o);
  });
  return { header: h, rows: out };
}
function toNum_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  var s = String(v === null || v === undefined ? '' : v).trim().replace(/^rs\.?\s*/i, '').replace(/[,\s%]/g, '');
  if (s === '' || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null;
  return Number(s);
}
function str_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(v === null || v === undefined ? '' : v).trim();
}

/* ---------------- Check data ---------------- */
function runChecks() {
  var ss = SpreadsheetApp.getActive();
  var schema = readSchema_(), lists = lists_(), rules = settingsRules_();
  var out = [];
  var add = function (level, tab, row, msg) { out.push([level, tab, row || '', msg]); };
  var approved = {}; // dataset -> approved rows (typed)

  Object.keys(schema).forEach(function (name) {
    var d = schema[name], data = inputRows_(d);
    if (!data) { add('Error', d.input, '', 'This tab is missing. Do not rename or delete tabs.'); return; }
    d.cols.concat(META.map(function (m) { return { name: m }; })).forEach(function (c) {
      if (data.header.indexOf(c.name) < 0) add('Error', d.input, 1, 'The header "' + c.name + '" is missing or has been renamed. Put it back exactly as "' + c.name + '".');
    });
    var keep = [], seen = {};
    data.rows.forEach(function (r) {
      var ap = str_(r.approved).toUpperCase();
      if (ap !== 'Y' && ap !== 'N') { add('Error', d.input, r._row, 'The approved cell must be Y or N. Rows without Y are not published.'); return; }
      if (ap !== 'Y') return;
      var o = {}, bad = false;
      d.cols.forEach(function (c) {
        var raw = r[c.name], s = str_(raw);
        if (s === '') {
          if (c.required && !(c.type === 'string' && name === 'settings' && c.name === 'value')) { add('Error', d.input, r._row, 'Column "' + c.name + '" is blank in an approved row. Fill it in or set approved to N.'); bad = true; }
          o[c.name] = c.type === 'string' ? '' : null; return;
        }
        if (c.type === 'integer' || c.type === 'number') {
          var n = toNum_(raw);
          if (n === null) { add('Error', d.input, r._row, 'Column "' + c.name + '": "' + s + '" is not a number. Type digits only, for example 1250 or 12.5. Until this is fixed the portal keeps showing the last good value.'); bad = true; return; }
          if (c.type === 'integer' && Math.floor(n) !== n) { add('Error', d.input, r._row, 'Column "' + c.name + '": ' + n + ' should be a whole number.'); bad = true; }
          if (c.min !== null && n < Number(c.min)) { add('Error', d.input, r._row, 'Column "' + c.name + '": ' + n + ' is below the lowest allowed value, ' + c.min + '.'); bad = true; }
          if (c.max !== null && n > Number(c.max)) { add('Error', d.input, r._row, 'Column "' + c.name + '": ' + n + ' is above the highest allowed value, ' + c.max + '.'); bad = true; }
          o[c.name] = n;
        } else {
          if (c.allowed && c.allowed.indexOf(s) < 0) { add('Error', d.input, r._row, 'Column "' + c.name + '": "' + s + '" is not allowed. Use one of: ' + c.allowed.join(', ') + '.'); bad = true; }
          if (c.pattern && !(new RegExp(c.pattern)).test(s)) { add('Error', d.input, r._row, 'Column "' + c.name + '": "' + s + '" is not in the expected format' + (c.pattern.indexOf('{4}-[0-9]{2}') >= 0 ? ' (write fiscal years as 2026-27). If Google Sheets turned it into a date, format the column as plain text and type it again.' : '.')); bad = true; }
          if (c.list && lists[c.list] && lists[c.list].indexOf(s.toLowerCase()) < 0) { add('Error', d.input, r._row, 'Column "' + c.name + '": "' + s + '" is not in the ' + c.list + ' list. Check the spelling, or add the name to the lists tab first.'); bad = true; }
          o[c.name] = s;
        }
      });
      if (d.unique.length) {
        var k = d.unique.map(function (u) { return String(o[u]).toLowerCase(); }).join(' | ');
        if (seen[k]) { add('Error', d.input, r._row, 'This row repeats ' + d.unique.join(' and ') + ' "' + d.unique.map(function (u) { return o[u]; }).join(', ') + '" already used in row ' + seen[k] + '. Keep one row and set the other to N or delete it.'); bad = true; }
        else seen[k] = r._row;
      }
      o._row = r._row;
      if (!bad) keep.push(o);
    });
    if (keep.length < d.minRows) add('Error', d.input, '', 'There are no approved rows without problems, so the portal will keep showing its last good copy of "' + d.title + '".');
    approved[name] = keep;
    var pub = ss.getSheetByName(d.pub);
    if (!pub) add('Error', d.pub, '', 'This published tab is missing. Run Check data > Set up the workbook.');
    else if (/#(REF|NAME|ERROR|VALUE)/.test(String(pub.getRange('A2').getDisplayValue()))) add('Error', d.pub, 2, 'The FILTER formula shows an error. Run Check data > Set up the workbook to rewrite it.');
  });

  // settings: required, numeric and date keys
  var S = {};
  (approved.settings || []).forEach(function (r) { S[r.section + '.' + r.key] = { v: r.value, row: r._row }; });
  rules.required.forEach(function (k) { if (!S[k] || S[k].v === '') add('Error', 'settings', '', 'The setting "' + k + '" is missing or not approved.'); });
  Object.keys(S).forEach(function (k) {
    if (rules.numeric.indexOf(k) >= 0 && S[k].v !== '' && toNum_(S[k].v) === null) add('Error', 'settings', S[k].row, 'The value of "' + k + '" must be a number.');
    var isDateKey = rules.date.some(function (p) { return p.indexOf('*.') === 0 ? k.slice(-(p.length - 1)) === p.slice(1) : p === k; });
    if (isDateKey && !/^\d{4}-\d{2}-\d{2}$/.test(S[k].v)) add('Error', 'settings', S[k].row, 'The value of "' + k + '" must be a date written as YYYY-MM-DD, for example 2026-12-12. If Google Sheets shows it as a date, format the cell as plain text and type it again.');
  });
  var SN = function (k) { return S[k] ? toNum_(S[k].v) : null; };
  var sum = function (rows, c) { return (rows || []).reduce(function (a, r) { return a + (Number(r[c]) || 0); }, 0); };
  var A = approved;

  // cross-table checks (the portal runs the same checks; see js/build.js checks())
  if (A.positions && A.positions.length && SN('positions.sanctioned_total') !== null && sum(A.positions, 'posts') !== SN('positions.sanctioned_total'))
    add('Warning', 'in_positions', '', 'The post categories add up to ' + sum(A.positions, 'posts') + ', but the sanctioned total in settings is ' + SN('positions.sanctioned_total') + '.');
  if (A.ombudsperson_yearly && A.ombudsperson_yearly.length) {
    var rr = SN('ombudsperson.reported_registered'), rd = SN('ombudsperson.reported_disposed');
    if (rr !== null && sum(A.ombudsperson_yearly, 'registered') !== rr) add('Warning', 'in_ombudsperson_yearly', '', 'Yearly registered cases add up to ' + sum(A.ombudsperson_yearly, 'registered') + ', but the reported cumulative total in settings is ' + rr + '.');
    if (rd !== null && sum(A.ombudsperson_yearly, 'disposed') !== rd) add('Warning', 'in_ombudsperson_yearly', '', 'Yearly disposed cases add up to ' + sum(A.ombudsperson_yearly, 'disposed') + ', but the reported cumulative total in settings is ' + rd + '.');
    A.ombudsperson_yearly.forEach(function (r) { if (r.disposed > r.registered) add('Warning', 'in_ombudsperson_yearly', r._row, 'Disposed (' + r.disposed + ') is more than registered (' + r.registered + ') in ' + r.year + '.'); });
  }
  (A.budget_offices || []).forEach(function (o) {
    if (Math.abs(o.salaried_pct + o.non_salaried_pct - 100) > 0.051) add('Error', 'in_budget_offices', o._row, 'Salaried and non-salaried percentages add up to ' + Math.round((o.salaried_pct + o.non_salaried_pct) * 100) / 100 + ', not 100 (' + o.office + ', ' + o.fiscal_year + ').');
  });
  (A.wedp_districts || []).forEach(function (d) {
    if (d.selected > d.applicants) add('Error', 'in_wedp_districts', d._row, d.district + ': selected (' + d.selected + ') is more than applicants (' + d.applicants + ').');
    if (d.toolkits > d.selected) add('Error', 'in_wedp_districts', d._row, d.district + ': toolkits (' + d.toolkits + ') are more than selected (' + d.selected + ').');
  });
  if (A.sbbwc_sibi_yearly && A.sbbwc_sibi_yearly.length && SN('sbbwc.sibi_reported_total') !== null && sum(A.sbbwc_sibi_yearly, 'cases') !== SN('sbbwc.sibi_reported_total'))
    add('Warning', 'in_sbbwc_sibi_yearly', '', 'Sibi yearly cases add up to ' + sum(A.sbbwc_sibi_yearly, 'cases') + ', but the reported total in settings is ' + SN('sbbwc.sibi_reported_total') + '. This is not fixed automatically: please confirm the right figures with the data owner.');
  if (A.helpline_yearly && A.helpline_categories && sum(A.helpline_yearly, 'cases') !== sum(A.helpline_categories, 'cases'))
    add('Warning', 'in_helpline_categories', '', 'Helpline categories add up to ' + sum(A.helpline_categories, 'cases') + ', but yearly cases add up to ' + sum(A.helpline_yearly, 'cases') + '.');
  var fd = A.fund_districts, ben = (SN('fund.women_both_tranches') || 0) + (SN('fund.women_first_tranche_only') || 0);
  if (fd && fd.length && sum(fd, 'women') !== ben) add('Warning', 'in_fund_districts', '', 'Beneficiaries by district add up to ' + sum(fd, 'women') + ', but the tranche figures in settings add up to ' + ben + '.');
  var fn = {}; (A.wedp_funnel || []).forEach(function (r) { fn[r.stage_key] = r.count; });
  if (A.wedp_pipeline && fn.applicants !== undefined && sum(A.wedp_pipeline, 'count') !== fn.applicants) add('Warning', 'in_wedp_pipeline', '', 'Pipeline stages add up to ' + sum(A.wedp_pipeline, 'count') + ', but total applicants in the funnel is ' + fn.applicants + '.');
  if (fn.toolkits > fn.selected) add('Error', 'in_wedp_funnel', '', 'Toolkits provided are more than selected trainees.');

  // known source issues, until a data owner confirms them
  add('Note', 'in_sbbwc_quetta_eras', '', 'The Quetta surge-era average appears as 322 and as 283.9 in different source slides. The portal uses the value entered here.');
  add('Note', 'in_budget_law_charges', '', 'Law charges: unclear whether the amounts are per centre or combined for the three centres.');
  add('Note', 'in_footprint_active_hqs', '', 'Confirm the list of active divisional headquarters and the totals in settings.');
  add('Note', 'in_wedp_age_groups', '', 'Age-group incubation rates have an unclear denominator in the source.');
  (A.wedp_rejections || []).filter(function (r) { return r.derived === 'Y'; }).forEach(function (r) { add('Note', 'in_wedp_rejections', r._row, '"' + r.reason + '" is a balancing figure, not a reported number.'); });
  (A.sbbwc_quetta_types || []).filter(function (r) { return r.derived === 'Y'; }).forEach(function (r) { add('Note', 'in_sbbwc_quetta_types', r._row, '"' + r.classification + '" is a balancing figure, not a reported number.'); });

  // write results
  var res = ss.getSheetByName('check_results') || ss.insertSheet('check_results');
  res.clearContents();
  var when = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  res.getRange(1, 1, 1, 5).setValues([['level', 'tab', 'row', 'message', 'checked_on']]).setFontWeight('bold');
  if (out.length) res.getRange(2, 1, out.length, 5).setValues(out.map(function (r) { return r.concat([when]); }));
  res.setFrozenRows(1);
  res.autoResizeColumn(1); res.autoResizeColumn(2); res.setColumnWidth(4, 700);
  var errors = out.filter(function (r) { return r[0] === 'Error'; }).length, warnings = out.filter(function (r) { return r[0] === 'Warning'; }).length;
  ss.setActiveSheet(res);
  SpreadsheetApp.getUi().alert('Check data finished',
    (errors ? errors + ' error' + (errors > 1 ? 's' : '') + ' must be fixed. ' : 'No errors. ') +
    (warnings ? warnings + ' warning' + (warnings > 1 ? 's' : '') + ' to review with the data owner. ' : '') +
    'Details are in the check_results tab.', SpreadsheetApp.getUi().ButtonSet.OK);
}

/* ---------------- edit stamping and change log ---------------- */
/** Installed by setupWorkbook() as an installable "On edit" trigger. */
function handleEdit(e) {
  if (!e || !e.range) return;
  var sh = e.range.getSheet(), name = sh.getName();
  if (name !== 'settings' && name.indexOf('in_') !== 0) return;
  if (e.range.getRow() < 2 && e.range.getLastRow() < 2) return;
  var header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  var cBy = header.indexOf('updated_by') + 1, cOn = header.indexOf('updated_on') + 1;
  if (!cBy || !cOn) return;
  var first = Math.max(2, e.range.getRow()), last = e.range.getLastRow();
  if (e.range.getColumn() >= cBy && e.range.getLastColumn() <= cOn) return; // the stamp columns themselves
  var who = (e.user && e.user.getEmail && e.user.getEmail()) || Session.getActiveUser().getEmail() || 'unknown (Google did not share the address)';
  var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var n = last - first + 1;
  sh.getRange(first, cBy, n, 1).setValues(Array.apply(null, Array(n)).map(function () { return [who]; }));
  sh.getRange(first, cOn, n, 1).setNumberFormat('@').setValues(Array.apply(null, Array(n)).map(function () { return [today]; }));
  var log = SpreadsheetApp.getActive().getSheetByName('change_log');
  if (log) {
    var single = e.range.getNumRows() === 1 && e.range.getNumColumns() === 1;
    log.appendRow([Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'), who, name,
      first === last ? first : first + '-' + last,
      single ? header[e.range.getColumn() - 1] : header.slice(e.range.getColumn() - 1, e.range.getLastColumn()).join(', '),
      single ? (e.oldValue === undefined ? '' : e.oldValue) : '(several cells)',
      single ? (e.value === undefined ? '' : e.value) : '(several cells)']);
  }
  touchSection_(name, today);
}
/** Sets <section>.last_updated in settings for the section an input tab belongs to. */
function touchSection_(tabName, today) {
  if (tabName === 'settings') return;
  var sch = SpreadsheetApp.getActive().getSheetByName('_schema');
  if (!sch) return;
  var v = sch.getDataRange().getValues(), section = null;
  for (var i = 1; i < v.length; i++) if (v[i][1] === tabName) { section = v[i][3]; break; }
  if (!section || SECTION_TABS.indexOf(section) < 0) return;
  var st = SpreadsheetApp.getActive().getSheetByName('settings'), rows = st.getDataRange().getValues();
  for (var r = 1; r < rows.length; r++) {
    if (rows[r][0] === section && rows[r][1] === 'last_updated') { st.getRange(r + 1, 3).setNumberFormat('@').setValue(today); return; }
  }
}

/* ---------------- set up ---------------- */
function setupWorkbook() {
  var ss = SpreadsheetApp.getActive(), ui = SpreadsheetApp.getUi();
  var schema = readSchema_(), me = Session.getEffectiveUser();
  // 1. edit trigger
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'handleEdit') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('handleEdit').forSpreadsheet(ss).onEdit().create();
  // 2. pub_ formulas, protections and number formats
  Object.keys(schema).forEach(function (name) {
    var d = schema[name], input = ss.getSheetByName(d.input), pub = ss.getSheetByName(d.pub);
    if (!input) return;
    var header = input.getRange(1, 1, 1, input.getLastColumn()).getValues()[0].map(String);
    var apCol = header.indexOf('approved') + 1, nCols = d.cols.length;
    if (!pub) pub = ss.insertSheet(d.pub);
    pub.getRange(1, 1, 1, nCols).setValues([d.cols.map(function (c) { return c.name; })]).setFontWeight('bold');
    var lastL = colLetter_(nCols), apL = colLetter_(apCol);
    pub.getRange('A2').setFormula('=IFERROR(FILTER(\'' + d.input + '\'!A2:' + lastL + MAX_ROW + ',\'' + d.input + '\'!' + apL + '2:' + apL + MAX_ROW + '="Y"),"")');
    protect_(pub.protect().setDescription('Published tab: filled by formula, do not edit'), me);
    protect_(input.getRange(1, 1, 1, input.getLastColumn()).protect().setDescription('Header row: do not change'), me);
    d.cols.forEach(function (c, i) { if (c.type === 'string') input.getRange(2, i + 1, MAX_ROW - 1, 1).setNumberFormat('@'); });
  });
  ['_schema', '_settings_rules', 'change_log', 'check_results'].forEach(function (n) {
    var s = ss.getSheetByName(n);
    if (s) protect_(s.protect().setDescription('Managed by the Check data script'), me);
  });
  ['_schema', '_settings_rules'].forEach(function (n) { var s = ss.getSheetByName(n); if (s) s.hideSheet(); });
  ui.alert('Set up finished', 'Header rows and pub_ tabs are protected, the pub_ formulas are in place and edits will now be stamped and logged.\n\nNext: File > Share > Publish to web, and publish only the pub_ tabs as CSV (see docs/SHEETS_CONNECTION.md). Then use Check data > Show portal links.', ui.ButtonSet.OK);
}
function protect_(p, me) {
  p.addEditor(me);
  p.removeEditors(p.getEditors().filter(function (u) { return u.getEmail() !== me.getEmail(); }));
  if (p.canDomainEdit()) p.setDomainEdit(false);
}
function colLetter_(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

/* ---------------- links for config/sources.json ---------------- */
function showPortalLinks() {
  var ss = SpreadsheetApp.getActive(), schema = readSchema_(), map = {};
  Object.keys(schema).forEach(function (name) { var p = ss.getSheetByName(schema[name].pub); map[name] = { gid: p ? String(p.getSheetId()) : '' }; });
  var json = JSON.stringify(map, null, 2);
  var html = HtmlService.createHtmlOutput(
    '<p style="font:14px Arial">Copy everything in the box and paste it over the <b>"datasets"</b> section of <b>config/sources.json</b> in GitHub. ' +
    'Then paste your published ID (the part after <code>/d/e/</code> in a Publish to web link, ending before <code>/pub</code>) into <b>"published_id"</b>. See docs/SHEETS_CONNECTION.md.</p>' +
    '<textarea style="width:100%;height:330px;font:12px monospace" readonly onclick="this.select()">' + json.replace(/</g, '&lt;') + '</textarea>'
  ).setWidth(620).setHeight(470);
  SpreadsheetApp.getUi().showModalDialog(html, 'Portal links');
}
