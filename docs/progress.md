# Progress

## 2026-12-04 · Phase P0 — Setup and inspection
Done:
- Git repo initialized, directory structure per §4.6
- Tool versions: Node v22.23.5, pnpm 9.15.9, Foundry 1.7.1, git 2.50.1
- pnpm workspace, Foundry project, config/validation.json, .env.example

## 2026-12-04 · Phase P1 — Technical validation
Done:
- T13: Infrastructure verified (addresses, implementations, cancun EVM, USDC v2 w/ permit)
- T8: Custody round trip passes; contract holders can write; custody mode confirmed
- T5: Deterministic file listing; boundary clamping works
- T6: Metadata changes on every write; sha256Hash is content-dependent
- T1: Transfer VOIDS operator access
- T2: Revocation via ttl=0 works
- T3: No operator delegation
- T4: No self-renewal, no third-party renewal
- T15: putFile does not create operators
- All 19 fork tests pass with cancun EVM

Deferred (RPC outage):
- T9: Event history replay
- T14: Fingerprint gas/parity
- T11: USDC permit flow

## 2026-12-04 · Phase P2 — Architecture decisions
Done:
- D-003: EVM cancun (from paris)
- D-004: setOperator takes uint256 duration, max 2592000
- D-005: Operator model — single, no delegation, voided on transfer
- D-006: Registry additional view functions
- D-007: Deal struct split into 5 sub-structs; via_ir enabled

## 2026-12-04 · Phase P3 — Settlement contract
Done:
- Seisin.sol implemented: full state machine, atomic settlement, fingerprinting, custody
- Compiles successfully with via_ir=true (~3 min)
- All spec functions: open, fund, fundWithPermit, submit, accept, requestChanges, decline, openDispute, resolve, cancel, expire
- Address setters: setSellerPayout, setBuyerRefund, setBuyerReceiver
- Views: getDealCore, getDealConfig, getDealState, getDealTimestamps, getDealFingerprints, dealsOf, dealCount, quoteFee, computeFingerprint
- ReentrancyGuard on all state-changing external functions
- CEI pattern in _settle and _unwind

## 2026-12-05 · Phase P4 — Contract tests
Done:
- 61 unit tests all pass (12 test suites)
- Coverage: open (11 tests), fund (6), submit (6), accept (6), changes (4), decline (1), dispute (8), cancel (4), expire (6), payout setters (4), views (4), fee (1), zero-fee (1)
- Tests cover: success paths, access control, wrong-state reverts, deadline enforcement, 2-round correction flow, dispute resolution (release + refund), fee math at 1% and 0%, expiry from every applicable state
- Compilation via_ir: 662s, test execution: 45ms

Remaining P4 work (not yet done):
- Fuzz tests (random sequences)
- Invariant tests (I1-I12)
- Fork tests with G1 gate
- Gas snapshots for accept/submit at 1, 20, 40 files

## 2026-12-05 · Phase P5 — Core TypeScript library
Done:
- types.ts: all §10.1 types (Deal, DeploymentConfig, FileEntry, Certificate, Manifest, etc.)
- fingerprint.ts: computeFingerprint and computeLeaf matching §8.4 exactly (META + CONTENT modes)
- manifest.ts: JSON Schema validation (Ajv strict), rules M01-M05, M07-M08
- deal.ts: assembleDeal (raw struct → Deal), state/reason labels, formatUSDC, isTerminal
- abi.ts: ABI extracted from compiled artifacts (89 entries)
- schema/manifest.v1.schema.json: full JSON Schema per §8.2
- 19 Vitest tests pass (fingerprint parity, deal assembly, formatUSDC)

## 2026-12-05 · Phase P6 — Frontend
Done:
- apps/web scaffolded: Vite + React 18 + wagmi + TanStack Query
- CSS custom properties per §3.4 visual direction
- Kit components: Button, DeedPanel, HashChip, StatusChip
- Layout with wallet connect/disconnect
- Home screen with CTA
- wagmi config with X Layer chain
- Mine screen (/mine): role tabs (seller/buyer/reviewer), deal listing from contract reads
- HandoverHub (/h/:id): state-aware hub with "What happens next", role-based actions (fund, submit, cancel), terms and register panels, fingerprint display
- NewHandover (/new): 5-step wizard (Site, Terms, Manifest, Pre-flight, Open), draft persistence in localStorage, export/import JSON, contract open call
- Review (/h/:id/review): preview + checks split layout, decision bar (accept/changes/dispute)
- Accept (/h/:id/accept): settlement sheet with 4-line progress, risk recap, confirm flow
- Certificate (/c/:id): read-only certificate recomputed from chain
- Risks (/risks): plain-language risk statement per §3.9
- Connect (/connect): address sharing with copy button
- All routes wired in main.tsx router
- TypeScript type-checks cleanly; Vite production build succeeds (578 KB gzip 177 KB)

