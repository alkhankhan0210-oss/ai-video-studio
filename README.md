# AI VIDEO STUDIO — Free + Pro

A Next.js + Supabase + Runway starter for an AI video-generation SaaS with a free entry tier and an optional paid Pro upgrade.

## Plans
- **Free:** 3 one-time starter credits, access to the basic text-to-video flow, and a personal generation history.
- **Pro:** Rp49.000 per 30 days, with 50 additional generation credits after a verified Xendit payment. Users can renew Pro.
- **Credit rule:** one accepted video-generation request consumes one credit. A failed provider request is refunded by a server-only database function.
- **No fake free rendering:** the Free plan is free to the end user, but video generation still consumes provider/GPU resources. The operator must fund Runway or deploy an open-source model on GPU infrastructure.

## Included foundation
- Responsive Next.js studio dashboard
- Supabase email/password authentication and Postgres RLS
- Runway text-to-video task creation and task-status polling
- User credit ledger and one-time free credits
- Xendit invoice checkout and verified webhook fulfillment
- Pro subscription expiry and credit top-up
- Vercel deployment workflow

## Current product scope
This remains an MVP foundation, not a full Kling-equivalent product. Image-to-video, permanent media storage, character reference management, storyboard generation, multi-scene orchestration, timeline editing, audio generation, admin operations, abuse controls and production monitoring still need implementation and testing.

## Required environment variables
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `RUNWAY_API_KEY`
- `XENDIT_SECRET_KEY` — required to create checkout invoices
- `XENDIT_CALLBACK_TOKEN` — required to verify payment callbacks
- `NEXT_PUBLIC_APP_URL` — canonical deployed URL used for payment redirects (falls back to the request origin)

Never expose server secrets with a `NEXT_PUBLIC_` prefix. Set secrets in Vercel Project Settings → Environment Variables.

## Supabase setup
1. Apply `supabase/schema.sql` for a fresh database.
2. Apply migrations in `supabase/migrations` in chronological order.
3. Configure Supabase Auth Site URL and redirect URLs for the deployed site.
4. Configure email delivery (SMTP) before opening public signups.

## Runway setup
Configure a valid Runway API key and confirm the selected model IDs, endpoint payload and account credits against the current Runway API documentation. The Free plan does not make provider usage free for the operator.

## Xendit setup
1. Add `XENDIT_SECRET_KEY` and `XENDIT_CALLBACK_TOKEN` to Vercel Production and Preview environments.
2. Set `NEXT_PUBLIC_APP_URL` to the canonical HTTPS app URL.
3. Configure the Xendit invoice callback URL as `https://YOUR-DOMAIN/api/webhooks/xendit`.
4. Confirm a test payment is marked paid by the verified callback before enabling live payments.
5. Never grant Pro or credits based only on the browser redirect; fulfillment must come from the verified webhook.

## Deploy
The repository is linked to Vercel. Changes pushed to the feature branch create a preview deployment; merge to the production branch only after build and payment tests pass.

## Production hardening still required
- Image upload and image-to-video provider adapter
- Character/reference asset storage and consistency controls
- Storyboard and multi-scene generation pipeline
- Durable job queue, retries, cancellation and webhook/polling reconciliation
- Permanent video storage and signed download URLs
- Admin dashboard and support tooling
- Rate limiting, moderation, quotas and idempotency
- SMTP deliverability, password security and account recovery tests
- Monitoring, backups, privacy/retention policy and commercial-use review
