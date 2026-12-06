# Blockers

| ID | Date | What could not be done | Why | What is needed | Affected tests/claims | Status |
|---|---|---|---|---|---|---|
| B01 | 2026-12-05 | T9 Event history replay | X Layer public RPC intermittently down | Stable RPC or paid endpoint | T9, operator ledger, permission history display | OPEN |
| B02 | 2026-12-05 | T14 Fingerprint gas/parity test | X Layer RPC outage | Stable RPC connection | T14, fingerprint gas benchmarks | OPEN |
| B03 | 2026-12-05 | T11 USDC permit flow test | X Layer RPC outage | Stable RPC to test live permit | T11, fundWithPermit UI | OPEN |
| B04 | 2026-12-07 | Mainnet deployment | Requires human approval (gate §14.1) | Owner approval and funded deployer wallet | All mainnet evidence, deployed address | OPEN |
| B05 | 2026-12-07 | Mainnet settlement evidence | Requires real NFT, funded wallets, human approval | Owner performs demo with funded wallets | §15.1 settlement evidence | OPEN |
| B06 | 2026-12-07 | Fuzz/invariant tests (I1-I12) | via_ir compilation takes ~11 min; fork tests require stable RPC | Time and stable RPC | P4 completion | OPEN |
| B07 | 2026-12-07 | Playwright E2E suite | Requires injected test wallet against Anvil fork | Setup of scripted wallet provider | P11 | OPEN |
| B08 | 2026-12-07 | Slither analysis | Needs Slither installed and configured for via_ir contracts | Install Slither; may need workaround for via_ir | §15.1 static analysis | OPEN |
