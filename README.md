# NotRigged: a class draw you can check yourself

Students say which oral-exam dates suit them. NotRigged builds the fairest schedule and lets every
classmate verify, on their own device, that nobody changed it.

**Live:** PASTE_YOUR_URL   **Demo:** PASTE_YOUR_URL/#demo

## Rules of the draw (strict priority)
1. Nobody gets a date they marked impossible.  2. Fill as many seats as possible.
3. Fewer past turns go first.  4. Respect wishes.  5. Sealed dice break ties.
A student who does not vote counts as "OK" for every date.

## How it works
- `public/core.js`: Hungarian algorithm (optimal assignment), written from scratch, shared by server and browser.
- Commit-reveal: SHA-256 of a secret seed is shown before voting; the dice come from seed + setup + all ballots.
- Receipts: each ballot gets a hash that its author can look for after the draw.
- `src/worker.js`: Cloudflare Worker + D1 (SQL). Personal keys are stored only as hashes.

## Run it
    npm install
    npm run db:local
    npm run dev        # http://localhost:8787
    npm test
    node verify.js proof.json

## Deploy
    npx wrangler login
    npx wrangler d1 create notrigged     # paste database_id into wrangler.jsonc
    npm run db:remote
    npm run deploy

## Threat model (what it does and does not protect)
| Attack | Protection |
|---|---|
| Rep or anyone edits the published schedule or ballots | Detected by recomputation and receipts |
| Server picks the dice after seeing the votes | Seed is sealed before voting; browsers remember the seal |
| Rep, who holds the personal links, changes your vote | Detected only if you check your receipt |
| Rep or server votes for someone who did not vote | Detected only if that student opens their link |
| Server operator drops the ballot of a student who never checks | NOT detected |

Ballots are secret until the round closes, then public, so that anyone can recompute the result.
No reasons, emails or real names are needed. The rep can delete a round through the API, and rounds are deleted automatically after 60 days.

## Credits and AI use
- The first version of the code and this README was written with Claude (AI by Anthropic), as were the automatic 60-day cleanup and the Italian "Why me?" translation.
- Images: REPLACE (which AI tool made the illustrations, if you keep any).
- Video and voice: REPLACE (how they were made).
- What the team did itself: REPLACE (only things you really did).
- Tools: Cloudflare Workers, D1, Wrangler.

## License
MIT, see [LICENSE](LICENSE).
