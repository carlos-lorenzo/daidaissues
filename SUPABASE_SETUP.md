# Supabase setup (one-time)

This app needs a Supabase project with the `vector` extension, one SQL migration, and two Storage buckets. None of this can be automated from the CLI — follow these steps once.

## 1. Create the project

1. Go to [supabase.com](https://supabase.com) and sign in / create an account.
2. Click **New project**. Pick any name (e.g. `lab-copilot`) and a strong database password (save it somewhere — you won't need it for this app, but you'll need it if you ever connect directly via `psql`).
3. Wait for provisioning to finish (~2 minutes).

## 2. Run the migration

1. In the project dashboard, open **SQL Editor** (left sidebar).
2. Click **New query**.
3. Paste the entire contents of [`supabase/migrations/0001_init.sql`](./supabase/migrations/0001_init.sql) from this repo.
4. Click **Run**. This enables the `vector` extension and creates all tables, indexes, and the `match_embeddings` RPC. You should see "Success. No rows returned."

## 3. Create the Storage buckets

1. Open **Storage** (left sidebar).
2. Create a bucket named exactly `voice-notes` — leave **Public bucket** **unchecked** (private).
3. Create a second bucket named exactly `lab-files` — also **private**.

Both buckets stay private; the app mints short-lived signed URLs server-side for both uploads and downloads (see `app/api/storage/sign-upload/route.ts`), so nothing needs to be public.

## 4. Copy the API keys

1. Open **Project Settings → API**.
2. Copy these three values into your `.env.local` (see `.env.local.example`):
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role key** (under "Project API keys", click to reveal) → `SUPABASE_SERVICE_ROLE_KEY`

⚠️ The `service_role` key bypasses Row Level Security and must **never** be exposed to the browser. It's only read in server-only code (`lib/supabase/server.ts`, guarded with the `server-only` package).

## 5. Verify

Run the app locally (`npm run dev`), log in with your `TEAM_PASSWORD`, create a project, and save a Quick-Log entry. Then, back in the Supabase SQL editor, run:

```sql
select count(*) from logs;
select count(*) from embeddings;
```

Both should show at least 1 row once you've saved a log.
