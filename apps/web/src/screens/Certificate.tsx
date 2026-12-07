import { useParams, Link } from 'react-router-dom';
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
import { DeedPanel, HashChip, StatusChip, Button } from '../kit';
import { useSeisinAddress } from '../state/contracts';
import s from './Certificate.module.css';

function outcomeLabel(state: DealState, reason: Reason): string {
  if (state === 'Settled' && reason === 'BuyerAccepted') return 'FULLY HANDED OVER';
  if (state === 'Settled' && reason === 'ReviewerReleased') return 'HANDED OVER (REVIEWER RELEASED)';
  if (state === 'Cancelled') return `CANCELLED — ${reasonLabel(reason)}`;
  return 'PENDING';
}

function formatBlockDate(ts: number): string {
  if (!ts) return '—';
  return new Date(ts * 1000).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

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
    return <div className={s.loading}>Loading certificate…</div>;
  }

  const core = data?.[0]?.result as any;
  const config = data?.[1]?.result as any;
  const rawState = data?.[2]?.result as any;
  const timestamps = data?.[3]?.result as any;
  const fingerprints = data?.[4]?.result as any;

  if (!core || !rawState) {
    return <div className={s.notFound}>Certificate not found.</div>;
  }

  const state: DealState = DEAL_STATES[Number(rawState.state)] ?? 'None';
  const reason: Reason = REASONS[Number(rawState.reason)] ?? 'None';
  const price = config?.price as bigint;
  const feeBps = config?.feeBps ? Number(config.feeBps) : 0;
  const fee = price ? (price * BigInt(feeBps)) / 10000n : 0n;
  const net = price ? price - fee : 0n;
  const outcome = outcomeLabel(state, reason);

  return (
    <div className={s.page}>
      <div className={s.seal}>
        <div className={s.sealIcon}>⚖</div>
        <h1 className={s.sealTitle}>Instrument of Handover</h1>
        <div className={s.sealNumber}>No. {id}</div>
        <div className={s.outcome} data-state={state === 'Settled' ? 'settled' : state === 'Cancelled' ? 'cancelled' : 'pending'}>
          {outcome}
        </div>
      </div>

      <DeedPanel clause="§ 1" title="Parties">
        <Row label="Seller" value={core.seller} mono />
        <Row label="Buyer" value={core.buyer} mono />
        <Row label="Receiver" value={config.buyerReceiver} mono />
        <Row label="Reviewer" value={core.reviewer} mono />
      </DeedPanel>

      <DeedPanel clause="§ 2" title="Subject">
        <Row label="Circuit NFT" value={core.nft} mono />
        <Row label="Token ID" value={core.tokenId?.toString()} />
        <Row label="Container" value={core.container} mono />
      </DeedPanel>

      <DeedPanel clause="§ 3" title="Settlement">
        <Row label="Price" value={`${formatUSDC(price ?? 0n)} USDC`} />
        <Row label="Net to seller" value={`${formatUSDC(net)} USDC`} />
        {fee > 0n && <Row label="Fee" value={`${formatUSDC(fee)} USDC (${feeBps / 100}%)`} />}
        {fingerprints?.settled && fingerprints.settled !== '0x0000000000000000000000000000000000000000000000000000000000000000' && (
          <Row label="Fingerprint" value={fingerprints.settled} mono />
        )}
        <Row label="Round" value={rawState.round?.toString() ?? '0'} />
      </DeedPanel>

      <DeedPanel clause="§ 4" title="Timeline">
        {timestamps?.openedAt > 0 && <Row label="Opened" value={formatBlockDate(Number(timestamps.openedAt))} />}
        {timestamps?.fundBy > 0 && <Row label="Fund deadline" value={formatBlockDate(Number(timestamps.fundBy))} />}
        {timestamps?.submitBy > 0 && <Row label="Submit deadline" value={formatBlockDate(Number(timestamps.submitBy))} />}
        {timestamps?.reviewBy > 0 && <Row label="Review deadline" value={formatBlockDate(Number(timestamps.reviewBy))} />}
      </DeedPanel>

      <DeedPanel clause="§ 5" title="Contract">
        <Row label="Seisin contract" value={seisin} mono />
        <Row label="Deal ID" value={id ?? '—'} />
        <Row label="State" value={state} />
        <Row label="Reason" value={reasonLabel(reason)} />
      </DeedPanel>

      <DeedPanel clause="§ 6" title="Limitations">
        <ul className={s.limitations}>
          <li>This certificate states only what on-chain evidence supports. It does not prove the seller authored the content, kept no copy, or that the content is lawful.</li>
          <li>The registry implementation can be upgraded by TapeOut; Seisin detects changes but cannot prevent them.</li>
          <li>USDC is centrally controlled: a pause or blacklist can delay settlement.</li>
          <li>The Reviewer is chosen by the parties; the contract limits decisions but cannot ensure reliability.</li>
          <li>Permission history depends on RPC log availability and may be incomplete.</li>
        </ul>
      </DeedPanel>

      <div className={s.verifySection}>
        <p>To verify this certificate, read the contract state at the Seisin address above with deal ID {id}.</p>
        <div className={s.verifyActions}>
          <Link to={`/h/${id}`}><Button variant="secondary">View handover</Button></Link>
          <Button variant="secondary" onClick={() => navigator.clipboard.writeText(window.location.href)}>
            Copy link
          </Button>
        </div>
      </div>

      <div className={s.footer}>
        <span>Seisin &middot; Delivered means yours.</span>
        <span>Recomputed from on-chain data at {new Date().toLocaleString('en-GB')}.</span>
      </div>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className={s.row}>
      <span className={s.rowLabel}>{label}</span>
      {mono ? <HashChip value={value} /> : <span>{value}</span>}
    </div>
  );
}
