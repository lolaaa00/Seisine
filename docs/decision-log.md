# Decision Log

### D-001 · 2026-12-04 · Product name confirmed as Seisin
Context: BUILD.md §1.1 names the product Seisin with known risk (getseisin.com exists).
Decision: Use Seisin throughout. Keep PRODUCT_NAME as a single config constant for easy rename.
Alternatives considered: Sasine (Scots form), Traditio (fallback).
Effect on spec: None; aligns with BUILD.md.
Approval: Owner's prior decision per BUILD.md.

### D-002 · 2026-12-04 · Tool versions recorded
Context: P0 setup check.
Decision: Node v22.23.5, pnpm 9.15.9, Foundry 1.7.1 (forge/anvil/cast), git 2.50.1.
Alternatives considered: None.
Effect on spec: None.
Approval: None needed.

### D-003 · 2026-12-04 · EVM version changed from paris to cancun
Context: T13 validation showed contracts use post-Paris opcodes. `paris` → `NotActivated`, `shanghai` → partial (registry calls fail), `cancun` → all pass.
Decision: Set `evm_version = "cancun"` in foundry.toml. BUILD.md §4.6 said paris "until T13 says otherwise."
Alternatives considered: shanghai (partial support only).
Effect on spec: Deviation from initial BUILD.md default; T13 outcome overrides per spec.
Approval: None needed; spec anticipated this.

### D-004 · 2026-12-04 · setOperator takes uint256 duration, not uint40 timestamp
Context: T13 bytecode scan found `setOperator(address,address,uint256)`. TTL is a duration in seconds (max `OPERATOR_TTL_MAX()` = 2592000 = 30 days), not an absolute timestamp.
Decision: Updated ISiteRegistry interface. All operator TTL values are durations.
Alternatives considered: None; this is the actual on-chain interface.
Effect on spec: BUILD.md §5.3 may reference uint40; actual is uint256.
Approval: None needed; evidence-based correction.

### D-005 · 2026-12-04 · Operator model: single operator, no delegation, voided on transfer
Context: T1-T4 results: transfer voids operators, revocation via ttl=0 works, no delegation, no self-renewal.
Decision: Settlement contract does not need to explicitly revoke operators. Transfer alone secures the buyer.
Alternatives considered: Explicit revocation before transfer (unnecessary per T1).
Effect on spec: Simplifies settlement contract.
Approval: None needed; architecture follows evidence.

### D-006 · 2026-12-04 · Registry has additional view functions not in BUILD.md
Context: Bytecode scan found: operatorOf, operatorUntil, operatorSetBy, canEdit, isOwner, opener, OPERATOR_TTL_MAX, CHUNKS_MAX, CHUNK_MAX.
Decision: Added to ISiteRegistry interface. Use canEdit for pre-flight checks, operatorOf/operatorUntil for operator ledger replay.
Alternatives considered: Ignore (would miss useful pre-flight checks).
Effect on spec: Enriches the available on-chain data for verification.
Approval: None needed.

### D-007 · 2026-12-04 · Deal storage split into 5 sub-structs; via_ir enabled
Context: Solidity 0.8.24 legacy codegen cannot handle structs with >8 ABI-encoded fields (stack-too-deep in generated assembly). BUILD.md's Deal struct has 26 fields.
Decision: Split into DealCore (6), DealConfig (9), DealState (4), DealTimestamps (6), DealFingerprints (2). Enable via_ir=true for Yul pipeline which handles deep stacks. Compilation ~3 min. Views return sub-structs (getDealCore, getDealConfig, getDealState, getDealTimestamps, getDealFingerprints). DealOpened event split into DealOpened + DealWindows. OpenParams split into OpenParams + OpenWindows + bytes scope.
Alternatives considered: Flatten to primitive args (ABI changes, worse DX), or fewer fields (spec requires all).
Effect on spec: Same on-chain semantics; view API uses multiple getters instead of one getDeal.
Approval: None needed; engineering accommodation.

### D-008 · 2026-12-07 · Frontend architecture: React + wagmi + CSS Modules
Context: P6 implementation. §4 specifies Vite + React + TypeScript + viem + wagmi, CSS Modules.
Decision: Built all screens per §3.2 route table. Kit components (Button, DeedPanel, HashChip, StatusChip, TxError) built as internal kit per §3.4. No UI library.
Alternatives considered: None; spec prescribes this stack.
Effect on spec: None.
Approval: None needed.

