import { useParams, Link } from 'react-router-dom';
import { useAccount, useReadContracts } from 'wagmi';
import {
  SEISIN_ABI,
  DEAL_STATES,
  REASONS,
  type DealState,
  type Reason,
  formatUSDC,
  reasonLabel,
} from '@seisin/core';
import { DeedPanel, HashChip, Button, StatusChip, TxError, Skeleton, ErrorState } from '../kit';
import { useSeisinAddress } from '../state/contracts';
import { useSeisinTx } from '../hooks/useSeisinTx';
import s from './Reviewer.module.css';

export function Reviewer() {
  const { id } = useParams<{ id: string }>();
  const dealId = BigInt(id ?? '0');
  const { address } = useAccount();
  const seisin = useSeisinAddress();
  const tx = useSeisinTx();

  const { data, isLoading, error, refetch } = useReadContracts({
    contracts: [
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealCore', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealConfig', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealState', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealTimestamps', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealFingerprints', args: [dealId] },
    ],
  });

  if (isLoading) return <div className={s.loading}><Skeleton lines={5} /></div>;
  if (error) return <ErrorState title="Connection failed" message="Could not load evidence. Check your network and try again." retry={() => refetch()} />;

  const core = data?.[0]?.result as any;
  const config = data?.[1]?.result as any;
  const rawState = data?.[2]?.result as any;
  const timestamps = data?.[3]?.result as any;
  const fingerprints = data?.[4]?.result as any;

  if (!core || !rawState) return <ErrorState title="Handover not found" message={`There is no handover with ID ${id}.`} action={{ label: 'Go home', to: '/' }} />;

  const state: DealState = DEAL_STATES[Number(rawState.state)] ?? 'None';
  const reason: Reason = REASONS[Number(rawState.reason)] ?? 'None';
  const isReviewer = address?.toLowerCase() === core.reviewer.toLowerCase();
  const isDisputed = state === 'Disputed';
  const isBusy = tx.phase === 'pending' || tx.phase === 'confirming';

  const handleResolve = async (release: boolean) => {
    const result = await tx.execute({ address: seisin, functionName: 'resolve', args: [dealId, release] });
    if (result?.status === 'success') refetch();
  };

  return (
    <div className={s.page}>
      <div className={s.header}>
        <Link to={`/h/${id}`} className={s.back}>Handover #{id}</Link>
        <h1 className={s.title}>Reviewer Evidence</h1>
        <StatusChip state={state} />
      </div>

      {!isReviewer && (
        <div className={s.notice}>
          You are not the assigned Reviewer for this handover.
        </div>
      )}

      <DeedPanel clause="§ 1" title="Parties">
        <Row label="Seller" value={core.seller} />
        <Row label="Buyer" value={core.buyer} />
        <Row label="Reviewer" value={core.reviewer} />
      </DeedPanel>

      <DeedPanel clause="§ 2" title="Deal terms">
        <Row label="Price" value={`${formatUSDC(config.price ?? 0n)} USDC`} />
        <Row label="NFT" value={core.nft} />
        <Row label="Token ID" value={core.tokenId?.toString()} />
        <Row label="Container" value={core.container} />
        <Row label="Round" value={rawState.round?.toString() ?? '0'} />
      </DeedPanel>

      {fingerprints && (
        <DeedPanel clause="§ 3" title="Fingerprints">
          {fingerprints.submitted && fingerprints.submitted !== '0x0000000000000000000000000000000000000000000000000000000000000000' && (
            <Row label="Submitted" value={fingerprints.submitted} />
          )}
          {fingerprints.settled && fingerprints.settled !== '0x0000000000000000000000000000000000000000000000000000000000000000' && (
            <Row label="Settled" value={fingerprints.settled} />
          )}
        </DeedPanel>
      )}

      <DeedPanel clause="§ 4" title="Timeline">
        {timestamps?.openedAt > 0 && <Row label="Opened" value={new Date(Number(timestamps.openedAt) * 1000).toLocaleString('en-GB')} />}
        {timestamps?.disputeBy > 0 && (
          <Row label="Decision deadline" value={new Date(Number(timestamps.disputeBy) * 1000).toLocaleString('en-GB')} />
        )}
        <Row label="State" value={state} />
        <Row label="Reason" value={reasonLabel(reason)} />
      </DeedPanel>

      {isReviewer && isDisputed && (
        <div className={s.decision}>
          <h2 className={s.decisionTitle}>Your decision</h2>
          <p className={s.decisionText}>
            Review the evidence above. If the site was delivered as agreed, release the NFT and payment to the seller.
            If not, return the USDC to the buyer and the NFT to the seller.
          </p>
          {tx.phase === 'error' && tx.error && (
            <TxError error={tx.error} onDismiss={tx.reset} />
          )}
          <div className={s.actions}>
            <Button onClick={() => handleResolve(true)} disabled={isBusy}>
              {isBusy ? 'Processing…' : 'Release to seller'}
            </Button>
            <Button variant="secondary" onClick={() => handleResolve(false)} disabled={isBusy}>
              Return to buyer
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className={s.row}>
      <span className={s.rowLabel}>{label}</span>
      <HashChip value={value} />
    </div>
  );
}