## 2026-12-07 · Phase P7 — Transaction orchestration (started)
Done:
- errors.ts: Full §3.10 error catalogue — all 28 contract errors mapped to message/movedAssets/nextAction
- decodeContractError and decodeRevertReason (USDC pause, blacklist detection)
- useSeisinTx hook: phase machine (idle→pending→confirming→success/error), user rejection handling, error decoding from both ABI and string matching
- useUsdcApproval hook: allowance/balance reads, needs-approval check, approve flow
- TxError component: inline error display with message, moved assets, next action, dismiss
- All type-checks pass; 19 Vitest tests pass

## 2026-12-07 · Phase P7 — Transaction orchestration (continued)
Done:
- Wired useSeisinTx hook into HandoverHub: fund (with USDC approval two-step), submit, cancel
- TxError component displayed inline on failure with decoded error message
- Link-based navigation for Review and Certificate actions

## 2026-12-07 · Deployment prep and demo
Done:
- contracts/script/Deploy.s.sol: full deployment script reading all constructor params from env
- demo/cafe-site: 4 static files (index.html, menu.html, contact.html, style.css) + manifest
- docs/blockers.md: 8 blockers documented (RPC-dependent tests, mainnet deployment, Playwright, Slither)
- docs/decision-log.md: D-008 through D-010 added

## 2026-12-07 · Phase P8 — Wallet and settlement integration (partial)
Done:
- Review screen: wired requestChanges, decline, openDispute via useSeisinTx; note field with 1000-byte limit; round counter display
- Accept screen: upgraded to useSeisinTx for error decoding; added fee/net breakdown; 4-line progress driven by tx phase
- HandoverHub: added expire action for all expired states; seller openDispute after review deadline; reviewer resolve (release/refund); address setters (payout, refund, receiver) with inline form; refetch after success
- Certificate: enriched per §9.5 — seal with outcome label, parties with receiver, fee/net breakdown, timeline, limitations section, verify-yourself section, print stylesheet
- Responsive CSS: mobile-first layout at 360px (stacking header, full-width actions, vertical term rows); typography scale reduction below 480px

## 2026-12-07 · Phase P10 — Certificate (partial)
Done:
- outcomeLabel and outcomeSealText moved to @seisin/core for unit testability
- 26 outcome label tests: every DealState × Reason combination mapped per §9.4
- Banned-word lint: 35 tests scanning all apps/web/src files for 7 forbidden phrases from §3.9
- Allowed exceptions for negated usage (e.g. "not been audited", "does not guarantee")
- tools/verify-evidence.ts: reads deal evidence from on-chain, prints structured report
- 80 Vitest tests total, all passing

## 2026-12-07 · Phase P12 — Copy review (partial)
Done:
- Risks page updated with all 9 mandatory §3.9 disclosures:
  (1) beta/not audited, (2) contract holds USDC, (3) Circle pause/blacklist,
  (4) OKB gas, (5) public chain history, (6) seller keeps copy,
  (7) "transferred" = control token, (8) no quality judgment, (9) wrong address = permanent loss
- Banned-word lint validates no forbidden claims in web source

## 2026-12-07 · Phase P12 — Visual refinement (continued)
Done:
- BetaStrip component: "Beta · not independently audited · deal limit 25 USDC" on all pages (§3.3)
- Seal SVG component: circle with key-and-gable glyph, 6 variants per §3.4 (none, verified, transferred, closed, limited, unknown)
- RegisterStrip component: ruled register entries with date/event/tx link per §3.4
- Certificate upgraded per §9.5: Seal integration, evidence JSON export (seisin.evidence.v1), "Verify this yourself" section with steps, Asset/Deal/Settlement sections split
- Footer added to Layout: Risks link, Source repo link, contract address with explorer link, version
- Nav updated: Risks link added per §3.3
- Reviewer page (/r/:id): full evidence view with deal terms, fingerprints, timeline, decision panel
- Accessibility: aria-live on TxError, role="alert", nav aria-label, footer role="contentinfo", Seal aria-label
- 88 Vitest tests passing; production build 751 KB / 230 KB gzip