### D-009 · 2026-12-07 · Error catalogue covers all 28 contract errors
Context: §3.10 requires every custom error mapped to message/movedAssets/nextAction.
Decision: Implemented in `packages/core/src/errors.ts`. Added USDC pause and blacklist detection. Unknown errors show "The transaction failed and nothing moved" per spec.
Alternatives considered: None.
Effect on spec: Implements §3.10.
Approval: None needed.

### D-010 · 2026-12-07 · Deployment deferred pending owner approval
Context: §14.1 requires explicit human approval for any mainnet transaction. Deploy script is ready.
Decision: `contracts/script/Deploy.s.sol` created with all constructor parameters read from env. Will not execute without owner running it with funded keystore.
Alternatives considered: None; approval gate is mandatory.
Effect on spec: None; follows §14.1.
Approval: Required before execution.

### D-011 · 2026-12-07 · P8 partial: wired all tx actions except editor
Context: Deadline day. §11.4 cut order removes editor and name activation first.
Decision: Wired all contract actions into UI: fund (with USDC approval), submit, cancel, expire, requestChanges, decline, openDispute, resolve (release/refund), payout/refund/receiver address setters. Editor (§3.7) deferred per §11.4 cut #1. Certificate enriched with fee breakdown, timeline, limitations, and print stylesheet per §9.5.
Alternatives considered: None; cutting editor before core settlement UX is per §11.4.
Effect on spec: Editor listed in known limitations §15.2.
Approval: None needed.

### D-012 · 2026-12-07 · P10 partial: outcome labels, claims ladder tests, banned-word lint, verify-evidence script
Context: Deadline day. §9.4 requires outcome label mapping and claims ladder truth table. §3.9 requires banned-word lint.
Decision: Moved outcomeLabel and outcomeSealText into @seisin/core for testability. Added 26 outcome label tests covering every state/reason combination per §9.4. Added banned-word lint (35 tests) scanning all web source files for the 7 banned phrases from §3.9, with exceptions for negated usage ("not been audited", "does not guarantee"). Created tools/verify-evidence.ts for reading deal evidence from on-chain data. Updated Risks page with all 9 mandatory §3.9 disclosures.
Alternatives considered: None.
Effect on spec: Implements P10 outcome labels and P12 copy review requirements.
Approval: None needed.

### D-013 · 2026-12-07 · P12 visual refinement: Beta strip, Seal, RegisterStrip, footer, Reviewer page
Context: Deadline day. §3.3 requires Beta strip on all pages, §3.4 requires Seal SVG and RegisterStrip components, §3.3 requires footer with contract address. §9.5 Certificate requires evidence export and verification steps. Reviewer needs a dedicated evidence page (/r/:id).
Decision: Added BetaStrip (§3.3), Seal SVG with 6 variants (§3.4), RegisterStrip (§3.4), Layout footer, Reviewer page. Certificate upgraded with Seal, evidence JSON export (seisin.evidence.v1 schema), and "Verify this yourself" section. Accessibility: aria-live on TxError, semantic landmarks, aria-labels.
Alternatives considered: None; all required by spec.
Effect on spec: Implements P12 visual requirements and completes Certificate per §9.5.
Approval: None needed.

### D-014 · 2026-12-07 · Final polish: Toast, wizard validation, print stylesheet
Context: Deadline day final push. Certificate copy button had no feedback. NewHandover wizard allowed advancing with empty/invalid fields. Certificate print output was minimal.
Decision: Added Toast component (provider pattern with useToast hook). Added step validation to NewHandover (address validation on steps 0/1, price > 0 on step 1). Expanded Certificate print stylesheet (full black-on-white, hidden action buttons). Added @types/node to fix lint. 100 Vitest tests all pass.
Alternatives considered: None; all polish items for submission quality.
Effect on spec: No spec changes. Improves UX quality for §3.4 visual direction.
Approval: None needed.

### D-015 · 2026-12-07 · UX hardening: wallet balances, fund disclosure, error states, Review mobile
Context: Deadline day. §3.3 header spec requires USDC/OKB balances. PR-16 requires Fund button disabled until disclosure read. §3.8 requires proper error states. §3.4 requires Review mobile tabs.
Decision: Added useWalletBalances hook (reads native OKB balance and ERC-20 USDC balance). Fund disclosure gate uses Disclosure onOpen callback. Created ErrorState component for not-found and connection errors. Review screen uses mobile tab bar below 768px with sticky decision bar. 103 Vitest tests all pass.
Alternatives considered: None; all required by spec sections.
Effect on spec: Implements PR-16 fund disclosure gate, §3.3 header balances, §3.8 error states, §3.4 Review mobile layout.
Approval: None needed.
