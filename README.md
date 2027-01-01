# NotRigged: a class draw you can check yourself

Students say which oral-exam dates suit them. NotRigged builds a schedule from their preferences and lets classmates check the result on their own devices.

**Live:** https://notrigged.notrigged.workers.dev
**Demo:** https://notrigged.notrigged.workers.dev/#demo

## Rules of the draw (strict priority)

1. Nobody gets a date they marked impossible.
2. Fill as many seats as possible.
3. Fewer past turns go first.
4. Respect wishes.
5. Sealed dice break ties.

A student who does not vote counts as “OK” for every date.

## How it works

- `public/core.js`: Hungarian assignment algorithm and shared verification logic.
- Commit-reveal: a SHA-256 commitment to a secret seed is published before voting; the seed is revealed after the round closes.
- Receipts: each ballot receives a hash receipt that its author can check.
- `src/worker.js`: Cloudflare Worker API backed by D1. Personal ballot keys are stored as hashes.

## Run locally

Requirements: Node.js 22 or later.

```sh
npm ci
npm run db:local
npm run dev        # http://localhost:8787
npm test
node verify.js proof.json
```

## Deploy

```sh
npx wrangler login
npx wrangler d1 create notrigged  # set the returned database_id in wrangler.jsonc
npm run db:remote
npm run deploy
```

The repository currently pins the patched transitive `ws` dependency through an npm override. Verify dependencies with `npm audit` and run the tests before merging changes.

## Threat model: what it does and does not protect

| Attack | Protection / limitation |
|---|---|
| Someone edits the published schedule or ballots | Recalculation and receipts are intended to reveal changes. |
| Server chooses the tie-breaking seed after seeing votes | The seed commitment is published before voting. |
| Representative holding a student's personal link changes that student's vote | Detection depends on the student checking their receipt. |
| Server operator drops the ballot of a student who never checks | **Not detected.** |

Ballots are secret until a round closes, then become public so the result can be recomputed. Do not use real class data until privacy, consent, and retention have been reviewed. Rounds are configured for automatic deletion after 60 days; verify the scheduled cleanup in the deployed environment before relying on it.

## Credits, AI use, and team contributions

The supplied starter-kit guide attributes the initial code to Claude (Anthropic). The project notes also attribute the README, 60-day cleanup, and Italian “Perché io?” translation to Claude; the team should confirm that attribution with the authors before final submission.

The main-branch history records a Role C commit covering the interface, Italian translation, tests, video, and images. It also records the initial repository integration and Cloudflare D1 configuration. Role B should confirm and document its specific work (including any additional tests or benchmark) before submission; the initial kit files were integrated into the repository by the team lead, so Git history alone does not identify every original author.

The repository includes screenshots, illustrations, a demo video, and subtitles. Their exact creator, image-generation source, and video/voice production method are not fully documented in the repository; Role C should add accurate credits before final submission. Do not describe the service as decentralized: it uses a central Cloudflare Worker and D1 database.

## License

MIT, see [LICENSE](LICENSE).
