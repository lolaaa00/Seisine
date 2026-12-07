import { useState } from 'react';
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
import { StatusChip, DeedPanel, HashChip, Button, TxError, RegisterStrip, Skeleton, Disclosure, ErrorState } from '../kit';
import type { RegisterEntry } from '../kit/RegisterStrip';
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
  const [showAddressForm, setShowAddressForm] = useState<'payout' | 'refund' | 'receiver' | null>(null);
  const [addressInput, setAddressInput] = useState('');
  const [fundDisclosureRead, setFundDisclosureRead] = useState(false);

  const { data, isLoading, error, refetch } = useReadContracts({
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

  if (isLoading) return <div className={s.loading}><Skeleton lines={5} /></div>;
  if (error) return <ErrorState title="Connection failed" message="Could not load this handover. Check your network and try again." retry={() => refetch()} action={{ label: 'Go home', to: '/' }} />;

  const core = data?.[0]?.result as any;
  const config = data?.[1]?.result as any;
  const rawState = data?.[2]?.result as any;
  const timestamps = data?.[3]?.result as any;
  const fingerprints = data?.[4]?.result as any;

  if (!core || !rawState) return <ErrorState title="Handover not found" message={`There is no handover with ID ${id}. Check the URL or look for it in My handovers.`} action={{ label: 'My handovers', to: '/mine' }} />;

  const state: DealState = DEAL_STATES[Number(rawState.state)] ?? 'None';
  const reason: Reason = REASONS[Number(rawState.reason)] ?? 'None';
  const dealPrice = config?.price as bigint;
  const feeBps = config?.feeBps ? Number(config.feeBps) : 0;
  const isSeller = address?.toLowerCase() === core.seller.toLowerCase();
  const isBuyer = address?.toLowerCase() === core.buyer.toLowerCase();
  const isReviewer = address?.toLowerCase() === core.reviewer.toLowerCase();
  const isTerminal = state === 'Settled' || state === 'Cancelled';

  const handleFund = async () => {
    if (approval.needsApproval) {
      approval.approve();
      return;
    }
    const result = await tx.execute({ address: seisin, functionName: 'fund', args: [dealId] });
    if (result?.status === 'success') refetch();
  };

  const handleSubmit = async () => {
    const result = await tx.execute({ address: seisin, functionName: 'submit', args: [dealId, '0x'] });
    if (result?.status === 'success') refetch();
  };

  const handleCancel = async () => {
    const result = await tx.execute({ address: seisin, functionName: 'cancel', args: [dealId] });
    if (result?.status === 'success') refetch();
  };

  const handleExpire = async () => {
    const result = await tx.execute({ address: seisin, functionName: 'expire', args: [dealId] });
    if (result?.status === 'success') refetch();
  };

  const handleOpenDispute = async () => {
    const result = await tx.execute({ address: seisin, functionName: 'openDispute', args: [dealId, '0x'] });
    if (result?.status === 'success') refetch();
  };

  const handleResolve = async (release: boolean) => {
    const result = await tx.execute({ address: seisin, functionName: 'resolve', args: [dealId, release] });
    if (result?.status === 'success') refetch();
  };

  const handleSetAddress = async () => {
    if (!addressInput || !/^0x[0-9a-fA-F]{40}$/.test(addressInput)) return;
    const fnMap = { payout: 'setSellerPayout', refund: 'setBuyerRefund', receiver: 'setBuyerReceiver' } as const;
    const fn = fnMap[showAddressForm!];
    const result = await tx.execute({ address: seisin, functionName: fn, args: [dealId, addressInput as `0x${string}`] });
    if (result?.status === 'success') {
      setShowAddressForm(null);
      setAddressInput('');
      refetch();
    }
  };

  const now = Math.floor(Date.now() / 1000);

  function getNextAction(): {
    text: string;
    primary?: string;
    onPrimary?: () => void;
    secondary?: { label: string; onClick: () => void }[];
    link?: string;
  } {
    const fundBy = formatDeadline(Number(timestamps.fundBy));
    const submitBy = formatDeadline(Number(timestamps.submitBy));
    const reviewBy = formatDeadline(Number(timestamps.reviewBy));
    const disputeBy = timestamps.disputeBy ? formatDeadline(Number(timestamps.disputeBy)) : '—';

    switch (state) {
      case 'Opened': {
        const expired = timestamps.fundBy && now > Number(timestamps.fundBy);
        if (expired) {
          return { text: `Funding deadline passed on ${fundBy}.`, primary: 'Expire this deal', onPrimary: handleExpire };
        }
        if (isBuyer) {
          const label = approval.needsApproval
            ? 'Approve USDC'
            : `Fund ${formatUSDC(dealPrice)} USDC`;
          return {
            text: `Fund ${formatUSDC(dealPrice)} USDC to begin the handover. The contract holds your USDC until you accept, the deadline passes, or the Reviewer decides. USDC is issued by Circle, which can block addresses and pause transfers. Transactions need OKB for gas. See the Risks page for full details.`,
            primary: label,
            onPrimary: handleFund,
          };
        }
        if (isSeller) return {
          text: `Waiting for buyer to fund by ${fundBy}.`,
          secondary: [{ label: 'Cancel', onClick: handleCancel }],
        };
        return { text: `Awaiting buyer funding by ${fundBy}.` };
      }
      case 'Funded': {
        const expired = timestamps.submitBy && now > Number(timestamps.submitBy);
        if (expired && isBuyer) {
          return { text: `Submit deadline passed on ${submitBy}.`, primary: 'Expire (get refund)', onPrimary: handleExpire };
        }
        if (isSeller) return {
          text: `Submit the site for review by ${submitBy}. The site will be locked in the contract while under review. Corrections require the buyer's request.`,
          primary: 'Submit for review',
          onPrimary: handleSubmit,
          secondary: [{ label: 'Cancel', onClick: handleCancel }],
        };
        if (isBuyer) return { text: `Seller is finishing your site. Refund possible after ${submitBy}.` };
        return { text: `Seller submitting by ${submitBy}.` };
      }
      case 'Submitted': {
        const expired = timestamps.reviewBy && now > Number(timestamps.reviewBy);
        if (expired && isSeller) {
          return { text: `Review deadline passed on ${reviewBy}.`, primary: 'Open dispute', onPrimary: handleOpenDispute };
        }
        if (isBuyer) return {
          text: `Review the site by ${reviewBy}. Check that the files match and the site works.`,
          primary: 'Review the site',
          link: `/h/${id}/review`,
        };
        if (isSeller) return { text: `Buyer is reviewing until ${reviewBy}.` };
        return { text: `Under review until ${reviewBy}.` };
      }
      case 'Correcting': {
        const correctionBy = formatDeadline(Number(timestamps.submitBy));
        const expired = timestamps.submitBy && now > Number(timestamps.submitBy);
        if (expired && isBuyer) {
          return { text: `Correction deadline passed on ${correctionBy}.`, primary: 'Expire (get refund)', onPrimary: handleExpire };
        }
        if (isSeller) return {
          text: `Fix the flagged items and submit again by ${correctionBy}.`,
          primary: 'Submit again',
          onPrimary: handleSubmit,
          secondary: [{ label: 'Cancel', onClick: handleCancel }],
        };
        if (isBuyer) return { text: `Seller is correcting. Refund if not resubmitted by ${correctionBy}.` };
        return { text: `Seller is correcting until ${correctionBy}.` };
      }
      case 'Disputed': {
        const expired = timestamps.disputeBy && now > Number(timestamps.disputeBy);
        if (expired) {
          return { text: `Dispute deadline passed on ${disputeBy}.`, primary: 'Expire this dispute', onPrimary: handleExpire };
        }
        if (isReviewer) return {
          text: `Review the evidence and make a decision by ${disputeBy}.`,
          primary: 'Open evidence',
          link: `/r/${id}`,
        };
        return { text: `With the Reviewer until ${disputeBy}.` };
      }
      case 'Settled': {
        const fee = dealPrice ? (dealPrice * BigInt(feeBps)) / 10000n : 0n;
        const net = dealPrice ? dealPrice - fee : 0n;
        if (isSeller) return { text: `Settled. Seller received ${formatUSDC(net)} USDC${fee > 0n ? ` (fee: ${formatUSDC(fee)} USDC)` : ''}. ${reasonLabel(reason)}.`, link: `/c/${id}` };
        if (isBuyer) return { text: `Settled. The site is in your wallet. ${reasonLabel(reason)}.`, link: `/c/${id}` };
        return { text: `Settled. ${reasonLabel(reason)}.`, link: `/c/${id}` };
      }
      case 'Cancelled':
        return { text: `Cancelled. ${reasonLabel(reason)}.` };
      default:
        return { text: '' };
    }
  }

  const next = getNextAction();
  const isBusy = tx.phase === 'pending' || tx.phase === 'confirming' || approval.isApproving;

  function fmtDate(ts: number): string {
    if (!ts) return '—';
    return new Date(ts * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }

  const registerEntries: RegisterEntry[] = [
    { date: fmtDate(Number(timestamps.openedAt)), event: 'Opened', active: state === 'Opened' },
    ...((['Funded', 'Submitted', 'Correcting', 'Disputed', 'Settled'] as DealState[]).includes(state)
      ? [{ date: fmtDate(Number(timestamps.fundBy)), event: 'Funded', active: state === 'Funded' }]
      : []),
    ...((['Submitted', 'Disputed', 'Settled'] as DealState[]).includes(state)
      ? [{ date: fmtDate(Number(timestamps.submitBy)), event: 'Submitted', active: state === 'Submitted' }]
      : []),
    ...(state === 'Correcting' ? [{ date: '—', event: 'Correcting', active: true }] : []),
    ...(state === 'Disputed' ? [{ date: '—', event: 'Disputed', active: true }] : []),
    ...(state === 'Settled' ? [{ date: '—', event: 'Settled', active: true }] : []),
    ...(state === 'Cancelled' ? [{ date: '—', event: 'Cancelled', active: true }] : []),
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

        {isBuyer && state === 'Opened' && !fundDisclosureRead && (
          <Disclosure label="Read before funding" onOpen={() => setFundDisclosureRead(true)}>
            <div className={s.disclosure}>
              <p><strong>Price:</strong> {formatUSDC(dealPrice)} USDC</p>
              {feeBps > 0 && <p><strong>Fee:</strong> {feeBps / 100}% (paid by the seller)</p>}
              <p><strong>Fund deadline:</strong> {formatDeadline(Number(timestamps.fundBy))}</p>
              <p><strong>Build deadline:</strong> {formatDeadline(Number(timestamps.submitBy))}</p>
              <p><strong>Refund:</strong> You receive a full refund if the seller cancels, misses the build deadline, or you decline during review. If the deal settles, there is no refund.</p>
              <p><strong>Risks:</strong> The contract holds your USDC until the deal concludes. USDC is issued by Circle, which can block addresses and pause transfers. Transactions need OKB for gas. <Link to="/risks">Full risk statement</Link></p>
            </div>
          </Disclosure>
        )}

        {tx.phase === 'error' && tx.error && (
          <TxError error={tx.error} onDismiss={tx.reset} />
        )}
        <div className={s.actions}>
          {next.primary && next.link ? (
            <Link to={next.link}><Button>{next.primary}</Button></Link>
          ) : next.primary && next.onPrimary ? (
            <Button onClick={next.onPrimary} disabled={isBusy || (isBuyer && state === 'Opened' && !fundDisclosureRead)}>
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
            <span className={s.addressRow}>
              <HashChip value={config.sellerPayout} />
              {isSeller && !isTerminal && (
                <button className={s.changeBtn} onClick={() => { setShowAddressForm('payout'); setAddressInput(config.sellerPayout); }}>
                  Change
                </button>
              )}
            </span>
          </div>
          <div className={s.termRow}>
            <span className={s.termLabel}>Buyer refund</span>
            <span className={s.addressRow}>
              <HashChip value={config.buyerRefund} />
              {isBuyer && !isTerminal && (
                <button className={s.changeBtn} onClick={() => { setShowAddressForm('refund'); setAddressInput(config.buyerRefund); }}>
                  Change
                </button>
              )}
            </span>
          </div>
          <div className={s.termRow}>
            <span className={s.termLabel}>Buyer receiver</span>
            <span className={s.addressRow}>
              <HashChip value={config.buyerReceiver} />
              {isBuyer && !isTerminal && (
                <button className={s.changeBtn} onClick={() => { setShowAddressForm('receiver'); setAddressInput(config.buyerReceiver); }}>
                  Change
                </button>
              )}
            </span>
          </div>
        </DeedPanel>

        {showAddressForm && (
          <DeedPanel clause="" title={`Change ${showAddressForm} address`}>
            <div className={s.addressForm}>
              <input
                className={s.addressInput}
                type="text"
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
                placeholder="0x…"
                spellCheck={false}
              />
              <div className={s.addressActions}>
                <Button onClick={handleSetAddress} disabled={isBusy || !/^0x[0-9a-fA-F]{40}$/.test(addressInput)}>
                  {isBusy ? 'Processing…' : 'Save'}
                </Button>
                <Button variant="secondary" onClick={() => setShowAddressForm(null)}>Cancel</Button>
              </div>
            </div>
          </DeedPanel>
        )}

        <DeedPanel clause="§ 2" title="Register">
          <RegisterStrip entries={registerEntries} />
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
