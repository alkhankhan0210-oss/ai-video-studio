# AI VIDEO STUDIO — Premium Starter

A Next.js + Supabase + Runway Dev starter for an AI video generation SaaS.

## Included
- Premium dark studio dashboard (responsive)
- Supabase email/password signup and login
- Server-side authenticated generation API
- Runway text-to-video task creation adapter
- Task status endpoint
- Supabase Postgres schema with RLS
- Vercel deployment configuration guide

## Important status
This is a deployable **starter/MVP foundation**, not a finished commercial service. Runway model IDs, endpoint payloads, task response fields and account entitlements can change. Verify them against your current Runway Dev workspace and API reference before production. The sample UI lists Seedance 2.5, Gen-4.5, Veo 3.1 and Kling 4.0; verify availability and supported ratios/durations for your API account. The image-to-video upload flow, payment checkout, production credit ledger, admin screens, webhooks and permanent video mirroring are not implemented yet.

## Requirements
- Node.js 22+
- Supabase project
- Runway Dev API key with access to a video model
- GitHub account (recommended)
- Vercel account

## 1. Install locally
```bash
corepack enable
pnpm install
cp .env.example .env.local
pnpm dev
```
Open http://localhost:3000.

## 2. Configure Supabase
1. Create a project at https://supabase.com/dashboard.
2. Open SQL Editor and run `supabase/schema.sql`.
3. Copy Project URL and Publishable key from Project Settings / Connect.
4. Add them to `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
5. In Authentication > URL Configuration, set Site URL to `http://localhost:3000` for local testing. Add your deployed `https://YOUR-PROJECT.vercel.app` URL after deployment.
6. If email confirmation is enabled, confirm the signup email before logging in.

## 3. Configure Runway
1. Create/sign in to your Runway Dev account and create an API key.
2. Put it in `RUNWAY_API_KEY` in `.env.local`. Never use a `NEXT_PUBLIC_` prefix for secrets.
3. The adapter targets `POST /v1/text_to_video` with `model`, `promptText`, `ratio` and `duration`, then polls `GET /v1/tasks/{id}`. Verify current model IDs and model-specific input constraints in https://docs.dev.runwayml.com/api/ and https://docs.dev.runwayml.com/guides/models/.
4. If your account/API version differs, update `lib/runway.ts` and `.env.local` (`RUNWAY_TEXT_TO_VIDEO_PATH`, `RUNWAY_TASK_PATH`, `RUNWAY_API_VERSION`) to match the official API reference for your account.
5. The starter uses a provider adapter so model changes can be isolated in one file.

## 4. Make yourself admin
After signing up once, run in Supabase SQL Editor:
```sql
update public.profiles
set role = 'admin'
where email = 'YOUR_LOGIN_EMAIL';
```
Admin UI routes are not included yet. This only marks the profile role.

## 5. Deploy to Vercel free subdomain
1. Push this folder to a **private GitHub repository**.
2. Sign in at https://vercel.com/new and import the repository.
3. Framework preset: Next.js. Build command: `pnpm build`.
4. In Vercel Project > Settings > Environment Variables, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `RUNWAY_API_KEY`
   - `RUNWAY_API_BASE_URL` (optional; default is set)
   - `RUNWAY_API_VERSION` (optional)
   - `RUNWAY_TEXT_TO_VIDEO_PATH` (optional)
   - `RUNWAY_TASK_PATH` (optional)
5. Deploy. Vercel will assign a `*.vercel.app` subdomain.
6. Add the deployed URL to Supabase Auth > URL Configuration > Site URL and Redirect URLs.
7. Redeploy after changing environment variables.

## 6. Test
- Create an account and sign in.
- Confirm `profiles` row exists.
- Configure a valid Runway API key and compatible model/endpoint.
- Submit a prompt.
- Confirm a `generations` row and task ID appear.
- Click Check status to poll the provider.
- Inspect Vercel Function Logs and Supabase logs if anything fails.

## Production hardening before taking payments
- Implement atomic credit reservation/refund with a Postgres RPC; never trust a client-side credit count.
- Verify webhook signatures and process provider callbacks idempotently.
- Do not expose provider output URLs publicly if the provider returns temporary URLs; copy finished media into a private Supabase Storage bucket or S3-compatible storage using a server-side worker.
- Add rate limiting, abuse prevention, content moderation, quotas, retries and request idempotency.
- Restrict user updates to safe columns using RPCs or server routes; current update RLS policy is intentionally a starter and needs tightening.
- Build admin authorization checks on the server (role from profiles) before exposing admin endpoints.
- Add payment provider integration (e.g. Stripe or a locally supported payment gateway) only after choosing country, currency and business entity.
- Review Runway terms, model access, pricing and commercial-use rights for your account.
- Configure backups, monitoring, error reporting and privacy/retention policy.

## Project layout
```text
app/
  api/video/generate/route.ts
  api/video/[taskId]/route.ts
  globals.css
  layout.tsx
  page.tsx
components/
  auth-panel.tsx
  studio.tsx
lib/
  runway.ts
  supabase/client.ts
  supabase/server.ts
supabase/schema.sql
```
