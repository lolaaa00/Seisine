# Seisin

**Delivered means yours.**

Seisin is verified website handover on [X Layer](https://www.okx.com/xlayer) and [TapeOut DeWEB](https://tapeout.xyz). The buyer verifies the site's files, one contract transaction atomically swaps the circuit NFT for USDC, and the buyer then edits the site independently and receives a Handover Certificate.

## Status

**Beta.** The contract has not been independently audited. See [Risks](/apps/web/src/screens/Risks.tsx) for the full disclosure.

## How it works

1. **Verify** — The buyer inspects the files stored in a TapeOut DeWEB container. A cryptographic fingerprint proves the content.
2. **Transfer** — One atomic transaction moves the Circuit NFT to the buyer and pays the seller in USDC.
3. **Own** — The buyer controls the site. The Handover Certificate records what was verified and transferred.

## Architecture

- **Settlement contract** (`contracts/src/Seisin.sol`): Full deal lifecycle — open, fund, submit, review, accept, dispute, resolve, cancel, expire. Atomic settlement with on-chain fingerprint verification. No admin keys, no upgradability.
- **Core library** (`packages/core/`): TypeScript types, ABI, fingerprint computation, manifest validation, deal assembly, error catalogue.
- **Web app** (`apps/web/`): Static SPA built with Vite + React 18 + wagmi. No backend, no database. All state is on-chain or in the browser.

## Running locally

```bash
pnpm install

# Start the web app
pnpm --filter @seisin/web dev

# Run tests
pnpm --filter @seisin/core test    # 80 Vitest tests
forge test                          # 61 Foundry tests

# Production build
pnpm --filter @seisin/web build
```

## Environment

Create `.env` from `.env.example`:

```
XLAYER_RPC=https://rpc.xlayer.tech
SEISIN_ADDRESS=<deployed contract address>
```

The app targets X Layer (chain ID 196). It uses OKB for gas and USDC for payments.

## Validation outcomes

| Test | Result | Notes |
|------|--------|-------|
| T1 Transfer voids operators | PASS | |
| T2 Revocation via ttl=0 | PASS | |
| T3 No delegation | PASS | |
| T4 No self-renewal | PASS | |
| T5 Deterministic file listing | PASS | |
| T6 Content-dependent metadata | PASS | |
| T8 Custody round trip | PASS | |
| T13 Infrastructure verification | PASS | |
| T15 putFile no operators | PASS | |
| T9 Event history replay | DEFERRED | RPC instability |
| T11 USDC permit flow | DEFERRED | RPC instability |
| T14 Fingerprint gas/parity | DEFERRED | RPC instability |

## Known limitations

1. The contract has not been independently audited.
2. The registry implementation can be upgraded by TapeOut; Seisin detects changes but cannot prevent them.
3. Permission history depends on RPC log availability (T9 not yet validated).
4. USDC is centrally controlled: a pause or blacklist can delay settlement.
5. The Reviewer is chosen by the parties; the contract limits decisions but cannot ensure reliability.
6. The product does not prove the seller authored the content, kept no copy, or that content is lawful.
7. Contract-wallet receivers cannot be attributed a first edit.
8. Editor (§3.7) and name activation are not implemented (deferred per §11.4).
9. Fuzz/invariant tests have not been run.
10. Mainnet deployment requires owner approval and funded wallets.

## Security

- No admin keys or upgrade paths in the contract.
- ReentrancyGuard on all state-changing functions.
- CEI (Checks-Effects-Interactions) pattern in settlement and unwind.
- 28 contract errors with user-facing messages and next-action guidance.
- Banned-word lint prevents misleading claims in the UI.

## Documentation

- [BUILD.md](BUILD.md) — Full implementation specification
- [docs/decision-log.md](docs/decision-log.md) — Technical decisions with rationale
- [docs/progress.md](docs/progress.md) — Phase-by-phase progress
- [docs/blockers.md](docs/blockers.md) — Known blockers
- [docs/validation/](docs/validation/) — Test records

## License

See BUILD.md for terms.