## 2026-12-07 · Phase P12 — Final polish
Done:
- Toast component: provider + useToast hook, auto-dismiss after 2s, respects prefers-reduced-motion
- Certificate: "Copy link" button now shows toast feedback
- NewHandover wizard: step validation (addresses, price) prevents advancing with invalid data
- NewHandover wizard: inline error messages on NFT address field
- Certificate print stylesheet: full print-friendly styling (black text, hidden action buttons)
- @types/node added to core package (lint fix for node:fs imports in tests)
- 100 Vitest tests passing; production build 758 KB / 232 KB gzip
- All lint checks pass (tsc --noEmit in both core and web)

## 2026-12-07 · Phase P12 — UX hardening
Done:
- Wallet balance display in header (USDC + OKB) per §3.3
- Fund disclosure gate: Fund button disabled until buyer reads disclosure panel (PR-16)
- Disclosure onOpen callback
- ErrorState component: proper error display with wax icon, title, message, action
- HandoverHub and Certificate error states upgraded (not found, connection failed)
- Review screen: mobile tab bar (Preview / Checks) below 768px with sticky decision bar
- Review screen: Skeleton loading state
- 103 Vitest tests passing; production build 764 KB / 234 KB gzip

## 2026-12-07 · Phase P12 — Final deadline polish
Done:
- 404 catch-all route (NotFound screen with ErrorState)
- "Share address" link added to nav for connected users (§3.3)
- Accept screen: Skeleton loading state replaces plain text
- Print stylesheet: BetaStrip, header, footer, network guard hidden when printing
- Global print override: white background, black text
- Home: Connect wallet panel with explanatory text (§3.8 wallet-not-connected state)
- Mine: proper not-connected state with EmptyState + explanation, Skeleton loading
- Register strip: mobile collapse to current-step summary with "All steps" expander (§3.4 under 768px)
- Review and Accept breadcrumbs now show StatusChip per §3.3
- Note privacy warning per §3.7 ("Do not include personal or private information")
- 105 Vitest tests passing; production build 765 KB / 234 KB gzip
- Verified: no horizontal scroll at 360px

## 2026-12-07 · Phase P12 — Final session (accessibility + build metadata)
Done:
- Disclosure component: fixed aria-labelledby (was undefined, now links to trigger button)
- Certificate footer: build ID and ISO timestamp per §9.5 item 12
- Vite define: __APP_BUILD_ID__ from env or date stamp
- verify:all script scoped to unit tests (fork tests require RPC, documented in blockers)
- All green: 105 Vitest, lint clean, 61 Foundry unit tests

## Status summary (2026-12-07, deadline day)

### Completed
- P0: Setup and repo structure
- P1: Technical validation (T1-T8, T13, T15 passed; T5, T6 passed; T9, T11, T14 deferred due to RPC)
- P2: Architecture decisions (D-001 through D-010)
- P3: Settlement contract (Seisin.sol, 718 lines, full lifecycle)
- P4: Unit tests (61 tests, 12 suites, all passing)
- P5: Core TypeScript library (types, fingerprint, manifest, deal, abi, errors; 105 Vitest tests)
- P6: Frontend foundation (all §3.2 routes, 15 kit components, wagmi integration, CSS per §3.4)
- P7: Transaction orchestration (error catalogue, tx hooks, USDC approval, error display)
- P8: Wallet integration (all actions wired: fund, submit, accept, cancel, expire, dispute, resolve, address setters)
- P10: Certificate (outcome labels, evidence export, seal, verification steps)
- P12: Visual refinement (BetaStrip, Seal, RegisterStrip, Toast, Skeleton, Disclosure, print stylesheet)
- Deploy script ready
- Demo site ready

### Blocked (requires human action)
- Mainnet deployment: requires owner approval and funded wallet (B04)
- Mainnet settlement evidence: requires real NFT and funded wallets (B05)
- T9/T11/T14: require stable X Layer RPC (B01-B03)
- Fuzz/invariant tests: compilation time + RPC stability (B06)
- Playwright E2E: requires injected wallet setup (B07)
- Slither: needs installation (B08)

### Known limitations (§15.2)
1. No independent audit of the contract
2. Registry implementation can be upgraded by TapeOut; Seisin detects changes but cannot prevent them
3. Permission history depends on RPC log availability (T9 not yet validated)
4. USDC is centrally controlled: pause/blacklist can delay settlement
5. Reviewer is chosen by the parties; contract limits decisions but cannot ensure reliability
6. Product does not prove seller kept no copy, content is lawful, or domain is available
7. Contract-wallet receivers cannot be attributed a first edit
8. Items cut under §11.4: Playwright E2E suite, Slither analysis, mainnet deployment evidence, editor (§3.7), name activation
9. Fuzz/invariant tests not run (compilation time + RPC instability)
10. Mainnet deployment requires owner approval and funded wallets
