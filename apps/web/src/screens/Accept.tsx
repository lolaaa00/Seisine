import { useParams, Link } from 'react-router-dom';
import { useAccount, useReadContracts } from 'wagmi';
import { SEISIN_ABI, DEAL_STATES, type DealState, formatUSDC } from '@seisin/core';
import { useSeisinAddress } from '../state/contracts';
import { useSeisinTx } from '../hooks/useSeisinTx';
import { Button, DeedPanel, HashChip, TxError } from '../kit';
import s from './Accept.module.css';

export function Accept() {
  const { id } = useParams<{ id: string }>();
  const dealId = BigInt(id ?? '0');
  const { address } = useAccount();
  const seisin = useSeisinAddress();
  const tx = useSeisinTx();

  const { data, isLoading } = useReadContracts({
    contracts: [
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealCore', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealConfig', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealState', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealFingerprints', args: [dealId] },
    ],
  });

  if (isLoading) return <div className={s.loading}>Loading…</div>;

  const core = data?.[0]?.result as any;
  const config = data?.[1]?.result as any;
  const rawState = data?.[2]?.result as any;
  const fingerprints = data?.[3]?.result as any;
  const state: DealState = rawState ? (DEAL_STATES[Number(rawState.state)] ?? 'None') : 'None';
  const isBuyer = address?.toLowerCase() === core?.buyer?.toLowerCase();
  const price = config?.price as bigint;
  const feeBps = config?.feeBps ? Number(config.feeBps) : 0;
  const fee = price ? (price * BigInt(feeBps)) / 10000n : 0n;
  const net = price ? price - fee : 0n;

  if (!isBuyer) {
    return (
      <div className={s.page}>
        <p>Only the buyer can accept this handover.</p>
        <Link to={`/h/${id}`}><Button variant="secondary">Back to handover</Button></Link>
      </div>
    );
  }

  if (tx.phase === 'success') {
    return (
      <div className={s.page}>
        <DeedPanel clause="§ 1" title="Settlement complete">
          <p style={{ color: 'var(--verdigris)', fontWeight: 500, marginBottom: 'var(--space-4)' }}>
            The site has been transferred to your wallet and the seller has been paid.
          </p>
          {tx.hash && (
            <div className={s.row}>
              <span className={s.label}>Transaction</span>
              <HashChip value={tx.hash} />
            </div>
          )}
          <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
            <Link to={`/c/${id}`}><Button>View certificate</Button></Link>
            <Link to={`/h/${id}`}><Button variant="secondary">Back to handover</Button></Link>
          </div>
        </DeedPanel>
      </div>
    );
  }

  const phase = tx.phase as string;

  const handleAccept = async () => {
    if (!fingerprints?.submitted) return;
    await tx.execute({
      address: seisin,
      functionName: 'accept',
      args: [dealId, fingerprints.submitted],
    });
  };

  const isBusy = phase === 'pending' || phase === 'confirming';

  return (
    <div className={s.page}>
      <div className={s.breadcrumb}>
        <Link to={`/h/${id}`}>Handover #{id}</Link> &rsaquo; Accept and pay
      </div>

      <DeedPanel clause="§ 1" title="Accept and pay">
        <div className={s.row}>
          <span className={s.label}>Send the site to</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-sm)' }}>
            {address ? `${address.slice(0, 10)}…${address.slice(-6)}` : '—'}
          </span>
        </div>
        <p className={s.warning}>
          This wallet must be one you control. The site cannot be recovered
          if you send it to an address you do not control.
        </p>
        <div className={s.row}>
          <span className={s.label}>You pay</span>
          <span>{formatUSDC(price ?? 0n)} USDC</span>
        </div>
        <div className={s.row}>
          <span className={s.label}>Seller receives</span>
          <span>{formatUSDC(net)} USDC</span>
        </div>
        {fee > 0n && (
          <div className={s.row}>
            <span className={s.label}>Fee</span>
            <span>{formatUSDC(fee)} USDC ({feeBps / 100}%)</span>
          </div>
        )}
        <p className={s.warning} style={{ marginTop: 'var(--space-3)' }}>
          USDC is issued by Circle, which can block addresses and pause transfers.
          If that happens, settlement could be delayed or fail.
        </p>
        <p className={s.irreversible}>
          This cannot be undone. <Link to="/risks">Risks</Link>
        </p>

        <div className={s.progress}>
          <ProgressLine
            label="Checking the site is unchanged…"
            active={phase === 'pending'}
            done={phase === 'confirming' || phase === 'success'}
          />
          <ProgressLine
            label="Moving the site to your wallet…"
            active={phase === 'confirming'}
            done={phase === 'success'}
          />
          <ProgressLine
            label="Paying the seller…"
            active={phase === 'confirming'}
            done={phase === 'success'}
          />
          <ProgressLine
            label="Done: this site is yours."
            active={false}
            done={phase === 'success'}
          />
        </div>

        {phase === 'error' && tx.error && (
          <TxError error={tx.error} onDismiss={tx.reset} />
        )}

        <Button onClick={handleAccept} disabled={isBusy || state !== 'Submitted'}>
          {phase === 'pending' ? 'Waiting for wallet…' : phase === 'confirming' ? 'Settling…' : 'Confirm in wallet'}
        </Button>
      </DeedPanel>
    </div>
  );
}

function ProgressLine({ label, active, done }: { label: string; active: boolean; done: boolean }) {
  const icon = done ? '●' : active ? '◐' : '○';
  return (
    <div className={`${s.progressStep} ${done ? s.stepDone : ''} ${active ? s.stepActive : ''}`}>
      <span>{icon}</span>
      <span>{label}</span>
    </div>
  );
}
