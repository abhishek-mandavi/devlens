# DevLens

DevLens maps the structure and dependencies of JavaScript and TypeScript repositories for a Clerk organization workspace.

## Local setup

1. Copy `.env.example` to `.env.local` and fill in the Clerk and Supabase values.
2. In Clerk, configure the sign-in methods you want to offer. The app uses Clerk's hosted sign-in and sign-up components, so these methods do not require code changes.
3. Connect Clerk and Supabase using Clerk's **Connect with Supabase** setup, then add Clerk under the Supabase project's **Authentication → Third-Party Auth** settings. Supabase must accept Clerk session tokens before database requests can use organization claims.
4. Run `npm run dev`.

Clerk Organizations and first-organization auto-creation are enabled for the selected development application. The app also selects an existing membership or creates the first workspace when an authenticated session has no active organization.

## Supabase session client

`createSupabaseServerClient()` is request-scoped, requires an active Clerk organization, and forwards the Clerk session token with Supabase requests. It disables Supabase session persistence and refresh; Clerk owns the session. No database tables are created in phase 1.

## Production build

Run `npm run build`.

## Repository parser

Run the standalone parser with `npm run parse -- <repository-directory>`. It prints file and import coverage, including skipped and unresolved reasons. Add `--out <result.mts>` to write the complete typed parse result to a file outside the repository.

Run `npm run typecheck:parser` to type-check the parser and CLI.

## Project Live:-
https://devlens-tr7d.vercel.app/
