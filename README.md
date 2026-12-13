# AI VIDEO STUDIO — Free-only deployment mode

This project uses Next.js and Supabase. The default deployment mode is deliberately fail-closed to prevent accidental charges from metered video APIs.

## Free-only safety
- Video provider calls are disabled unless `ENABLE_PAID_VIDEO_PROVIDER=true` is explicitly configured by the project owner.
- A configured `RUNWAY_API_KEY` is not sufficient to make billable requests.
- The app displays a free-mode notice and disables cloud generation while no self-hosted open-source inference backend exists.
- Vercel Hobby and Supabase Free have quotas and fair-use limits; this does not guarantee unlimited usage or prevent a provider from changing its terms.
- The app cannot provide hosted AI video generation at zero cost simply by running on Vercel/Supabase. A self-hosted open-source model still requires suitable GPU hardware and electricity, or a separate free compute allocation with its own limits.

## Required environment
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Optional provider configuration (off by default):
- `ENABLE_PAID_VIDEO_PROVIDER=false`
- `RUNWAY_API_KEY=`
- `RUNWAY_API_BASE_URL=https://api.dev.runwayml.com`
- `RUNWAY_API_VERSION=2024-11-06`

Do not enable the paid provider unless the account owner intentionally accepts its current pricing and usage limits.

## Local development
```bash
corepack enable
pnpm install
pnpm dev
```

## Supabase
Run `supabase/schema.sql` in the Supabase SQL editor. Keep authentication email settings and redirect URLs aligned with the deployed app URL.

## Production
Import the repository into Vercel using the Hobby plan, set only the two Supabase public environment variables, and deploy. Keep the project within Vercel and Supabase free-tier quotas. Custom domains may have separate registrar renewal costs.
