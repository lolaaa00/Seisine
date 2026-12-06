import type { DealState } from '@seisin/core';
import s from './StatusChip.module.css';

function variant(state: DealState): string {
  switch (state) {
    case 'Submitted':
    case 'Funded':
    case 'Correcting':
      return s.active;
    case 'Opened':
    case 'Disputed':
      return s.pending;
    case 'Settled':
      return s.terminal;
    case 'Cancelled':
      return s.error;
    default:
      return s.terminal;
  }
}

export function StatusChip({ state }: { state: DealState }) {
  return <span className={`${s.chip} ${variant(state)}`}>{state}</span>;
}
