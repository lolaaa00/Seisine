import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAccount, useReadContracts } from 'wagmi';
import {
  SEISIN_ABI,
  DEAL_STATES,
  type DealState,
  formatUSDC,
} from '@seisin/core';
import { StatusChip, DeedPanel, Button, TxError, Skeleton } from '../kit';
import { useSeisinAddress } from '../state/contracts';
import { useSeisinTx } from '../hooks/useSeisinTx';
import s from './Review.module.css';

export function Review() {
  const { id } = useParams<{ id: string }>();
  const dealId = BigInt(id ?? '0');
  const { address } = useAccount();
  const seisin = useSeisinAddress();
  const navigate = useNavigate();
  const tx = useSeisinTx();
  const [note, setNote] = useState('');
  const [mobileTab, setMobileTab] = useState<'preview' | 'checks'>('preview');

  const { data, isLoading } = useReadContracts({
    contracts: [
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealCore', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealConfig', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealState', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealFingerprints', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealTimestamps', args: [dealId] },
    ],
  });

  if (isLoading) return <div className={s.loading}><Skeleton lines={5} /></div>;

  const core = data?.[0]?.result as any;
  const config = data?.[1]?.result as any;
  const rawState = data?.[2]?.result as any;
  const fingerprints = data?.[3]?.result as any;
  const timestamps = data?.[4]?.result as any;
  const state: DealState = rawState ? (DEAL_STATES[Number(rawState.state)] ?? 'None') : 'None';
  const isBuyer = address?.toLowerCase() === core?.buyer?.toLowerCase();
  const isSeller = address?.toLowerCase() === core?.seller?.toLowerCase();
  const price = config?.price as bigint;
  const round = rawState?.round ? Number(rawState.round) : 0;
  const corrections = config?.corrections ? Number(config.corrections) : 2;
  const reviewBy = timestamps?.reviewBy ? Number(timestamps.reviewBy) : 0;

  const noteBytes = new TextEncoder().encode(note);
  const noteTooLong = noteBytes.length > 1000;

  const handleRequestChanges = async () => {
    if (noteTooLong) return;
    const encoded = `0x${Array.from(noteBytes).map((b) => b.toString(16).padStart(2, '0')).join('')}` as `0x${string}`;
    const result = await tx.execute({ address: seisin, functionName: 'requestChanges', args: [dealId, encoded] });
    if (result?.status === 'success') navigate(`/h/${id}`);
  };

  const handleDecline = async () => {
    const result = await tx.execute({ address: seisin, functionName: 'decline', args: [dealId] });
    if (result?.status === 'success') navigate(`/h/${id}`);
  };

  const handleOpenDispute = async () => {
    if (noteTooLong) return;
    const encoded = `0x${Array.from(noteBytes).map((b) => b.toString(16).padStart(2, '0')).join('')}` as `0x${string}`;
    const result = await tx.execute({ address: seisin, functionName: 'openDispute', args: [dealId, encoded] });
    if (result?.status === 'success') navigate(`/h/${id}`);
  };

  const isBusy = tx.phase === 'pending' || tx.phase === 'confirming';

  return (
    <div className={s.page}>
      <div className={s.breadcrumb}>
        <Link to={`/h/${id}`}>Handover #{id}</Link> &rsaquo; Review <StatusChip state={state} />
      </div>

      <div className={s.header}>
        <h1 className={s.title}>Review</h1>
        <StatusChip state={state} />
      </div>

      <div className={s.tabBar}>
        <button className={`${s.tab} ${mobileTab === 'preview' ? s.tabActive : ''}`} onClick={() => setMobileTab('preview')}>Preview</button>
        <button className={`${s.tab} ${mobileTab === 'checks' ? s.tabActive : ''}`} onClick={() => setMobileTab('checks')}>Checks</button>
      </div>

      <div className={s.split}>
        <div className={`${s.preview} ${mobileTab !== 'preview' ? s.hideOnMobile : ''}`}>
          Site preview will load from the container's files
        </div>

        <div className={mobileTab !== 'checks' ? s.hideOnMobile : ''}>
          <DeedPanel clause="§ 1" title="Checks">
            <div className={s.checks}>
              <div className={s.checkItem}>
                <span className={`${s.checkIcon} ${s.pending}`}>○</span>
                <span>File hashes match the registry</span>
              </div>
              <div className={s.checkItem}>
                <span className={`${s.checkIcon} ${s.pending}`}>○</span>
                <span>Fingerprint matches the submitted version</span>
              </div>
              <div className={s.checkItem}>
                <span className={`${s.checkIcon} ${s.pending}`}>○</span>
                <span>No outside services detected</span>
              </div>
              <div className={s.checkItem}>
                <span className={`${s.checkIcon} ${s.pending}`}>○</span>
                <span>Manifest items present</span>
              </div>
            </div>
          </DeedPanel>

          <div className={s.timestamp}>
            Verification not yet run. Connect to the site's registry to begin.
          </div>

          {fingerprints?.submitted && fingerprints.submitted !== '0x0000000000000000000000000000000000000000000000000000000000000000' && (
            <DeedPanel clause="§ 2" title="Fingerprint">
              <div className={s.checkItem}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', wordBreak: 'break-all' }}>
                  {fingerprints.submitted}
                </span>
              </div>
            </DeedPanel>
          )}
        </div>
      </div>

      {tx.phase === 'error' && tx.error && (
        <TxError error={tx.error} onDismiss={tx.reset} />
      )}

      {isBuyer && (state === 'Submitted' || state === 'Correcting') && (
        <>
          <div className={s.noteSection}>
            <label className={s.noteLabel}>
              Note (optional — published on chain, cannot be deleted)
            </label>
            <textarea
              className={s.noteInput}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Describe what you need changed or what the problem is…"
              rows={3}
            />
            <div className={s.noteCount} style={noteTooLong ? { color: 'var(--wax)' } : undefined}>
              {noteBytes.length} / 1000 bytes
            </div>
            <p className={s.noteWarning}>Do not include personal or private information.</p>
          </div>

          <div className={s.decisionBar}>
            <Link to={`/h/${id}/accept`}>
              <Button disabled={isBusy}>Accept and pay {formatUSDC(price ?? 0n)} USDC</Button>
            </Link>
            {round < corrections && (
              <Button variant="secondary" onClick={handleRequestChanges} disabled={isBusy || noteTooLong}>
                {isBusy ? 'Processing…' : `Ask for changes (round ${round + 1}/${corrections})`}
              </Button>
            )}
            <Button variant="secondary" onClick={handleDecline} disabled={isBusy}>
              {isBusy ? 'Processing…' : 'Decline'}
            </Button>
            <Button variant="destructive" onClick={handleOpenDispute} disabled={isBusy || noteTooLong}>
              {isBusy ? 'Processing…' : 'Raise a problem'}
            </Button>
          </div>
        </>
      )}

      {isSeller && state === 'Submitted' && reviewBy > 0 && (
        <div className={s.decisionBar}>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-soft)' }}>
            Buyer is reviewing until {new Date(reviewBy * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.
          </p>
        </div>
      )}
    </div>
  );
}
