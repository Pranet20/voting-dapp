# Voting frontend

Follow the [setup and verification instructions](../../README.md).

- `src/App.tsx` manages Pera connection, signing, confirmation and refresh. A failed read disables voting until a successful refresh.
- `src/vote.ts` targets TestNet app 753090022 and builds a single no-op application call for `vote_a()void` or `vote_b()void`. No payment is requested.
- The dashboard reads `option_a` and `option_b` directly as uint64 counters. These correspond to the tuple returned by `get_results`.
- `tests/vote.mjs` checks both selectors against the compiled contract and exercises invalid input and state handling.

If the poll cannot load, verify connectivity to https://testnet-api.algonode.cloud and check that the configured application is available on TestNet. Do not redeploy to troubleshoot a network failure.
