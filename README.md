# Smart Shopping India — MVP

A static Next.js starter for an editorial affiliate recommendations site. It includes category filtering, search, sample product records, affiliate disclosures, and a Google Sheets import template.

## Run locally
1. Install Node.js 20+.
2. Extract this folder.
3. Run `npm install`
4. Run `npm run dev`
5. Open http://localhost:3000

## Deploy to Netlify (free tier)
1. Push this folder to a GitHub repository.
2. In Netlify choose **Add new site → Import an existing project**.
3. Connect the repository.
4. Build command: `npm run build`
5. Publish directory: `out`
6. Deploy. Netlify assigns a free `*.netlify.app` address.

## Product database
Import `database/smart-shopping-database.xlsx` into Google Sheets, or import each CSV in `database/`.
Tabs:
- Products: one row per product; only mark `approved` after verifying information and link permissions.
- ContentQueue: generated content and approval workflow.
- Performance: weekly channel and affiliate metrics.
- Settings: brand and workflow defaults.

## Important Amazon compliance gate
This starter contains no live Amazon affiliate links and no scraped product data. Before publishing Special Links on any destination, check your Associates Central account and registered properties. Amazon India currently lists Facebook, Instagram, X/Twitter, YouTube, TikTok and Twitch as accepted social networks; Telegram is not on that list. Obtain written confirmation before using Telegram for Special Links. Amazon also says websites must be owned by the applicant, so confirm whether a free Netlify subdomain qualifies before submitting it as your primary site. Follow the current Operating Agreement, Associates Program Policies, fee schedule, disclosure and Creators API licence and current access requirements. PA-API 5 has been deprecated; use Creators API only after your account meets its eligibility requirements (currently at least 10 qualifying sales in the past 30 days) and access is approved. Until then, use authorised manual product-linking tools such as SiteStripe and enter verified records yourself. Do not copy Amazon prices, images, ratings, reviews or other content unless the relevant programme terms permit it.

The sample products are fictional editorial placeholders and must be replaced with verified products before publication. Never present them as live deals.
