// Vercel function: POST /api/save
// The quotation page sends one PDF with the quotation details. This adds the secret key and passes it on
// to the Google Apps Script, which saves it to Google Drive. The key and the script link live in Vercel's
// Environment Variables (APPS_SCRIPT_URL, SAVE_KEY), never in the page.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Use POST' });
  const url = process.env.APPS_SCRIPT_URL, key = process.env.SAVE_KEY;
  if (!url || !key) return res.status(500).json({ ok: false, error: 'Google Drive saving is not set up on the server' });

  let body = req.body;
  try { if (typeof body === 'string') body = JSON.parse(body); } catch { body = null; }
  if (!body || !body.meta || !body.file || typeof body.file.base64 !== 'string')
    return res.status(400).json({ ok: false, error: 'Missing quotation data' });
  if (!/^CSQ-\d{6}-[A-Z0-9]{4}$/.test(String(body.meta.quoteNo)))
    return res.status(400).json({ ok: false, error: 'Not a quotation number' });

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // plain text: Apps Script reads it as-is
      body: JSON.stringify({ ...body, key }),
      redirect: 'follow'
    });
    const text = await r.text();
    let out;
    try { out = JSON.parse(text); } catch { out = { ok: false, error: 'Unexpected reply from Google (check the Apps Script deployment)' }; }
    return res.status(out.ok ? 200 : 502).json(out);
  } catch (err) {
    return res.status(502).json({ ok: false, error: 'Could not reach Google: ' + err.message });
  }
};
