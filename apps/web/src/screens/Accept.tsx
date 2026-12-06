import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAccount, useReadContracts, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { SEISIN_ABI, DEAL_STATES, type DealState, formatUSDC } from '@seisin/core';
import { useSeisinAddress } from '../state/contracts';
import { Button, DeedPanel, HashChip } from '../kit';
import s from './Accept.module.css';

export function Accept() {
  const { id } = useParams<{ id: string }>();
  const dealId = BigInt(id ?? '0');
  const { address } = useAccount();
  const seisin = useSeisinAddress();
  const navigate = useNavigate();

  const { data, isLoading } = useReadContracts({
    contracts: [
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealCore', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealConfig', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealState', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealFingerprints', args: [dealId] },
    ],
  });

  const { writeContract, data: txHash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  if (isLoading) return <div className={s.loading}>Loading…</div>;

  const core = data?.[0]?.result as any;
  const config = data?.[1]?.result as any;
  const rawState = data?.[2]?.result as any;
  const fingerprints = data?.[3]?.result as any;
  const state: DealState = rawState ? (DEAL_STATES[Number(rawState.state)] ?? 'None') : 'None';
  const isBuyer = address?.toLowerCase() === core?.buyer?.toLowerCase();
  const price = config?.price as bigint;

  if (!isBuyer) {
    return (
      <div className={s.page}>
        <p>Only the buyer can accept this handover.</p>
        <Link to={`/h/${id}`}><Button variant="secondary">Back to handover</Button></Link>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className={s.page}>
        <DeedPanel clause="§ 1" title="Settlement complete">
          <p style={{ color: 'var(--verdigris)', fontWeight: 500, marginBottom: 'var(--space-4)' }}>
            The site has been transferred to your wallet and the seller has been paid.
          </p>
          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <Link to={`/c/${id}`}><Button>View certificate</Button></Link>
            <Link to={`/h/${id}`}><Button variant="secondary">Back to handover</Button></Link>
          </div>
        </DeedPanel>
      </div>
    );
  }

  const handleAccept = () => {
    if (!fingerprints?.submitted) return;
    writeContract({
      address: seisin,
      abi: SEISIN_ABI as any,
      functionName: 'accept',
      args: [dealId, fingerprints.submitted],
    });
  };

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
        <p className={s.irreversible}>
          This cannot be undone. <Link to="/risks">Risks</Link>
        </p>

        <div className={s.progress}>
          <div className={s.progressStep}>
            <span className={isPending || isConfirming ? s.stepActive : ''}>
              {isPending ? '●' : isConfirming ? '◐' : '○'}
            </span>
            <span>Checking the site is unchanged…</span>
          </div>
          <div className={s.progressStep}>
            <span>○</span>
            <span>Moving the site to your wallet…</span>
          </div>
          <div className={s.progressStep}>
            <span>○</span>
            <span>Paying the seller…</span>
          </div>
          <div className={s.progressStep}>
            <span>○</span>
            <span>Recording the handover…</span>
          </div>
        </div>

        <Button onClick={handleAccept} disabled={isPending || isConfirming || state !== 'Submitted'}>
          {isPending ? 'Waiting for wallet…' : isConfirming ? 'Settling…' : 'Confirm in wallet'}
        </Button>
      </DeedPanel>
    </div>
  );
}
