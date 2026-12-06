import { DeedPanel } from '../kit';

export function Risks() {
  return (
    <div style={{ maxWidth: '680px', margin: '0 auto' }}>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--text-2xl)', fontWeight: 500, marginBottom: 'var(--space-6)' }}>
        Risks and limits
      </h1>

      <DeedPanel clause="§ 1" title="What Seisin does">
        <p style={{ fontSize: 'var(--text-sm)', lineHeight: 1.6 }}>
          Seisin verifies the files stored in a TapeOut DeWEB container, then atomically
          swaps the container's Circuit NFT for USDC in a single transaction. The buyer
          receives the NFT (and therefore control of the container); the seller receives
          USDC. This is called a <strong>handover</strong>.
        </p>
      </DeedPanel>

      <DeedPanel clause="§ 2" title="What Seisin does not do">
        <ul style={{ fontSize: 'var(--text-sm)', lineHeight: 1.8, paddingLeft: 'var(--space-6)' }}>
          <li>Seisin does not judge whether a website is good, useful, original or valuable.</li>
          <li>Seisin does not guarantee that a domain name points to the site, or that it will continue to do so.</li>
          <li>Seisin does not verify that images or text are free from copyright.</li>
          <li>Seisin does not prove the seller authored the content or kept no copy.</li>
          <li>Seisin does not audit what the site does in a browser beyond a static file scan.</li>
        </ul>
      </DeedPanel>

      <DeedPanel clause="§ 3" title="Smart contract risks">
        <ul style={{ fontSize: 'var(--text-sm)', lineHeight: 1.8, paddingLeft: 'var(--space-6)' }}>
          <li>The contract has not been independently audited.</li>
          <li>A bug in the contract could lock or lose funds.</li>
          <li>If USDC is globally paused, no payments or refunds can be processed until it unpauses.</li>
          <li>If a party's address is blacklisted by USDC, their payment will revert. They can change their payout address.</li>
          <li>X Layer is a relatively new network. Network outages could delay transactions.</li>
        </ul>
      </DeedPanel>

      <DeedPanel clause="§ 4" title="Deal limits">
        <p style={{ fontSize: 'var(--text-sm)', lineHeight: 1.6 }}>
          During beta, each deal is limited to a maximum price read from the contract.
          This limit may be changed by the contract owner.
        </p>
      </DeedPanel>

      <DeedPanel clause="§ 5" title="Verification limits">
        <ul style={{ fontSize: 'var(--text-sm)', lineHeight: 1.8, paddingLeft: 'var(--space-6)' }}>
          <li>Verification checks that files in the container match their recorded hashes. It does not detect malicious JavaScript or tracking code.</li>
          <li>If the registry contract has a bug, the hash data it reports could be wrong.</li>
          <li>The fingerprint proves the state at a point in time. The site could change after verification and before settlement, though the contract re-reads state at settlement time.</li>
        </ul>
      </DeedPanel>

      <p style={{ textAlign: 'center', fontSize: 'var(--text-xs)', color: 'var(--ink-soft)', marginTop: 'var(--space-6)' }}>
        Seisin &middot; Delivered means yours.
      </p>
    </div>
  );
}
