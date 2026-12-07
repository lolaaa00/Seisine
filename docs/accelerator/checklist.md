# Submission Checklist (§14.6)

- [x] Repository contains BUILD.md, CLAUDE.md, source, docs, evidence; no secrets in history
- [ ] Deployed Seisin contract on X Layer mainnet (requires owner approval — B04)
- [ ] App reachable at a stated URL (requires deployment — B04, B05)
- [x] Evidence of TapeOut integration: registry reads, custody round trip (T8), fingerprint computation
- [x] Evidence of X Layer integration: chain ID 196, cancun EVM, OKB gas (T13)
- [ ] Demo video (requires deployment for real transactions)
- [x] Submission text: docs/accelerator/submission.md
- [x] Known limitations documented: docs/progress.md
- [ ] Submission sent before deadline

## What is real

- Settlement contract: fully implemented and unit tested (61 Foundry tests, 12 suites)
- Core library: types, fingerprint, manifest validation, error catalogue, outcome labels (105 Vitest tests)
- Web app: 11 routes, 15 kit components, all transaction actions, responsive layout (360/768/1024), mobile tabs, error states, wallet balances, fund disclosure gate, toast feedback, print stylesheet, 404 route, breadcrumb state chips, register strip mobile collapse, wallet-not-connected states
- Validation: 9 of 15 tests passed against live X Layer

## What is not real

- No mainnet deployment (requires funded wallets)
- No completed deal on mainnet (requires deployment)
- No demo video (requires deployment)
- Editor not implemented (§11.4 cut order)
- Fuzz/invariant tests not run
