# NotRigged

**The class draw you can check yourself.** NotRigged helps a class representative organize oral-exam turns: students mark dates as wanted, OK, or impossible; the app computes an assignment and exposes evidence that classmates can independently verify.

> **Project status:** hackathon prototype. Do not enter real student information until the team has tested deployment, privacy, retention, and the verification flow. The initial kit identifies a limitation: a server operator may drop a ballot from a student who never checks the result.

## Repository layout

```text
.
├── .github/workflows/ci.yml  # Node tests on pushes and pull requests
├── docs/TEAM_ROLES.md        # A/B/C ownership and integration checklist
├── public/                   # Browser app and shared algorithm/verifier
│   ├── app.js
│   ├── core.js
│   ├── index.html
│   └── style.css
├── src/worker.js             # Cloudflare Worker API
├── test/core.test.js         # Automated tests
├── schema.sql                # D1 schema
├── verify.js                 # CLI proof verifier
├── wrangler.jsonc            # Cloudflare configuration (set your own D1 ID)
└── package.json
```

## Run locally

Requirements: Node.js 22 or later.

```sh
npm ci
npm run db:local
npm run dev
```

Open `http://localhost:8787`. In a second terminal run `npm test`. The local database is disposable; use sample data only.

## Deploy to Cloudflare

1. Create a Cloudflare account and authenticate with `npx wrangler login`.
2. Create the D1 database: `npx wrangler d1 create notrigged`.
3. Put the returned database ID in `wrangler.jsonc` in place of the all-zero placeholder. Never commit credentials or personal keys.
4. Initialize the remote schema with `npm run db:remote` and confirm the target is correct.
5. Run `npm test`, then `npm run deploy`; open the resulting `workers.dev` URL and test the demo and a full sample round.

The CI workflow runs tests; it does not deploy. Configure and test production deployment separately.

## Verify a proof

Save the public proof JSON as `proof.json`, then run:

```sh
node verify.js proof.json
```

The project uses SHA-256 commit-reveal, ballot receipts, and a Hungarian assignment implementation. Read the code and threat model; a green test suite is not a proof against every server-side attack.

## Team and attribution

See [docs/TEAM_ROLES.md](docs/TEAM_ROLES.md) for responsibilities and the integration checklist. The initial code kit states that its first version was generated with Claude (Anthropic AI). The team must document its own work accurately before submitting the project. Do not claim work, classroom research, or testing that did not happen.

**AI and third-party tools:** The supplied starter kit identifies Claude (Anthropic) as the source of the initial code generation. The team should document its subsequent work and all other tools or libraries accurately before public submission.

## License

See [LICENSE](LICENSE).
