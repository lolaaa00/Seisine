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
  outcomeSealText,
} from '@seisin/core';
import { DeedPanel, HashChip, Button, Seal, Skeleton, useToast, ErrorState } from '../kit';
import type { SealLevel } from '../kit/Seal';
import { useSeisinAddress } from '../state/contracts';
import s from './Certificate.module.css';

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

function sealLevel(state: DealState, reason: Reason): SealLevel {
  if (state === 'Settled' && reason === 'BuyerAccepted') return 'closed';
  if (state === 'Settled' && reason === 'ReviewerReleased') return 'limited';
  if (state === 'Settled') return 'transferred';
  if (state === 'Cancelled') return 'none';
  return 'unknown';
}

function buildEvidenceExport(
  id: string,
  seisin: string,
  core: any,
  config: any,
  rawState: any,
  timestamps: any,
  fingerprints: any,
  state: DealState,
  reason: Reason,
) {
  return {
    schema: 'seisin.evidence.v1',
    chainId: 196,
    contract: seisin,
    dealId: Number(id),
    outcome: outcomeSealText(state, reason),
    parties: {
      seller: core.seller,
      buyer: core.buyer,
      receiver: config.buyerReceiver,
      reviewer: core.reviewer,
    },
    asset: {
      nft: core.nft,
      tokenId: core.tokenId?.toString(),
      container: core.container,
    },
    settlement: {
      price: formatUSDC(config.price ?? 0n),
      currency: 'USDC',
      feeBps: config.feeBps ? Number(config.feeBps) : 0,
      round: rawState.round?.toString() ?? '0',
    },
    fingerprints: {
      submitted: fingerprints?.submitted ?? null,
      settled: fingerprints?.settled ?? null,
    },
    timestamps: {
      openedAt: timestamps?.openedAt ? Number(timestamps.openedAt) : null,
      fundBy: timestamps?.fundBy ? Number(timestamps.fundBy) : null,
      submitBy: timestamps?.submitBy ? Number(timestamps.submitBy) : null,
      reviewBy: timestamps?.reviewBy ? Number(timestamps.reviewBy) : null,
    },
    generatedAt: new Date().toISOString(),
  };
}

