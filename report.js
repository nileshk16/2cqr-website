/* The enquiry report: filter by date, sector and whether someone has called; set the sector; mark as contacted; download as an Excel file. */
{
const FIELDS = [['at', 'Arrived', 20], ['contacted_at', 'Contacted', 20], ['contacted_by', 'Contacted by', 26], ['name', 'Name', 24], ['phone', 'Phone', 18], ['email', 'Email', 28], ['remarks', 'Remarks', 60], ['sector', 'Sector', 15], ['page', 'Page', 30]];
const DATES = ['at', 'contacted_at'], SECTORS = ['Library', 'Jewellery', 'Retail', 'Garments', 'Logistics', 'Manufacturing', 'Campus', 'Not given'];
const took = ms => { const m = Math.max(0, Math.round(ms / 6e4)); return m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 1440)} days`; };
const india = t => new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
const dayOf = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/* A small .xlsx writer. Every value is stored as plain text, so nothing a visitor typed can run as a formula. */
const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const [name, text] of files) {
    const n = new TextEncoder().encode(name), d = new TextEncoder().encode(text), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), sum = crc(d);
    const shared = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x5C21, true); v.setUint32(o + 10, sum, true); v.setUint32(o + 14, d.length, true); v.setUint32(o + 18, d.length, true); v.setUint16(o + 22, n.length, true); };
    h.setUint32(0, 0x04034b50, true); shared(h, 4); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); shared(c, 6); c.setUint32(42, at, true);
    parts.push(h, n, d); dir.push(c, n); at += 30 + n.length + d.length;
  }
  const size = dir.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function excel(rows) {
  const x = s => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // the time goes in as a real date, in India time, so Excel can sort and filter it
  const line = (v, i, bold) => `<row r="${i}">${v.map((s, c) => !bold && s && DATES.includes(FIELDS[c][0]) ? `<c r="${String.fromCharCode(65 + c)}${i}" s="3"><v>${(Date.parse(s) + 198e5) / 864e5 + 25569}</v></c>` : `<c r="${String.fromCharCode(65 + c)}${i}" t="inlineStr" s="${bold ? 1 : 2}"><is><t xml:space="preserve">${x(s)}</t></is></c>`).join('')}</row>`;
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006';
  const all = [line(FIELDS.map(f => f[1]), 1, true), ...rows.map((r, i) => line(FIELDS.map(f => String(r[f[0]] ?? '')), i + 2))].join('');
  return zip([
    ['[Content_Types].xml', `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="Enquiries" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${H}<styleSheet xmlns="${M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\-mmm\\-yyyy\\ hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="49" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="164" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ['xl/worksheets/sheet1.xml', `${H}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${FIELDS.map((f, i) => `<col min="${i + 1}" max="${i + 1}" width="${f[2]}" customWidth="1"/>`).join('')}</cols><sheetData>${all}</sheetData><autoFilter ref="A1:I${rows.length + 1}"/></worksheet>`],
  ]);
}

/* Made-up enquiries for the review copy. The real page never uses these. */
const NOW = Date.UTC(2026, 11, 27, 6, 30);
function samples() {
  const who = [['Library', 'RFID for Library', 'Need a self service kiosk and two security gates for our library.'], ['Jewellery', 'Jewellery RFID Smart Tray', 'Please share details of the smart tray for three showrooms.'], ['Retail', 'RFID for Retail', ''], ['Garments', 'RFID for Garments', 'Want to count stock faster in our warehouse.'], ['Logistics', 'RFID for Logistics', 'Need tracking for pallets at two gates.'], ['Manufacturing', 'RFID for Manufacturing', ''], ['Campus', 'RFID based Campus Management System', 'Attendance for 1,200 students.'], ['Not given', 'Home page', 'Please call me about RFID.']], rows = [];
  for (let i = 0; i < 48; i++) {
    const w = who[(i * 5 + (i >> 2)) % 8], at = NOW - i * 1.31 * 864e5 - (i * 37 % 300) * 6e4 - 25 * 6e4, done = i > 2 && i % 9 !== 4;
    rows.push({ id: i + 1, at: new Date(at).toISOString(), name: `Sample Person ${i + 1}`, phone: `+91 90000 ${String(i + 1).padStart(5, '0')}`, email: i % 3 ? `sample${i + 1}@example.com` : '', sector: w[0], page: w[1], remarks: w[2], spam: '', contacted_at: done ? new Date(at + (8 + i * 53 % 190) * 6e4).toISOString() : '', contacted_by: done ? 'sample.team@example.com' : '' });
  }
  rows.splice(3, 0, { ...rows[2], id: 99, name: 'Sample Spam', email: 'spam@example.com', phone: '1234567', remarks: 'Cheap website traffic http://example.com http://example.com http://example.com', spam: 'many links' });
  return rows;
}

