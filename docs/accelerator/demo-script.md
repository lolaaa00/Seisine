# Demo Script (target: 3 minutes)

## 0:00 — The Problem
"A freelancer builds a website. The client pays. But who actually controls the site? Seisin answers that with three words: Verify. Transfer. Own."

Show: Home screen with the tagline "Delivered means yours."

## 0:20 — Seller's View
- Navigate to `/new` — the 5-step handover wizard
- Show the Site step: Circuit NFT address, token ID
- Show the Terms step: buyer address, reviewer, price, deadlines
- Show the Pre-flight summary
- Click "Open handover" — wallet confirms, NFT transferred to contract

## 0:45 — Buyer Funds, Seller Submits
- Switch to buyer wallet
- Navigate to `/h/:id` — HandoverHub shows "Fund X USDC"
- Click Fund — USDC approval + fund transaction
- Switch to seller wallet — Hub shows "Submit for review"
- Click Submit — site files are fingerprinted on-chain

## 1:10 — Buyer Verifies and Requests a Change
- Switch to buyer wallet
- Navigate to `/h/:id/review`
- Show verification checks in the left panel
- Request a change with a note
- Show the round counter incrementing
- Seller corrects and resubmits

## 1:50 — Accept: One Transaction
- Buyer clicks Accept on `/h/:id/accept`
- Show the 4-step progress (checking site, moving NFT, paying seller, done)
- Point to the explorer: NFT Transfer and USDC Transfer in the same transaction
- "One transaction. Verified. Settled."

## 2:15 — Editor (if implemented)
- Two edits published from the buyer's wallet
- Or: "The editor is in progress — the buyer can edit through TapeOut directly"

## 2:40 — Certificate
- Navigate to `/c/:id`
- Show the outcome seal: "FULLY HANDED OVER"
- Show parties, settlement breakdown, timeline, limitations
- Show the Verify Yourself section
- Run `tools/verify-evidence.ts` — matches the certificate

## 2:55 — Failure Path
- Show a deal where the site was changed after submission
- Accept is refused with "The site changed after it was submitted"
- Or: Show the unwind after deadline expiry — USDC refunded, NFT returned

## Closing
"Seisin. Delivered means yours. Built on X Layer and TapeOut DeWEB."
