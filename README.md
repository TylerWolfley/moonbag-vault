# Moonbag Vault

Solana token-lock planning, on-chain escrow receipts, and transparent community commitment analytics.

**Current release: v0.5.0 — private beta.** This repository contains the application source and experimental research modules. The product is independent; it is not affiliated with or endorsed by BONK or Jupiter.

## Features

- Exact-mint token lookup, public price quotes, and a Jupiter Lock leaderboard.
- Lock planner with custom days, hours and minutes or a specific local/UTC unlock date.
- Wallet-based lookup, receipt verification, and shareable Moonbag Passport.
- Community lock goals with an exact token mint and deadline.
- Unsigned transaction simulation for eligible legacy SPL-token lock and claim instructions.
- Experimental unlock-radar calculations and dated public commitment reports (not active in the deployed beta).

**No custody or signing:** The app does not hold funds, request secret keys, sign transactions, or submit them. To create or claim a real lock, users independently review and sign in Jupiter Lock. The experimental native-signing journal is not wired into the UI. MBV token issuance, token gating, and BONK payments are not implemented.

## Local development

Requires Node.js 22+ and npm.

```bash
npm ci
npm run build
npm test
npm run dev
```

Open http://localhost:3000 (override with `PORT`). The dev server serves the built ESM worker. `npm run test:ci` builds and runs the deterministic checks. Live public RPC availability is not guaranteed.

## Source layout

| Path | Purpose |
| --- | --- |
| `worker/index.js` | Worker HTTP routes, escrow decoder, aggregate calculations, and interface |
| `worker/wallet-client.mjs` | Read-only wallet connection and unsigned simulation |
| `worker/lock-instructions.mjs` | Legacy SPL escrow instruction construction |
| `worker/pending-journal.mjs` | Experimental transaction state machine; not used to submit funds |
| `worker/radar-math.mjs` | Experimental unlock projection and evidence-aware snapshot comparisons |
| `scripts/` | Build, local development, tests, and opt-in read-only probes |
| `snapshot.json` | Dated public-chain bootstrap fixture |
| `prototypes/` | Experimental immutable commitment-report demo and public-chain fixture |

## Data and trust model

The leaderboard covers tracked mints and the Jupiter Lock program, not every locker on Solana. It counts only uncancelled hard-lock balances that are still scheduled in the future. Recipient-changing and cancellable schedules are excluded. Market values are indicative quotes, not executable prices. Cached snapshots visibly indicate their age; unavailable RPC responses must not be interpreted as zero locks.

Community goals count eligible existing locks, not necessarily active campaign enrollments. A campaign report must distinguish verified new participation from pre-existing qualifying supply. The experimental report demonstrates date-specific snapshots and exact account proof links; it does not claim that a real campaign took place.

The simulation path supports standard SPL-token mints without freeze authority; Token-2022 extensions, native SOL, and freeze-enabled mints are handoff-only. No real transaction was submitted by the test suite. Before production native signing, complete the [native-signing checklist](NATIVE-SIGNING-CHECKLIST.md) and obtain independent security review.

The worker uses public Solana RPC and DEX Screener. No credentials are required for local development. For production, plan reliable RPC access and coverage, monitoring, availability limits, and verification.

## References

- [Jupiter Lock documentation](https://docs.jup.ag/user-docs/launch/lock)
- [Jupiter Lock starter and IDL](https://github.com/jup-ag/jup-lock-starter) (pinned source revisions: cc8828106afa04b6ae907b344b444e3cf46981a2 and e3b207471a4846bdca351d6709a135d06a14fde2)
- [Solana getProgramAccounts](https://solana.com/developers/docs/rpc/http/getprogramaccounts)
- [DEX Screener API](https://docs.dexscreener.com/api/reference)

## Status

This is a development release, not an audited financial product. The source is published for transparency and review. No open-source license has been granted. Third-party dependencies retain their respective licenses.