export function Certificate() {
  const { id } = useParams<{ id: string }>();
  const dealId = BigInt(id ?? '0');
  const seisin = useSeisinAddress();
  const toast = useToast();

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
    return <div className={s.loading}><Skeleton lines={6} /></div>;
  }

  const core = data?.[0]?.result as any;
  const config = data?.[1]?.result as any;
  const rawState = data?.[2]?.result as any;
  const timestamps = data?.[3]?.result as any;
  const fingerprints = data?.[4]?.result as any;

  if (!core || !rawState) {
    return <ErrorState title="Certificate not found" message={`There is no certificate for deal ${id}. The handover may still be in progress.`} action={{ label: 'Go home', to: '/' }} />;
  }

  const state: DealState = DEAL_STATES[Number(rawState.state)] ?? 'None';
  const reason: Reason = REASONS[Number(rawState.reason)] ?? 'None';
  const price = config?.price as bigint;
  const feeBps = config?.feeBps ? Number(config.feeBps) : 0;
  const fee = price ? (price * BigInt(feeBps)) / 10000n : 0n;
  const net = price ? price - fee : 0n;
  const outcome = outcomeSealText(state, reason);
  const level = sealLevel(state, reason);

  const handleExportEvidence = () => {
    const evidence = buildEvidenceExport(id ?? '0', seisin, core, config, rawState, timestamps, fingerprints, state, reason);
    const blob = new Blob([JSON.stringify(evidence, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seisin-evidence-${id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={s.page}>
      <div className={s.sealBlock}>
        <Seal level={level} size={80} />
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

      <DeedPanel clause="§ 2" title="Asset">
        <Row label="Circuit NFT" value={core.nft} mono />
        <Row label="Token ID" value={core.tokenId?.toString()} />
        <Row label="Container" value={core.container} mono />
      </DeedPanel>

      <DeedPanel clause="§ 3" title="Deal">
        <Row label="Deal ID" value={id ?? '—'} />
        <Row label="Price" value={`${formatUSDC(price ?? 0n)} USDC`} />
        <Row label="Net to seller" value={`${formatUSDC(net)} USDC`} />
        {fee > 0n && <Row label="Fee" value={`${formatUSDC(fee)} USDC (${feeBps / 100}%)`} />}
        <Row label="Round" value={rawState.round?.toString() ?? '0'} />
      </DeedPanel>

      <DeedPanel clause="§ 4" title="Settlement">
        {fingerprints?.settled && fingerprints.settled !== '0x0000000000000000000000000000000000000000000000000000000000000000' && (
          <Row label="Fingerprint" value={fingerprints.settled} mono />
        )}
        {fingerprints?.submitted && fingerprints.submitted !== '0x0000000000000000000000000000000000000000000000000000000000000000' && (
          <Row label="Submitted fingerprint" value={fingerprints.submitted} mono />
        )}
        <Row label="State" value={state} />
        <Row label="Reason" value={reasonLabel(reason)} />
      </DeedPanel>

      <DeedPanel clause="§ 5" title="Timeline">
        {timestamps?.openedAt > 0 && <Row label="Opened" value={formatBlockDate(Number(timestamps.openedAt))} />}
        {timestamps?.fundBy > 0 && <Row label="Fund deadline" value={formatBlockDate(Number(timestamps.fundBy))} />}
        {timestamps?.submitBy > 0 && <Row label="Submit deadline" value={formatBlockDate(Number(timestamps.submitBy))} />}
        {timestamps?.reviewBy > 0 && <Row label="Review deadline" value={formatBlockDate(Number(timestamps.reviewBy))} />}
      </DeedPanel>

      <DeedPanel clause="§ 6" title="Contract">
        <Row label="Seisin contract" value={seisin} mono />
        <Row label="Chain" value="X Layer (196)" />
      </DeedPanel>

      <DeedPanel clause="§ 7" title="Limitations">
        <ul className={s.limitations}>
          <li>This certificate states only what on-chain evidence supports. It does not prove the seller authored the content, kept no copy, or that the content is lawful.</li>
          <li>The registry implementation can be upgraded by TapeOut; Seisin detects changes but cannot prevent them.</li>
          <li>USDC is centrally controlled: a pause or blacklist can delay settlement.</li>
          <li>The Reviewer is chosen by the parties; the contract limits decisions but cannot ensure reliability.</li>
          <li>Permission history depends on RPC log availability and may be incomplete.</li>
        </ul>
      </DeedPanel>

      <div className={s.verifySection}>
        <h2 className={s.verifyTitle}>Verify this yourself</h2>
        <p>Read the contract state at the Seisin address above with deal ID {id}. You can also export the evidence as JSON and re-verify independently.</p>
        <ol className={s.verifySteps}>
          <li>Connect to X Layer (chain ID 196) with any RPC.</li>
          <li>Call <code>getDealCore({id})</code>, <code>getDealState({id})</code>, and the other getters on the Seisin contract.</li>
          <li>Compare the returned values against this certificate.</li>
        </ol>
        <div className={s.verifyActions}>
          <Link to={`/h/${id}`}><Button variant="secondary">View handover</Button></Link>
          <Button variant="secondary" onClick={handleExportEvidence}>
            Export evidence JSON
          </Button>
          <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(window.location.href); toast('Link copied'); }}>
            Copy link
          </Button>
        </div>
      </div>

      <div className={s.certFooter}>
        <span>Seisin &middot; Delivered means yours.</span>
        <span>Recomputed from on-chain data at {new Date().toLocaleString('en-GB')}.</span>
        <span>v0.1.0-beta</span>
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
