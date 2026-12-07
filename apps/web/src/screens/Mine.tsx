import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAccount, useReadContracts } from 'wagmi';
import { SEISIN_ABI, type DealState, DEAL_STATES } from '@seisin/core';
import { StatusChip, Button, EmptyState, Skeleton } from '../kit';
import { useSeisinAddress } from '../state/contracts';
import s from './Mine.module.css';

type Role = 'seller' | 'buyer' | 'reviewer';
const ROLES: { label: string; value: Role; code: number }[] = [
  { label: 'Selling', value: 'seller', code: 0 },
  { label: 'Buying', value: 'buyer', code: 1 },
  { label: 'Reviewing', value: 'reviewer', code: 2 },
];

export function Mine() {
  const { address, isConnected } = useAccount();
  const seisin = useSeisinAddress();
  const [role, setRole] = useState<Role>('seller');
  const roleCode = ROLES.find((r) => r.value === role)!.code;

  const { data: countData, isLoading: isCountLoading } = useReadContracts({
    contracts: [
      {
        address: seisin,
        abi: SEISIN_ABI as any,
        functionName: 'dealCount',
        args: [address!, roleCode],
      },
    ],
    query: { enabled: isConnected },
  });

  const count = countData?.[0]?.result ? Number(countData[0].result) : 0;

  const { data: idsData } = useReadContracts({
    contracts: [
      {
        address: seisin,
        abi: SEISIN_ABI as any,
        functionName: 'dealsOf',
        args: [address!, roleCode, 0n, BigInt(Math.min(count, 50))],
      },
    ],
    query: { enabled: isConnected && count > 0 },
  });

  const ids: bigint[] = (idsData?.[0]?.result as bigint[]) ?? [];

  const { data: statesData } = useReadContracts({
    contracts: ids.map((id) => ({
      address: seisin,
      abi: SEISIN_ABI as any,
      functionName: 'getDealState',
      args: [id],
    })),
    query: { enabled: ids.length > 0 },
  });

  const { data: coresData } = useReadContracts({
    contracts: ids.map((id) => ({
      address: seisin,
      abi: SEISIN_ABI as any,
      functionName: 'getDealCore',
      args: [id],
    })),
    query: { enabled: ids.length > 0 },
  });

  if (!isConnected) {
    return (
      <div className={s.page}>
        <h1 className={s.title}>My handovers</h1>
        <EmptyState message="Connect your wallet to see your handovers. Seisin reads the contract to find deals where your address is seller, buyer or reviewer." />
      </div>
    );
  }

  return (
    <div className={s.page}>
      <h1 className={s.title}>My handovers</h1>
      <div className={s.tabs}>
        {ROLES.map((r) => (
          <button
            key={r.value}
            className={`${s.tab} ${role === r.value ? s.tabActive : ''}`}
            onClick={() => setRole(r.value)}
          >
            {r.label}
          </button>
        ))}
      </div>

      {isCountLoading ? (
        <Skeleton lines={3} />
      ) : count === 0 ? (
        <EmptyState message={`No handovers as ${role}.`}>
          {role === 'seller' && (
            <Link to="/new"><Button>Start a handover</Button></Link>
          )}
        </EmptyState>
      ) : (
        <div className={s.list}>
          {ids
            .slice()
            .reverse()
            .map((id, i) => {
              const idx = ids.length - 1 - i;
              const rawState = statesData?.[idx]?.result as any;
              const state: DealState = rawState ? (DEAL_STATES[Number(rawState.state)] ?? 'None') : 'None';
              const core = coresData?.[idx]?.result as any;
              const counterparty =
                role === 'seller'
                  ? core?.buyer
                  : role === 'buyer'
                    ? core?.seller
                    : core?.seller;
              return (
                <Link to={`/h/${id.toString()}`} key={id.toString()} className={s.card}>
                  <div className={s.cardHeader}>
                    <span className={s.cardId}>Handover #{id.toString()}</span>
                    <StatusChip state={state} />
                  </div>
                  <div className={s.cardMeta}>
                    {counterparty && (
                      <span>
                        {role === 'seller' ? 'Buyer' : 'Seller'}:{' '}
                        {counterparty.slice(0, 6)}…{counterparty.slice(-4)}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
        </div>
      )}
    </div>
  );
}
