import { useParams, Link } from 'react-router-dom';
import { useAccount, useReadContracts } from 'wagmi';
import {
  SEISIN_ABI,
  DEAL_STATES,
  type DealState,
} from '@seisin/core';
import { StatusChip, DeedPanel, Button } from '../kit';
import { useSeisinAddress } from '../state/contracts';
import s from './Review.module.css';

export function Review() {
  const { id } = useParams<{ id: string }>();
  const dealId = BigInt(id ?? '0');
  const { address } = useAccount();
  const seisin = useSeisinAddress();

  const { data, isLoading } = useReadContracts({
    contracts: [
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealCore', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealState', args: [dealId] },
      { address: seisin, abi: SEISIN_ABI as any, functionName: 'getDealFingerprints', args: [dealId] },
    ],
  });

  if (isLoading) return <div className={s.loading}>Loading review…</div>;

  const core = data?.[0]?.result as any;
  const rawState = data?.[1]?.result as any;
  const state: DealState = rawState ? (DEAL_STATES[Number(rawState.state)] ?? 'None') : 'None';
  const isBuyer = address?.toLowerCase() === core?.buyer?.toLowerCase();

  return (
    <div className={s.page}>
      <div className={s.breadcrumb}>
        <Link to={`/h/${id}`}>Handover #{id}</Link> &rsaquo; Review
      </div>

      <div className={s.header}>
        <h1 className={s.title}>Review</h1>
        <StatusChip state={state} />
      </div>

      <div className={s.split}>
        <div className={s.preview}>
          Site preview will load from the container's files
        </div>

        <div>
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
        </div>
      </div>

      {isBuyer && state === 'Submitted' && (
        <div className={s.decisionBar}>
          <Link to={`/h/${id}/accept`}><Button>Accept and pay</Button></Link>
          <Link to={`/h/${id}/changes`}><Button variant="secondary">Ask for changes</Button></Link>
          <Link to={`/h/${id}/dispute`}><Button variant="destructive">Raise a problem</Button></Link>
        </div>
      )}
    </div>
  );
}
