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
import { StatusChip, DeedPanel, HashChip, Button, TxError } from '../kit';
import { useSeisinAddress } from '../state/contracts';
import { useSeisinTx } from '../hooks/useSeisinTx';
import { useUsdcApproval } from '../hooks/useUsdcApproval';
import s from './HandoverHub.module.css';

function formatDeadline(ts: number): string {
  if (!ts) return '—';
  return new Date(ts * 1000).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

export function HandoverHub() {
  const { id } = useParams<{ id: string }>();
  const dealId = BigInt(id ?? '0');
  const { address } = useAccount();
  const seisin = useSeisinAddress();

  const { data, isLoading, error } = useReadContracts({
    contracts: [
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealCore', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealConfig', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealState', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealTimestamps', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealFingerprints', args: [dealId] },
    ],
  });

  const tx = useSeisinTx();
  const price = (data?.[1]?.result as any)?.price as bigint ?? 0n;
  const approval = useUsdcApproval(seisin, price);

  if (isLoading) return <div className={s.loading}>Loading handover #{id}…</div>;
  if (error) return <div className={s.error}>Failed to load handover: {error.message}</div>;

  const core = data?.[0]?.result as any;
  const config = data?.[1]?.result as any;
  const rawState = data?.[2]?.result as any;
  const timestamps = data?.[3]?.result as any;
  const fingerprints = data?.[4]?.result as any;

  if (!core || !rawState) return <div className={s.error}>Handover #{id} not found.</div>;

  const state: DealState = DEAL_STATES[Number(rawState.state)] ?? 'None';
  const reason: Reason = REASONS[Number(rawState.reason)] ?? 'None';
  const dealPrice = config?.price as bigint;
  const isSeller = address?.toLowerCase() === core.seller.toLowerCase();
  const isBuyer = address?.toLowerCase() === core.buyer.toLowerCase();
  const isReviewer = address?.toLowerCase() === core.reviewer.toLowerCase();

  const handleFund = async () => {
    if (approval.needsApproval) {
      approval.approve();
      return;
    }
    await tx.execute({ address: seisin, functionName: 'fund', args: [dealId] });
  };

  const handleSubmit = async () => {
    await tx.execute({ address: seisin, functionName: 'submit', args: [dealId, '0x'] });
  };

  const handleCancel = async () => {
    await tx.execute({ address: seisin, functionName: 'cancel', args: [dealId] });
  };

  function getNextAction(): { text: string; primary?: string; onPrimary?: () => void; secondary?: { label: string; onClick: () => void }[]; link?: string } {
    const fundBy = formatDeadline(Number(timestamps.fundBy));
    const submitBy = formatDeadline(Number(timestamps.submitBy));
    const reviewBy = formatDeadline(Number(timestamps.reviewBy));

    switch (state) {
      case 'Opened':
        if (isBuyer) {
          const label = approval.needsApproval
            ? `Approve USDC`
            : `Fund ${formatUSDC(dealPrice)} USDC`;
          return { text: `Fund ${formatUSDC(dealPrice)} USDC to begin the handover. The seller then has until ${submitBy} to submit the site.`, primary: label, onPrimary: handleFund };
        }
        if (isSeller) return { text: `Waiting for buyer to fund by ${fundBy}.`, secondary: [{ label: 'Cancel', onClick: handleCancel }] };
        return { text: `Awaiting buyer funding by ${fundBy}.` };
      case 'Funded':
        if (isSeller) return {
          text: `Submit the site for review by ${submitBy}.`,
          primary: 'Submit for review',
          onPrimary: handleSubmit,
          secondary: [{ label: 'Cancel', onClick: handleCancel }],
        };
        if (isBuyer) return { text: `Seller is finishing your site. Refund possible after ${submitBy}.` };
        return { text: `Seller submitting by ${submitBy}.` };
      case 'Submitted':
        if (isBuyer) return {
          text: `Review the site by ${reviewBy}. Check that the files match and the site works.`,
          primary: 'Review the site',
          link: `/h/${id}/review`,
        };
        if (isSeller) return { text: `Buyer is reviewing until ${reviewBy}.` };
        return { text: `Under review until ${reviewBy}.` };
      case 'Correcting':
        if (isSeller) return { text: 'Fix the flagged items and submit again.', primary: 'Submit again', onPrimary: handleSubmit };
        if (isBuyer) return { text: 'Seller is correcting. Refund if not resubmitted in time.' };
        return { text: 'Seller is correcting.' };
      case 'Disputed':
        if (isReviewer) return { text: 'Review the evidence and make a decision.', primary: 'Open evidence', link: `/r/${id}` };
        return { text: 'With the Reviewer.' };
      case 'Settled':
        return { text: `Settled. ${reasonLabel(reason)}.`, link: `/c/${id}` };
      case 'Cancelled':
        return { text: `Cancelled. ${reasonLabel(reason)}.` };
      default:
        return { text: '' };
    }
  }

  const next = getNextAction();
  const isBusy = tx.phase === 'pending' || tx.phase === 'confirming' || approval.isApproving;

  const registerSteps = [
    { label: 'Opened', done: true, ts: timestamps.openedAt },
    { label: 'Funded', done: ['Funded', 'Submitted', 'Correcting', 'Disputed', 'Settled'].includes(state), ts: timestamps.fundBy },
    { label: 'Submitted', done: ['Submitted', 'Disputed', 'Settled'].includes(state) },
    { label: 'Settled', done: state === 'Settled' },
  ];

  return (
    <div className={s.page}>
      <div className={s.header}>
        <div className={s.titleRow}>
          <h1 className={s.title}>Handover #{id}</h1>
          <StatusChip state={state} />
        </div>
        <div className={s.meta}>
          <span>Seller: {core.seller.slice(0, 6)}…{core.seller.slice(-4)}</span>
          <span>Buyer: {core.buyer.slice(0, 6)}…{core.buyer.slice(-4)}</span>
          <span>Reviewer: {core.reviewer.slice(0, 6)}…{core.reviewer.slice(-4)}</span>
        </div>
      </div>

      <div className={s.nextAction}>
        <div className={s.nextLabel}>What happens next</div>
        <p className={s.nextText}>{next.text}</p>
        {tx.phase === 'error' && tx.error && (
          <TxError error={tx.error} onDismiss={tx.reset} />
        )}
        <div className={s.actions}>
          {next.primary && next.link ? (
            <Link to={next.link}><Button>{next.primary}</Button></Link>
          ) : next.primary && next.onPrimary ? (
            <Button onClick={next.onPrimary} disabled={isBusy}>
              {tx.phase === 'pending' ? 'Waiting for wallet…' : tx.phase === 'confirming' ? 'Confirming…' : next.primary}
            </Button>
          ) : null}
          {next.link && !next.primary && state === 'Settled' && (
            <Link to={next.link}><Button>View certificate</Button></Link>
          )}
          {next.secondary?.map((item) => (
            <Button key={item.label} variant="secondary" onClick={item.onClick} disabled={isBusy}>
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      <div className={s.panels}>
        <DeedPanel clause="§ 1" title="Terms">
          <div className={s.termRow}>
            <span className={s.termLabel}>Price</span>
            <span>{formatUSDC(dealPrice)} USDC</span>
          </div>
          <div className={s.termRow}>
            <span className={s.termLabel}>NFT</span>
            <HashChip value={core.nft} />
          </div>
          <div className={s.termRow}>
            <span className={s.termLabel}>Token ID</span>
            <span>{core.tokenId.toString()}</span>
          </div>
          <div className={s.termRow}>
            <span className={s.termLabel}>Container</span>
            <HashChip value={core.container} />
          </div>
          <div className={s.termRow}>
            <span className={s.termLabel}>Seller payout</span>
            <HashChip value={config.sellerPayout} />
          </div>
          <div className={s.termRow}>
            <span className={s.termLabel}>Buyer refund</span>
            <HashChip value={config.buyerRefund} />
          </div>
        </DeedPanel>

        <DeedPanel clause="§ 2" title="Register">
          <div className={s.register}>
            {registerSteps.map((step, i) => (
              <div key={i} className={s.registerEntry}>
                <span className={`${s.dot} ${step.done ? s.dotDone : ''}`} />
                <span>{step.label}</span>
              </div>
            ))}
          </div>
        </DeedPanel>

        {fingerprints?.submitted && fingerprints.submitted !== '0x0000000000000000000000000000000000000000000000000000000000000000' && (
          <DeedPanel clause="§ 3" title="Fingerprint">
            <div className={s.termRow}>
              <span className={s.termLabel}>Submitted</span>
              <HashChip value={fingerprints.submitted} />
            </div>
            {fingerprints.settled && fingerprints.settled !== '0x0000000000000000000000000000000000000000000000000000000000000000' && (
              <div className={s.termRow}>
                <span className={s.termLabel}>Settled</span>
                <HashChip value={fingerprints.settled} />
              </div>
            )}
          </DeedPanel>
        )}
      </div>
    </div>
  );
}
