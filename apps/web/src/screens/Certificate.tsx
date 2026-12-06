import { useParams } from 'react-router-dom';
import { useReadContracts } from 'wagmi';
import {
  SEISIN_ABI,
  DEAL_STATES,
  REASONS,
  type DealState,
  type Reason,
  formatUSDC,
  reasonLabel,
} from '@seisin/core';
import { DeedPanel, HashChip, StatusChip } from '../kit';
import { useSeisinAddress } from '../state/contracts';

export function Certificate() {
  const { id } = useParams<{ id: string }>();
  const dealId = BigInt(id ?? '0');
  const seisin = useSeisinAddress();

  const { data, isLoading } = useReadContracts({
    contracts: [
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealCore', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealConfig', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealState', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealTimestamps', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealFingerprints', args: [dealId] },
    ],
  });

  if (isLoading) {
    return <div style={{ textAlign: 'center', padding: 'var(--space-12) 0', color: 'var(--ink-soft)' }}>Loading certificate…</div>;
  }

  const core = data?.[0]?.result as any;
  const config = data?.[1]?.result as any;
  const rawState = data?.[2]?.result as any;
  const timestamps = data?.[3]?.result as any;
  const fingerprints = data?.[4]?.result as any;

  if (!core || !rawState) {
    return <div style={{ color: 'var(--wax)', padding: 'var(--space-6)' }}>Certificate not found.</div>;
  }

  const state: DealState = DEAL_STATES[Number(rawState.state)] ?? 'None';
  const reason: Reason = REASONS[Number(rawState.reason)] ?? 'None';
  const price = config?.price as bigint;

  return (
    <div style={{ maxWidth: '680px', margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 'var(--space-6)' }}>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--text-2xl)', fontWeight: 500 }}>
          Handover Certificate
        </h1>
        <div style={{ marginTop: 'var(--space-2)' }}>
          <StatusChip state={state} />
        </div>
        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-soft)', marginTop: 'var(--space-2)' }}>
          Handover #{id} &middot; {reasonLabel(reason)}
        </p>
      </div>

      <DeedPanel clause="§ 1" title="Parties">
        <Row label="Seller" value={core.seller} mono />
        <Row label="Buyer" value={core.buyer} mono />
        <Row label="Reviewer" value={core.reviewer} mono />
      </DeedPanel>

      <DeedPanel clause="§ 2" title="Subject">
        <Row label="Circuit NFT" value={core.nft} mono />
        <Row label="Token ID" value={core.tokenId?.toString()} />
        <Row label="Container" value={core.container} mono />
      </DeedPanel>

      <DeedPanel clause="§ 3" title="Settlement">
        <Row label="Price" value={`${formatUSDC(price ?? 0n)} USDC`} />
        {fingerprints?.settled && fingerprints.settled !== '0x0000000000000000000000000000000000000000000000000000000000000000' && (
          <Row label="Fingerprint" value={fingerprints.settled} mono />
        )}
      </DeedPanel>

      <p style={{ textAlign: 'center', fontSize: 'var(--text-xs)', color: 'var(--ink-soft)', marginTop: 'var(--space-6)' }}>
        This certificate is recomputed from on-chain data on every load. &middot; Seisin &middot; Delivered means yours.
      </p>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', padding: 'var(--space-2) 0',
      borderBottom: '1px solid var(--rule)', fontSize: 'var(--text-sm)',
    }}>
      <span style={{ color: 'var(--ink-soft)' }}>{label}</span>
      {mono ? <HashChip value={value} /> : <span>{value}</span>}
    </div>
  );
}
