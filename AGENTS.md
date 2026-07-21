# AGENTS.md

## Cursor Cloud specific instructions

Lenster is a Turborepo monorepo (yarn workspaces). The primary product is the
Next.js web app in `apps/web` (dev on port `4783`). Other workspaces: `apps/prerender`
(SEO service, port `4784`, only serves specific routes like `/u/:handle` — root returns 404),
several Cloudflare Workers under `packages/*-worker` (run via miniflare on ports 8082–8084),
and shared packages (`lens`, `data`, `utils`, `abis`, etc.). Standard commands live in the
root `package.json` and each workspace `package.json`; `docs/development.md` covers the basics.

### Node / package manager (important gotcha)
- This repo requires **Node 18** (`.nvmrc` = `18`) and **yarn 1** (`packageManager: yarn@1.22.19`).
- The VM has `/exec-daemon/node` (Node 22) prepended to `PATH`, which **shadows nvm's Node 18
  even after `nvm use 18`**. `nvm use 18` alone is NOT enough. To actually run on Node 18 you
  must prepend the nvm bin dir explicitly in your shell, e.g.:
  ```bash
  export PATH="$(dirname "$(nvm which 18)"):$PATH"   # after sourcing ~/.nvm/nvm.sh
  ```
  The startup update script already installs Node 18 + yarn and runs `yarn install`, but new
  interactive shells still default to Node 22 — prepend the path (above) before running
  `yarn dev`, `yarn lint`, etc.

### Running / testing
- Install: `yarn install` (root). Runs `husky install`; the pre-commit hook runs `yarn lint` + `yarn typecheck`.
- Dev (all workspaces in parallel): `yarn dev`. This also boots the prerender app and the
  Cloudflare workers, not just the web app. Web app: http://localhost:4783.
- Lint: `yarn lint` — Build/typecheck: `yarn typecheck` — e2e (Playwright): `yarn test:e2e` (in `apps/web`).
- Env: copy `.env.example` to `.env` in `apps/web` and `apps/prerender`. `NEXT_PUBLIC_LENS_NETWORK`
  selects the backend (`mainnet`/`testnet`/`sandbox`/`staging`). `.env` files are gitignored.

### Known limitation (external, not an environment bug)
- This snapshot targets the **deprecated Lens Protocol v1 API**. All hardcoded endpoints in
  `packages/data/constants.ts` (`api.lens.dev`, `api-mumbai.lens.dev`, sandbox/staging) are dead
  (mainnet 301-redirects to `api.lens.xyz`; the others no longer resolve). As a result the app
  UI renders and is fully interactive, but live data (explore feed, search results, login) fails
  with "Failed to fetch" regardless of `NEXT_PUBLIC_LENS_NETWORK`. This is an upstream API
  deprecation, not a setup problem — do not try to "fix" it by editing endpoints unless the task
  explicitly asks to migrate the API.
