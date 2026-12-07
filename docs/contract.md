# Seisin Contract

## Overview

`Seisin.sol` is a non-upgradeable settlement contract on X Layer (chain 196). It escrows a TapeOut Circuit NFT and USDC, enforces deadlines, and atomically settles (NFT to buyer, USDC to seller) in one transaction.

## State Machine

```
Opened ──fund──▶ Funded ──submit──▶ Submitted ──accept──▶ Settled
  │                 │                    │  ▲
  │cancel           │expire              │  │ resubmit
  ▼                 ▼                    ▼  │
Cancelled       Cancelled          Correcting
                                       │
                                   expire/decline
                                       ▼
                                   Cancelled

Submitted ──openDispute──▶ Disputed ──resolve──▶ Settled/Cancelled
                              │
                           expire
                              ▼
                          Cancelled
```

### States

| State | NFT held by | USDC held by | Who can act |
|-------|------------|-------------|-------------|
| Opened | Seller | — | Buyer (fund), Seller (cancel) |
| Funded | Contract | Contract | Seller (submit, cancel) |
| Submitted | Contract | Contract | Buyer (accept, requestChanges, decline, openDispute) |
| Correcting | Contract | Contract | Seller (resubmit) |
| Disputed | Contract | Contract | Reviewer (resolve) |
| Settled | Buyer/Receiver | Seller + Treasury | — (terminal) |
| Cancelled | Seller | Buyer (refund) | — (terminal) |

## Functions

### Deal lifecycle
- `open(params, windows, scope)` — Seller opens; transfers NFT to contract
- `fund(dealId)` — Buyer funds with USDC (requires prior ERC-20 approval)
- `submit(dealId)` — Seller submits for review
- `accept(dealId, expectedFingerprint)` — Buyer accepts; atomic settlement
- `requestChanges(dealId, note)` — Buyer requests corrections (max 2 rounds)
- `decline(dealId)` — Buyer declines; cancels and refunds
- `openDispute(dealId)` — Buyer or seller (after review deadline) opens dispute
- `resolve(dealId, release)` — Reviewer releases (settle) or refunds (cancel)
- `cancel(dealId)` — Seller cancels before submission
- `expire(dealId)` — Anyone expires a deal past its deadline

### Address management
- `setSellerPayout(dealId, addr)` — Seller changes payout address
- `setBuyerRefund(dealId, addr)` — Buyer changes refund address
- `setBuyerReceiver(dealId, addr)` — Buyer changes NFT receiver address

### Views
- `getDealCore(dealId)` → DealCore (seller, buyer, reviewer, nft, tokenId, container)
- `getDealConfig(dealId)` → DealConfig (price, addresses, windows)
- `getDealState(dealId)` → DealState (state, reason, round, corrections)
- `getDealTimestamps(dealId)` → DealTimestamps (openedAt, fundBy, submitBy, reviewBy, correctionBy, disputeBy)
- `getDealFingerprints(dealId)` → DealFingerprints (submitted, settled)
- `dealsOf(addr)` → uint256[] (deal IDs for an address)
- `dealCount()` → uint256
- `quoteFee(price)` → uint256
- `computeFingerprint(container)` → bytes32

## Errors (28 total)

Every custom error maps to a user-facing message, a `movedAssets` indicator, and a `nextAction`. See `packages/core/src/errors.ts` for the full catalogue.

Key errors:
- `BadFingerprint` — "The site changed after it was submitted. Nothing was charged."
- `BadRound` — "A newer version was submitted. Review it again."
- `BadState` — Wrong state for the requested action
- `NotSeller/NotBuyer/NotReviewer` — Access control
- `TooEarly/TooLate` — Deadline enforcement
- `TransferFailed` — USDC or NFT transfer reverted (may be blacklist/pause)

## Security Properties

1. **No admin keys.** No owner, no pause, no upgrade.
2. **Atomic settlement.** NFT and USDC move in the same transaction or neither moves.
3. **ReentrancyGuard** on all state-changing external functions.
4. **CEI pattern** in `_settle` and `_unwind`.
5. **On-chain fingerprint verification** at accept time — if the site changed, settlement reverts.
6. **Deadline enforcement** — every state has a deadline; expiry is callable by anyone.

## Trust Assumptions

1. The TapeOut registry correctly reports file hashes and NFT ownership.
2. USDC behaves as a standard ERC-20 (no fee-on-transfer in production).
3. Circle does not blacklist settlement addresses during the deal window.
4. The Reviewer acts in good faith within the dispute window.
5. X Layer processes transactions within reasonable time.

## Deployed Configuration

Not yet deployed to mainnet. Deployment requires owner approval per §14.1.

Constructor parameters:
- `usdc`: USDC token address on X Layer
- `treasury`: Fee recipient address
- `feeBps`: Fee in basis points (e.g., 100 = 1%)
- `minPrice`: Minimum deal price in USDC base units
- `maxPrice`: Maximum deal price in USDC base units
- `maxFiles`: Maximum files per container
- `maxRounds`: Maximum correction rounds (default: 2)
- `grace`: Grace period added to review deadline (seconds)
