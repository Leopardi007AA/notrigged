# Team roles and integration guide

The three source folders in the supplied kit are integrated into one runnable application. Do not keep separate `A/`, `B/`, or `C/` code trees: they contained overlapping `public/` folders and the app expects a single shared `public/core.js`.

## Role A — backend, database, deployment, submission

**Owns:** `src/worker.js`, `schema.sql`, `wrangler.jsonc`, `.github/workflows/ci.yml`, deployment and Devpost handoff.

**Checks:** configure a real D1 ID locally; run local schema and app; validate create/vote/close/delete flows and error handling; confirm the remote database is the intended one; never commit secrets or production personal data. Explain the database, request validation, and threat model to the team.

## Role B — algorithm, tests, independent verification

**Owns:** `public/core.js`, `test/core.test.js`, `verify.js` and algorithm/verification explanations in `README.md`.

**Checks:** test assignment priorities, impossible dates, ties, empty/missing ballots, forged or changed proofs, and edge cases; run `npm test` and CLI verification. Keep tests reproducible and distinguish what is verified from what is merely trusted.

## Role C — interface, classroom validation, demo assets

**Owns:** `public/index.html`, `public/app.js`, `public/style.css`, demo instructions and any separately supplied media.

**Checks:** test phone and desktop layouts, accessible labels and errors, the complete demo flow, ballot receipts, verification and tamper demonstration. Use fictional data in public demos unless informed permission has been obtained for real use.

## Shared integration checklist

- Work on separate branches and open pull requests; review each other's changes.
- Run `npm ci && npm test` before merging; verify the GitHub Actions `tests` workflow is green.
- Start the app and complete a full round using sample data on both desktop and phone.
- Review privacy, retention, limits, attribution, and every public claim before submission.
- Replace the default D1 ID only in the deployment working copy unless the team intentionally publishes non-secret configuration. Never commit tokens, `.dev.vars`, private keys, or real ballots.
- Keep the root README and submission text aligned with the shipped code and actual tests.
