# PROJECT K Authentication

A responsive Next.js and TypeScript authentication experience based on the supplied PROJECT K Stitch design. It includes the interactive Three.js gemstone, glassmorphic login and signup, password reset, and Supabase PKCE email-link handling.

## Requirements

- Node.js 20.9 or newer
- npm
- A Supabase project for live authentication

## Run locally

```bash
npm install
Copy-Item .env.example .env.local
npm run dev
```

Set the following values in `.env.local` (or your hosting provider’s environment settings):

- `NEXT_PUBLIC_SUPABASE_URL`: the project URL from Supabase API settings.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the project’s public anon key, or use `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` instead.

These are public client keys, not service-role secrets. Never expose a Supabase service-role key in this app. Without Supabase configuration the interface remains available and explains that authentication is not configured; authentication is never simulated.

In Supabase Authentication settings, add the local and deployed origins to the allowed redirect URLs, including:

- `http://localhost:3000/auth/callback`
- `https://your-domain.example/auth/callback`

Configure email confirmation and password recovery to use those redirect URLs. The callback exchanges the one-time PKCE code for a cookie-backed session. Password reset links return to `/auth/update-password`.

## Build and deploy

```bash
npm run typecheck
npm run build
npm start
```

Deploy on Vercel by importing the Git repository, selecting the Next.js framework preset, and adding the same public Supabase environment variables for each environment. Vercel builds with `npm run build`; no custom server or secrets are required.
