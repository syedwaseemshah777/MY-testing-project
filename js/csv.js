/*
 * CSV reading, shared by the browser and the Node tools.
 * Handles quoted fields (including commas, quotes and line breaks inside quotes), CRLF or LF line
 * endings, a byte-order mark, blank lines and semicolon-separated files.
 */

/** Parse CSV text into { header: string[], rows: object[] }. Values stay as trimmed strings. */
export function parseCSV(text) {
  let t = String(text ?? '');
  if (t.charCodeAt(0) === 0xfeff) t = t.slice(1);
  const firstLine = t.split(/\r?\n/, 1)[0] || '';
  const delim = !firstLine.includes(',') && firstLine.includes(';') ? ';' : ',';
  const table = [];
  let row = [], val = '', quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c === '"') {
        if (t[i + 1] === '"') { val += '"'; i++; } else quoted = false;
      } else val += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(val); val = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(val); table.push(row); row = []; val = '';
    } else val += c;
  }
  if (val !== '' || row.length) { row.push(val); table.push(row); }
  const nonBlank = table.filter(r => r.some(v => v.trim() !== ''));
  if (!nonBlank.length) return { header: [], rows: [] };
  const header = nonBlank.shift().map(h => h.trim().toLowerCase().replace(/\s+/g, '_'));
  const rows = nonBlank.map(r => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])));
  return { header, rows };
}

/** Turn a cell such as "1,237", " 45 % " or "Rs. 300" into a number. Returns null when it is not a number. */
export function toNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v ?? '').trim().replace(/^rs\.?\s*/i, '').replace(/[,\s%]/g, '');
  if (s === '' || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Turn rows (objects) into CSV text, for the Download CSV buttons. */
export function toCSV(rows, columns) {
  const cols = columns || (rows[0] ? Object.keys(rows[0]) : []);
  const cell = v => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [cols.map(cell).join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(','))].join('\r\n') + '\r\n';
}
