# Ghost Writing History

A privacy-preserving writing-provenance system for Ghost + Cloudflare Workers + D1.

Ghost webhooks fire on every draft save and publication. The Worker records a SHA-256
fingerprint of each distinct Lexical version (never the text itself), links it into a
per-post hash chain, signs each entry with Ed25519, and exposes public proof pages plus
a private owner dashboard. The approach is adapted from
[Mat Duggan's writing-provenance project](https://matduggan.com/how-can-i-prove-this-wasnt-written-by-an-llm/)
and his [`provenance-worker`](https://gitlab.com/matdevdug/minimal-ghost-theme/-/tree/main/provenance-worker).

## What it does

- Records every distinct draft/published version Ghost saves: hash, word count, timestamp,
  previous hash, entry hash, and Ed25519 signature.
- Stores **no article text** in D1 — only fingerprints, counts, timestamps, and signatures.
- Public endpoints only work for posts that are currently published, public, have recorded
  history, pass chain/signature verification, and still match the live Ghost Lexical content.
- Draft history stays private behind the admin token until the post is published publicly.
- Provides a protected admin dashboard focused on the most recently edited draft, and a
  public register of verified published articles.
- Public pages show a prominent thank-you and attribution to Mat Duggan.

## Files

| Path | Purpose |
| --- | --- |
| `worker.mjs` | Worker entry; webhooks, public `/verify`, `/log`, `/summary` |
| `ghost.mjs` | Shared Ghost JWT/API helpers and hashing helpers |
| `admin.mjs` | Owner API, verification logic, public register data |
| `public.mjs` | Server-rendered public register `/public` and `/public.json` |
| `schema.sql` | D1 schema (`history` table) |
| `dashboard/` | Vite + React + TypeScript + Tailwind admin UI source |
| `admin-page.mjs` | Built single-file admin page inlined for the Worker |
| `build-admin-page.mjs` | Converts `dashboard/dist/index.html` into `admin-page.mjs` |
| `test.mjs`, `test-admin.mjs` | Node tests with mocked Ghost/D1 |
| `examples/ghost-footer.html` | Optional Ghost code-injection snippet for article links |

## Setup

Prerequisites: Node.js 22+, a Cloudflare account, Wrangler authenticated
(`npx wrangler login`), and a Ghost Admin API integration key.

1. **Install dependencies**
   ```bash
   npm install
   npm --prefix dashboard install
   ```

2. **Create the D1 database**
   ```bash
   npx wrangler d1 create writing-history
   ```
   Put the returned `database_id` into `wrangler.toml`.

3. **Generate keys and tokens**
   ```bash
   node scripts/generate-keys.mjs
   ```
   Save the output privately. Then:
   - Put `PUBLIC_KEY_JWK` into `[vars]` in `wrangler.toml`.
   - Store the private values as Worker secrets:
   ```bash
   npx wrangler secret put SIGNING_KEY_JWK
   npx wrangler secret put GHOST_ADMIN_KEY
   npx wrangler secret put WEBHOOK_TOKEN
   npx wrangler secret put ADMIN_TOKEN
   ```
   `GHOST_ADMIN_KEY` is the Admin API key (`id:secret`) from a custom Ghost integration.

4. **Configure site values**
   Edit `[vars]` in `wrangler.toml`:
   - `GHOST_URL` — your Ghost site origin
   - `PUBLIC_BASE_URL` — the deployed Worker origin (used for proof/log links)
   - `SITE_URL`, `SITE_NAME`, `SITE_TAGLINE`, `LOGO_URL` — branding for public pages/admin header

   For the dashboard header branding, copy `dashboard/.env.example` to
   `dashboard/.env`, edit the values, then rebuild:
   ```bash
   npm run build:dashboard
   ```
   (`admin-page.mjs` is committed with generic defaults; rebuild after changing the UI or
   dashboard env values.)

5. **Create the D1 table and deploy**
   ```bash
   npx wrangler d1 execute writing-history --remote --file=schema.sql
   npx wrangler deploy
   ```

6. **Register Ghost webhooks**
   In Ghost Admin → Settings → Integrations, add a custom integration with the Admin API
   key used above, then create four webhooks pointing to:

   `https://<your-worker-host>/hook/<WEBHOOK_TOKEN>`

   Events: `post.added`, `post.edited`, `post.published`, `post.published.edited`
   (API version `v6` where offered).

   Existing published posts are intentionally not backfilled; create or save a draft after
   installing the webhooks to start recording. A published article must have at least one
   recorded draft snapshot before its proof page goes live.

7. **Optional article links**
   Paste `examples/ghost-footer.html` into Ghost Code Injection → Footer, replacing the
   Worker URL placeholder. Published articles with valid history will then show a
   "Writing history" link to `/verify/<post-id>`.

## Routes

- `POST /hook/<WEBHOOK_TOKEN>` — Ghost webhook receiver
- `GET /admin` — owner dashboard (login token = `ADMIN_TOKEN`)
- `GET /admin/api/posts` — latest draft status (Bearer `ADMIN_TOKEN`)
- `GET /admin/api/posts/<post-id>` — revision detail for one post (Bearer `ADMIN_TOKEN`)
- `GET /public` — public register of verified published articles
- `GET /public.json` — same data as JSON
- `GET /verify/<post-id>` — public proof page
- `GET /log/<post-id>` — signed history JSON
- `GET /summary/<post-id>` — `{ "count", "words" }` for the article footer
- `GET /healthz` — health check

## Tests

```bash
npm test
```

Runs `test.mjs` (webhook/privacy/tamper behavior) and `test-admin.mjs` (auth, latest-draft
scope, verification, public filtering) against an in-memory SQLite D1 mock and mocked Ghost
responses. No network or real credentials required.

## Privacy and verification limits

- History is process evidence, not proof of authorship. It shows when Ghost saved distinct
  versions and whether the stored chain is intact; it cannot establish who typed the words or
  whether AI was involved.
- Only hashes, word counts, timestamps, chain links, and signatures are stored. The actual
  article content is fetched from Ghost only for verification comparisons.
- Public endpoints return 404 for drafts, members-only posts, posts without history, content
  mismatches, and tampered chains.
- Timestamps are signed by your key; without external anchoring (e.g. OpenTimestamps), they
  are only as trustworthy as the key holder.

## Attribution

Huge thank-you to **Mat Duggan**:
- Post: https://matduggan.com/how-can-i-prove-this-wasnt-written-by-an-llm/
- Code: https://gitlab.com/matdevdug/minimal-ghost-theme/-/tree/main/provenance-worker

## License

MIT — see `LICENSE`.
