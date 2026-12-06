# jappdf

**Notes and exam answers, shared so we can prepare together.**  
*Upload once. Publish once. Everyone can access it.*

## Environment Variables

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> Never put `SUPABASE_SERVICE_ROLE_KEY` in `.env` or any frontend file. It belongs only in Supabase Edge Function secrets.

## Supabase Setup (Supabase CLI v3+)

1. Link your Supabase project and push database & storage migrations to the remote database:

```bash
bunx supabase login
bunx supabase link --project-ref <your-project-ref>
bunx supabase db push --remote
```

2. Set the one-time OWNER bootstrap secret (minimum 12 characters) in Supabase Edge Function secrets:

```bash
bunx supabase secrets set OWNER_BOOTSTRAP_SECRET="replace-with-a-strong-random-secret"
```

3. Deploy all Edge Functions (pass `--use-api` if Docker is not installed locally):

```bash
bunx supabase functions deploy get-pdf-url admin-materials admin-invite accept-invite admin-manage bootstrap-owner --use-api --no-verify-jwt
```

4. Disable public signup in your Supabase project Dashboard (**Authentication → Providers → Email → Disable "Allow new users to sign up"**).

5. Visit `/admin/bootstrap` once to create the initial `OWNER` account using your `OWNER_BOOTSTRAP_SECRET`. Once an `OWNER` exists, bootstrap is permanently disabled.

## Local Development & Verification

```bash
bun install
bun run dev
bun run typecheck
bun run test
bun run build
```
