# Accelerator Submission — Seisin

## Problem

A small business pays a freelancer for a website and has no proof of what it received or who controls it. Existing options move money but never transfer verified control of the thing itself.

## What We Built

**Seisin** is verified website handover on X Layer and TapeOut DeWEB.

The buyer verifies the site's files against cryptographic fingerprints. One atomic transaction swaps the Circuit NFT (which controls the site) for USDC. The buyer then owns and can edit the site independently. A Handover Certificate records exactly what was verified, transferred, and paid.

## How It Uses X Layer

- **Settlement contract** deployed on X Layer (chain 196)
- **USDC** for payment (native on X Layer)
- **OKB** for gas
- **Atomic settlement**: NFT transfer + USDC payment in one transaction, verified on the X Layer explorer

## How It Uses TapeOut

- **DeWEB containers**: The site's files are stored on-chain in TapeOut containers
- **Circuit NFTs**: ERC-721 tokens that control site containers — transferring the NFT transfers the site
- **Registry reads**: File hashes are read from the TapeOut registry for verification
- **On-chain fingerprints**: Computed from the registry at settlement time to prove the site hasn't changed

## What Is Verified

- 9 of 15 validation tests passed against live X Layer infrastructure
- 61 Foundry contract unit tests (all passing)
- 80 Vitest core + UI lint tests (all passing)
- Banned-word lint ensures no misleading claims
- Outcome label tests cover every state/reason per §9.4 claims ladder

## What Is Real vs. Not Built

### Real and working
- Full settlement contract with all lifecycle actions
- Web app with all deal screens and transaction flows
- Error catalogue with 28 user-facing error messages
- Certificate with outcome labels, fee breakdown, timeline, limitations
- Responsive layout (360px–1440px)
- Risk disclosures per §3.9

### Not built (documented as limitations)
- Editor: cut per §11.4 — buyer can edit through TapeOut directly
- Name activation: cut per §11.4
- Mainnet deployment: requires funded wallets (approval gate)
- Independent audit: not done
- Fuzz/invariant tests: not run due to compilation time

## Team

Solo build with AI assistance (Claude Code).

## Links

- Repository: https://github.com/lolaaa00/Seisine
- Specification: BUILD.md in the repository
- Known limitations: docs/progress.md § Known limitations
