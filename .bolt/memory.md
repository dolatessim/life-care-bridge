# Project memory

## Product intent & audience

- Web app (SPA) with Supabase-backed backend and authentication; end-user facing website with a homepage hero section.

## Brand personality & voice

- (Nothing inferred yet.)

## Visual design & UX direction

- Homepage includes a hero image; hero assets must live in the project repo, not preview-only URLs.

## Decisions, constraints & rationale

- Hero image must be referenced from a local project asset; sandbox-only URLs (`/__l5e/...`) break in production.
- Supabase connection settings come from environment variables that must be baked into the production build; a stale deployment without them crashes at startup ("supabaseUrl is required").
- App uses a custom auth storage broker on top of Supabase and an i18n layer; both must stay crash-free at startup.
- Blank screen = runtime JS crash (HTML shell loads fine); diagnose via the deployed bundle, not just local build success.

## Open questions & assumptions

- User has republished; confirmation pending that the blank screen is resolved post-deploy.
- Deployment appears to have previously served a stale build — whether that was a one-off or a recurring deploy pipeline issue is unknown.