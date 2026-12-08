# Consent-gated outreach preview

## CRM record model

Property and probate records are stored in the existing `crm_workspace` JSON document, not a relational `leads` table. `outreach_logs` uses the stable workspace record ID and does not invent a foreign key to a nonexistent leads table. Agent opportunity forms continue to be saved as `inquiries` and link to a workspace property when an address is provided; those records are tagged `AGENT_PARTNER` and start paused.

PropWire imports preserve the supplied source, strategy bucket, property/contact fields, and financing assumptions. Imports are unverified and do not set email or SMS permission.

## Delivery controls

The cron route is `GET /api/cron/run-outreach` and requires `Authorization: Bearer $CRON_SECRET`. When `OUTREACH_DELIVERY_ENABLED` is not exactly `true`, it returns a dry-run count without writing to the workspace or contacting anyone. The scheduled weekday run is at 14:00 UTC. It considers at most 25 due records.

To configure an isolated preview, use server-only variables:

- `CRON_SECRET`
- `OUTREACH_DELIVERY_ENABLED=false` or leave unset during review
- `OFFER_EMAIL_ENABLED=false` or leave unset during review
- `CLICKSEND_API_USERNAME`, `CLICKSEND_API_KEY`, `CLICKSEND_FROM_NUMBER=+18335233104`
- `PRIVATE_EMAIL_USER=admin@baruch-ermi.org`, `PRIVATE_EMAIL_PASSWORD`, and optionally `PRIVATE_EMAIL_ALERT_TO=admin@baruch-ermi.org`
- `CLICKSEND_WEBHOOK_SECRET`

Do not copy credentials into browser code, CSVs, or chat. The ClickSend inbound URL is `/api/webhooks/clicksend?token=<CLICKSEND_WEBHOOK_SECRET>`; configure the provider to forward form-encoded inbound fields to that URL. The webhook logs the reply, suppresses matching phone records on STOP/unsubscribe/cancel, and pauses the follow-up sequence on other replies. It does not auto-reply.

## Enrollment gates

An owner must explicitly enroll a record from the Lead Desk outreach view. Enrollment requires a supported seller strategy, a non-sample record, current property and seller-authority checks, verified email and phone, and separate channel-specific consent source/date entries. Agent-partner submissions, suppressed records, and sample records are excluded. Each sequence touch is logged with an idempotency key; an uncertain or failed delivery is held for review to avoid sending a duplicate automatically.

The day-14 step creates a human call task and places no call. The day-21 SMS transitions a completed sequence to 30-day nurture. Website inquiry-response consent is not converted into marketing consent.

## Release status

The three-option proposal builder is available in a property’s Lead Desk detail view. It calculates only asking price less estimated mortgage balance, labels that amount as a rough difference (not equity or net proceeds), and identifies the lender/title/legal/tax conditions for each structure. It sends only on a separate owner click, requires verified email permission and current property checks, and remains disabled unless `OFFER_EMAIL_ENABLED=true`.

This code is prepared for isolated preview review. Do not run migration `003_outreach_logs.sql` against production or set either delivery flag to `true` until the owner separately authorizes those actions after preview verification.
