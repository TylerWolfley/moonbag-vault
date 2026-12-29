# Native signing release gate (local development only)

Release 3 remains simulation-only on the private .fun origin. The new
pending-journal.mjs module is a candidate for a future native signing build;
it is not called by the deployed UI. No mainnet wallet signing or broadcast
was performed.

Required before enabling native wallet transactions:
1. Confirm exact wallet address, token mint, integer raw amount, UTC claimable
   time, permissions, SOL rent/fee estimate, and program in review. Re-simulate
   the exact frozen transaction message before each wallet approval.
2. For create, locally generate an ephemeral base keypair (never store it);
   partially sign, then use wallet signTransaction (not signAndSendTransaction).
   Verify returned message bytes are unchanged, both signatures valid,
   intended recipient and derived escrow unchanged. Store only public
   intent/signature/lifetime metadata before broadcast. No storage of signed
   transaction bytes or keys. If local storage fails, do not send.
3. Disable another approval while any same-wallet operation is unresolved.
   Obtain an exclusive cross-tab Web Lock before opening a wallet signing
   prompt and writing the journal (fail closed if unsupported). Restore
   pending state on reload, wallet-account change and visibility return.
4. Reconcile by finalized signature status and decoded finalized escrow.
   Verify cluster identity, use searchTransactionHistory=true, check
   finalized block height. An absent signature alone isn't failure.
   Only let a new review proceed after finalized failure or expiry with no
   expected effect and independent RPC agreement. Never automatically re-sign.
5. Copyable final receipt: exact escrow address, transaction signature,
   decoded mint, recipient, total, claimed, unlock timestamp, permission
   flags; link to Solscan and independent Jupiter Lock claim route.
6. Test a refused wallet prompt, a slow return/reload, an ambiguous relay
   response, a stale blockhash, an RPC outage, and competing tabs. Use
   mocks first; a real test must use separately controlled test assets and
   a user-approved test transaction, never any customer funds.
7. Test supported Phantom/Solflare desktop and iPhone in-app wallet browser
   at https://moonbagvault.fun with owner authentication. Ordinary Safari
   or an embedded ChatGPT webview may not inject the wallet. No private key
   or seed phrase. Verify one short lock appears and can be claimed by the
   same recipient through Jupiter Lock after the exact cliff if Moonbag is
   unavailable. Preserve owner-only audience until launch is authorized.
8. Keep current handoff operational; do not mark a simulated receipt as
   a real deposit or include it in the leaderboard.

Sources: https://solana.com/developers/cookbook/transactions/retry ;
https://solana.com/developers/docs/rpc/http/getsignaturestatuses ;
https://solana.com/developers/docs/core/transactions/partial-signing ;
https://docs.jup.ag/user-docs/launch/lock/how-it-works .
