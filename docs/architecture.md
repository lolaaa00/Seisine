# Architecture

## Overview

Seisin is a three-component system with no backend:

```
┌─────────────────┐    ┌──────────────┐    ┌────────────────┐
│  Web App (SPA)  │───▶│  Core Lib    │───▶│  Seisin.sol    │
│  Vite + React   │    │  @seisin/core│    │  X Layer (196) │
│  wagmi + viem   │    │  TypeScript  │    │  Solidity      │
└─────────────────┘    └──────────────┘    └────────────────┘
        │                                          │
        └──────────── RPC (public) ────────────────┘
```

All persistent state is on-chain. The browser holds only drafts (localStorage) and caches that can be rebuilt from chain data.

## Contract (`contracts/src/Seisin.sol`)

**State machine** with 7 states: Opened → Funded → Submitted → (Correcting ↔ Submitted) → Settled/Cancelled. Also Disputed from Submitted.

**Key properties:**
- Atomic settlement: NFT transfer + USDC payment in one transaction
- On-chain fingerprint recomputation at accept time
- No admin keys, no upgradability, no pause
- ReentrancyGuard on all external state-changing functions
- CEI pattern in `_settle` and `_unwind`

**Storage:** 5 sub-structs per deal (DealCore, DealConfig, DealState, DealTimestamps, DealFingerprints) to avoid stack-too-deep with `via_ir=true`.

**Compilation:** Requires `via_ir=true` due to struct sizes. Build time ~11 minutes. EVM version: `cancun` (validated by T13).

## Core Library (`packages/core/`)

| Module | Responsibility |
|--------|---------------|
| `types.ts` | All TypeScript types matching §10.1 |
| `abi.ts` | Contract ABI (89 entries) |
| `fingerprint.ts` | `computeFingerprint` and `computeLeaf` matching §8.4 |
| `manifest.ts` | JSON Schema validation (Ajv strict), rules M01-M08 |
| `deal.ts` | Deal assembly, state/reason labels, outcome labels, formatUSDC |
| `errors.ts` | 28 contract errors mapped to message/movedAssets/nextAction |
| `config.ts` | Deployment configuration |

## Web App (`apps/web/`)

**Stack:** Vite 6, React 18, TypeScript, wagmi v2, TanStack Query, CSS Modules.

**Routes:**
- `/` — Home with CTA
- `/new` — 5-step handover wizard
- `/mine` — Role-filtered deal listing
- `/h/:id` — Handover hub (state-aware actions)
- `/h/:id/review` — Review with verification checks
- `/h/:id/accept` — Settlement sheet with progress
- `/c/:id` — Certificate (recomputed from chain on each load)
- `/risks` — Full risk disclosure per §3.9
- `/connect` — Address sharing

**Custom hooks:**
- `useSeisinTx` — Phase machine (idle → pending → confirming → success/error) with ABI error decoding
- `useUsdcApproval` — USDC allowance check and approve flow

**Kit components:** Button, DeedPanel, HashChip, StatusChip, TxError — all use CSS custom properties from `global.css`.

## Deviations from BUILD.md

| Item | Spec | Actual | Reason |
|------|------|--------|--------|
| EVM version | paris | cancun | T13 validation — post-Paris opcodes needed |
| Deal struct | Single getDeal | 5 sub-struct getters | Stack-too-deep with via_ir |
| Editor | Included in MVP | Deferred | §11.4 cut order #1 |
| Name activation | Included in MVP | Deferred | §11.4 cut order #2 |

See `docs/decision-log.md` for the full list (D-001 through D-012).