window.reportReady = () => {
  const box = document.getElementById('report'); if (!box || box.dataset.on) return; box.dataset.on = 1;
  const f = box.querySelector('form'), say = box.querySelector('[data-count]'), sum = box.querySelector('.sum'), body = box.querySelector('tbody'), dl = box.querySelector('[data-excel]'), sample = 'sample' in box.dataset;
  const made = sample && samples(), clock = () => sample ? NOW : Date.now(), now = clock(); f.to.value = dayOf(now); f.from.value = dayOf(now - 29 * 864e5);
  let rows = [], shown = {}, turn = 0;
  async function show() {
    const mine = ++turn, q = { from: f.from.value, to: f.to.value, sector: f.sector.value, waiting: f.waiting.value, spam: f.spam.checked ? '1' : '' }; dl.disabled = true;
    if (q.from && q.to && q.from > q.to) { rows = []; draw('The From date is after the To date.'); return; }
    let more = false;
    try {
      if (sample) rows = made.filter(r => (!q.from || dayOf(r.at) >= q.from) && (!q.to || dayOf(r.at) <= q.to) && (!q.sector || r.sector === q.sector) && (!q.waiting || !r.contacted_at) && (q.spam || !r.spam));
      else { const a = await fetch('/enquiries/data?' + new URLSearchParams(q)); if (!a.ok || a.redirected) throw a.status; const d = await a.json(); if (mine !== turn) return; ({ rows, more } = d); }
    } catch { if (mine === turn) { rows = []; draw('The enquiries could not be loaded. Reload the page and sign in again.'); } return; }
    shown = q; draw(more ? `The newest ${rows.length} enquiries are shown. Choose fewer days to see the rest.` : '');
  }
  function draw(text) {
    const wait = rows.filter(r => !r.contacted_at && !r.spam).length;
    say.textContent = text || `${rows.length} ${rows.length === 1 ? 'enquiry' : 'enquiries'}, ${wait} not contacted yet`; dl.disabled = !rows.length;
    const n = {}; rows.forEach(r => { n[r.sector] = (n[r.sector] || 0) + 1; });
    sum.replaceChildren(...Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, v]) => el('li', {}, el('b', { textContent: v }), k)));
    body.replaceChildren(...rows.map(line));
  }
  const el = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
  function line(r) {
    const mark = el('button', { type: 'button', className: r.contacted_at ? 'undo' : 'btn', textContent: r.contacted_at ? 'Undo' : 'Mark contacted' });
    mark.setAttribute('aria-label', `${mark.textContent}: ${r.name}`); mark.onclick = () => change(r, { contacted: !r.contacted_at });
    const pick = el('select', {}, ...SECTORS.map(s => el('option', { textContent: s, selected: s === r.sector }))); pick.setAttribute('aria-label', `Sector: ${r.name}`); pick.onchange = () => change(r, { sector: pick.value });
    const state = r.contacted_at ? [el('span', { textContent: `Yes, after ${took(Date.parse(r.contacted_at) - Date.parse(r.at))}`, title: `${india(r.contacted_at)}, ${r.contacted_by}` }), ' ', mark] : r.spam ? ['Suspected spam: ' + r.spam] : [el('span', { className: 'late', textContent: `Waiting ${took(clock() - Date.parse(r.at))}` }), ' ', mark];
    return el('tr', { className: r.spam ? 'spam' : '' }, el('td', { className: 'n', textContent: india(r.at) }), el('td', { className: 'n' }, ...state), el('td', { textContent: r.name }), el('td', { className: 'n' }, el('a', { href: 'tel:' + r.phone.replace(/[^0-9+]/g, ''), textContent: r.phone })), el('td', {}, pick), el('td', { textContent: r.remarks }), el('td', { textContent: r.email }), el('td', { textContent: r.page }));
  }
  async function change(r, what) {
    let row;
    if (sample) row = 'sector' in what ? what : what.contacted ? { contacted_at: new Date(NOW).toISOString(), contacted_by: 'sample.team@example.com' } : { contacted_at: '', contacted_by: '' };
    else try { const a = await fetch('/enquiries/change', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: r.id, ...what }) }); if (!a.ok || a.redirected) throw a.status; row = (await a.json()).row; } catch { draw('That change was not saved. Reload the page and try again.'); return; }
    Object.assign(r, row); draw('');
  }
  f.addEventListener('submit', e => { e.preventDefault(); show(); }); f.addEventListener('change', show);
  dl.addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(excel(rows)); a.download = `2cqr-enquiries${sample ? '-sample' : ''}-${shown.from || 'start'}-to-${shown.to || 'today'}${shown.sector ? '-' + shown.sector.toLowerCase().replace(/ /g, '-') : ''}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
  show();
};
reportReady();
}
