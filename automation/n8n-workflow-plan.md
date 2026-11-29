# n8n workflow blueprint (Phase 2)

## Workflow 1 — Product intake
Trigger: Google Sheets row created/updated.
1. Read product row.
2. Validate required fields: product_id, product_name, category, source_url, factual_notes, approval_status.
3. If approval_status != `approved`, stop.
4. Send approved factual notes to the AI content step.
5. Save outputs to ContentQueue as `draft`.

## Workflow 2 — Content approval
Trigger: manual schedule or row update.
1. Read ContentQueue rows where status=`ready_for_review`.
2. Send an approval notification to the operator.
3. Only after operator changes status to `approved`, continue.
4. Check disclosure text and destination-specific compliance flags.
5. Publish only to destinations whose use has been reviewed and authorised.
6. Record published_at and post_url.

## Workflow 3 — Link and offer audit
Daily schedule.
1. Read active product rows.
2. Check only permitted link metadata and manually verified offer expiry.
3. Flag expired/uncertain records for review; do not automatically claim a discount.
4. Never scrape Amazon pages or extract restricted content.

## Workflow 4 — Weekly performance
Weekly schedule.
1. Import permitted performance data from Associates Central reports.
2. Aggregate clicks, ordered items, shipped items and fees by product/campaign.
3. Write weekly metrics to Performance.
4. Flag high-click / low-order products for editorial review.

## Credentials
Use n8n credentials or environment variables. Never place Amazon, Google or AI secrets in frontend code, public GitHub files or the browser. Keep manual approval enabled in MVP.
