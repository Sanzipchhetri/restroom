# Saving every quotation to Google Drive

When a sales person sends a quotation (**Customer quotation (PDF)**, **Print internal quotation**, **WhatsApp** or **email**),
the page makes **both PDFs**, the customer letter and the internal quotation, and saves them to Google Drive:

```
My Drive / Cubicle Quotations / 2026 / 12 December /
    CSQ-261210-H6ZM - Niresh Bohara - Customer.pdf
    CSQ-261210-H6ZM - Niresh Bohara - Internal.pdf
My Drive / Cubicle Quotations / Cubicle Quotation Register   (Google Sheet, one row per quotation)
```

If the same quotation is sent again after a change, its two files are replaced and its row in the Sheet is updated,
so there are no duplicates. Under the buttons the page shows **✓ Saved to Google Drive**, or the reason it failed,
with a **Try again** button.

How it works: page → `/api/save` (Vercel function, holds the secret key) → Google Apps Script (runs as your
Google account) → Google Drive and Sheet.

---

## Part 1: Google Apps Script (about 10 minutes, once)

Use the Google account whose Drive should hold the quotations.

1. Go to **script.google.com** and click **New project**. Name it `Cubicle quotation saver`.
2. Delete what is in `Code.gs` and paste in everything from **`google-apps-script/Code.gs`** in this folder. Click **Save**.
3. Click **Project Settings** (gear icon):
   - Set **Time zone** to `(GMT+05:45) Kathmandu`.
   - Under **Script Properties** click **Add script property**:
     - Property: `SAVE_KEY`
     - Value: a long secret that you make up, such as 30 random letters and numbers. Keep it; you need it again in Part 2.
   - Optional: to use a Drive folder you already have, add `ROOT_FOLDER_ID`. The folder ID is the last part of the folder's link.
     Without it, a folder called **Cubicle Quotations** is created the first time.
4. Click **Deploy → New deployment**, then click the gear next to "Select type" and choose **Web app**:
   - Description: `v1`
   - Execute as: **Me**
   - Who has access: **Anyone**. This is safe because nothing is saved without the secret key.
   - Click **Deploy**, then **Authorize access** and choose your account.
     Google shows "Google hasn't verified this app", because it is your own script. Click **Advanced → Go to Cubicle quotation saver**, then **Allow**.
5. Copy the **Web app URL**. It ends in `/exec`.
6. Check it: open that URL in the browser. It should say `Carpenters Stop quotation saver is running.`

## Part 2: Vercel

Upload this folder to Vercel, either from GitHub or with the Vercel CLI (`npx vercel` and then `npx vercel --prod`, run in this folder).
The file `.vercelignore` keeps the rate sheet (`Cubicle Rates.xlsx`), `letterhead.png`, this guide and the Apps Script folder off the website.
Only `index.html`, `logo.png` and `api/save.js` go online.

In Vercel: **Project → Settings → Environment Variables**. Add these two for **Production** (and Preview if you use it):

| Name | Value |
|---|---|
| `APPS_SCRIPT_URL` | the Web app URL from Part 1, step 5 |
| `SAVE_KEY` | the same secret as in Part 1, step 3 |

Then **Deployments → ⋯ → Redeploy**, so the function picks them up.

## Part 3: Test

1. Open your Vercel site, make a quotation, and fill in the customer name and phone.
2. Click **Customer quotation (PDF)** and close the print window.
3. Under the buttons you should see **✓ Saved to Google Drive · open folder** after a few seconds.
4. In Google Drive, open **Cubicle Quotations**. You should see the two PDFs in this month's folder and a new row in **Cubicle Quotation Register**.

## If something goes wrong

| Message under the buttons | What to do |
|---|---|
| `Google Drive saving is not set up on the server` | The two Environment Variables are missing in Vercel, or you didn't redeploy after adding them. |
| `Wrong or missing key` | `SAVE_KEY` in Vercel and in the Apps Script's Script Properties are not exactly the same. |
| `Unexpected reply from Google` | Check the Web app URL, and that "Who has access" is **Anyone**. |
| `could not load the PDF maker` | The computer has no internet, or a firewall blocks `cdn.jsdelivr.net`. |

## Changing the Apps Script later

Edit the code, then **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**.
The Web app URL stays the same, so nothing needs to change in Vercel.

## Turning saving off

In `index.html`, find `driveSave: { enabled: true, ... }` in `CONFIG` and set it to `enabled: false`.
