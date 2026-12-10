/**
 * Carpenters Stop – saves every cubicle quotation to Google Drive.
 *
 * The quotation page (through the Vercel function /api/save) sends one PDF per call:
 * the customer quotation or the internal quotation, with the quotation details.
 * This script:
 *   - saves the PDF in  Cubicle Quotations / 2026 / 12 December /  (folders are made when needed)
 *   - replaces the file if the same quotation is saved again, so there are no duplicates
 *   - keeps one row per quotation number in the "Cubicle Quotation Register" Google Sheet
 *
 * Setup (once): Project Settings → Script Properties → add SAVE_KEY (the same secret you put in Vercel).
 * Optional: ROOT_FOLDER_ID (use an existing Drive folder), SHEET_ID (use an existing Sheet).
 * Then Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 */

const HEADERS = ['Quotation No', 'Date', 'Customer', 'Company', 'Phone', 'Email', 'Site',
  'Material', 'Colour', 'Hardware', 'Scope', 'Installation', 'Customer total (Rs.)', 'Internal total (Rs.)',
  'Prepared by', 'Customer PDF', 'Internal PDF', 'Folder', 'Last saved'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    if (!props.getProperty('SAVE_KEY') || d.key !== props.getProperty('SAVE_KEY')) return reply({ ok: false, error: 'Wrong or missing key' });
    if (!d.meta || !d.meta.quoteNo || !d.file || !d.file.base64) return reply({ ok: false, error: 'Missing quotation data' });

    lock.waitLock(30000);                       // the customer and internal PDFs arrive at the same time
    const folder = monthFolder(d.meta.isoDate);
    const name = d.file.name.replace(/[\\/:*?"<>|]/g, '-');
    const old = folder.getFilesByName(name);
    while (old.hasNext()) old.next().setTrashed(true);   // same quotation saved again: keep only the newest
    const blob = Utilities.newBlob(Utilities.base64Decode(d.file.base64), 'application/pdf', name);
    const file = folder.createFile(blob);

    register(d.meta, d.kind, file.getUrl(), folder.getUrl());
    return reply({ ok: true, url: file.getUrl(), folder: folder.getUrl() });
  } catch (err) {
    return reply({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

// a quick check in the browser: opening the web app link shows this
function doGet() {
  return reply({ ok: true, message: 'Carpenters Stop quotation saver is running.' });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function rootFolder() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('ROOT_FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  const f = DriveApp.createFolder('Cubicle Quotations');
  props.setProperty('ROOT_FOLDER_ID', f.getId());
  return f;
}

function child(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function monthFolder(isoDate) {
  const d = isoDate ? new Date(isoDate + 'T00:00:00') : new Date();
  const month = Utilities.formatDate(d, Session.getScriptTimeZone(), 'MM MMMM');   // e.g. "12 December"
  return child(child(rootFolder(), String(d.getFullYear())), month);
}

function sheet() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('SHEET_ID'), ss;
  if (id) ss = SpreadsheetApp.openById(id);
  else {
    ss = SpreadsheetApp.create('Cubicle Quotation Register');
    DriveApp.getFileById(ss.getId()).moveTo(rootFolder());
    props.setProperty('SHEET_ID', ss.getId());
  }
  const sh = ss.getSheets()[0];
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#001052').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}

function register(m, kind, fileUrl, folderUrl) {
  const sh = sheet();
  const last = sh.getLastRow();
  let row = 0;
  if (last > 1) {
    const nos = sh.getRange(2, 1, last - 1, 1).getValues();
    for (let i = 0; i < nos.length; i++) if (nos[i][0] === m.quoteNo) { row = i + 2; break; }
  }
  if (!row) row = last + 1;
  const keep = row <= last ? sh.getRange(row, 1, 1, HEADERS.length).getValues()[0] : [];
  const values = [m.quoteNo, m.isoDate, m.customer, m.company, m.phone, m.email, m.site,
    m.material, m.colour, m.hardware, m.scope, m.installation, m.customerTotal, m.internalTotal, m.preparedBy,
    kind === 'customer' ? fileUrl : (keep[15] || ''),
    kind === 'internal' ? fileUrl : (keep[16] || ''),
    folderUrl, new Date()];
  sh.getRange(row, 1, 1, HEADERS.length).setValues([values]);
  sh.getRange(row, 13, 1, 2).setNumberFormat('#,##0');
}
