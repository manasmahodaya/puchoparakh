# Parakh

Static Next.js website for Parakh, deployed on Netlify. Product data comes from the Google Sheets master database.

## How products get onto the site

1. Add or edit a product in the **Products** tab of the Google Sheet. New rows start as `research`.
2. Check the product by hand (name, specs and link), then approve it: tap **Approve** on Telegram, or set `approval_status` to `approved`. It needs `editorial_angle`, `intended_buyer` and `special_link`.
3. That's it. The website reads the Products tab, published as CSV (address in `database/sheet-source.txt`), in the visitor's browser on every visit, so approved products appear without a rebuild or a commit.

Only rows with `approval_status = approved` and a name, category and editorial angle are shown. Each build also saves the approved rows to `data/products.json`, so visitors whose browser can't reach Google still see them. `database/products.csv` is only a fallback for builds that can't reach the sheet.

While no product is approved, the homepage shows clearly labelled sample concepts instead.

"Checked <date>" on a product card comes from `last_verified_at`. The automation fills it in only when you approve a product yourself, never through `auto_approve`.

Affiliate links get `rel="sponsored nofollow noopener"` and open in a new tab, with a disclosure under the product grid.

## Local development

```bash
npm install
npm run dev            # http://localhost:3000
npm run sync-products  # rebuild data/products.json from the live sheet (falls back to database/products.csv)
npm run build          # static export to out/
npm test               # checks that only approved, complete products are published (no network)
```

## Deployment (Netlify)

Settings come from `netlify.toml`: build command `npm run build`, publish directory `out`, Node 20.

## Folders

| Folder | Contents |
|---|---|
| `app/` | Homepage, layout and styles |
| `data/` | `products.json` (generated, approved only) and `sample-products.json` |
| `database/` | CSV templates and the Excel workbook for Google Sheets |
| `scripts/` | `sheet-to-json.mjs`: CSV to JSON converter |
| `public/` | Affiliate disclosure and privacy pages |
| `automation/` | `parakh-automation.gs` (Google Apps Script: product checks, Telegram approvals and posts, weekly email) and the n8n plan |
| `test/` | Tests for the CSV-to-JSON publishing rule |

## Approvals

The Apps Script asks you on Telegram to approve each new product. `auto_approve = TRUE` in Settings skips that tap, but only if `manual_approval_required` is `FALSE`. While it is `TRUE` (the default), every product waits for you. Approving a product also queues its Telegram post as approved. After changing the script, paste it into the sheet's Apps Script editor again.

## Rules

- No scraped Amazon data. Every product is entered and checked by hand.
- No prices shown on the site. Link to Amazon to "check price" instead.
- No secrets in this repository. Credentials belong in n8n or Netlify environment settings.
