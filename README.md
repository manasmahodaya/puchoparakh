# Smart Shopping India

Static Next.js website for Smart Shopping India, deployed on Netlify. Product data comes from the Google Sheets master database.

## How products get onto the site

1. Add or edit a product in the **Products** tab of the Google Sheet. New rows start as `research`.
2. When a product is verified (name, specs and link checked by hand), set `approval_status` to `approved` and fill in `editorial_angle`, `intended_buyer` and `special_link`.
3. Download the Products tab as CSV (**File → Download → Comma-separated values**) and save it over `database/products.csv`.
4. Commit and push. Netlify rebuilds, and `npm run build` converts the CSV into `data/products.json`, publishing **only approved rows**.

While no product is approved, the homepage shows clearly labelled sample concepts instead.

Affiliate links get `rel="sponsored nofollow noopener"` and open in a new tab, with a disclosure under the product grid.

## Local development

```bash
npm install
npm run dev            # http://localhost:3000
npm run sync-products  # rebuild data/products.json from database/products.csv
npm run build          # static export to out/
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
| `automation/` | n8n workflow plan (phase 2) |

## Rules

- No scraped Amazon data. Every product is entered and checked by hand.
- No prices shown on the site. Link to Amazon to "check price" instead.
- No secrets in this repository. Credentials belong in n8n or Netlify environment settings.
