import type { Address, Deal, DealState, Reason, Hex32 } from './types.js';
import { DEAL_STATES, REASONS } from './types.js';

export interface RawDealCore {
  seller: Address;
  buyer: Address;
  reviewer: Address;
  nft: Address;
  tokenId: bigint;
  container: Address;
}

export interface RawDealConfig {
  price: bigint;
  sellerPayout: Address;
  buyerRefund: Address;
  buyerReceiver: Address;
  fundWindow: number;
  submitWindow: number;
  reviewWindow: number;
  correctionWindow: number;
  disputeWindow: number;
}

export interface RawDealState {
  state: number;
  reason: number;
  round: number;
  corrections: number;
}

export interface RawDealTimestamps {
  openedAt: number;
  fundBy: number;
  submitBy: number;
  reviewBy: number;
  correctionBy: number;
  disputeBy: number;
}

export interface RawDealFingerprints {
  submitted: Hex32;
  settled: Hex32;
}

export function assembleDeal(
  id: bigint,
  core: RawDealCore,
  config: RawDealConfig,
  state: RawDealState,
  timestamps: RawDealTimestamps,
  fingerprints: RawDealFingerprints,
): Deal {
  return {
    id,
    seller: core.seller,
    buyer: core.buyer,
    reviewer: core.reviewer,
    nft: core.nft,
    tokenId: core.tokenId,
    container: core.container,
    price: config.price,
    sellerPayout: config.sellerPayout,
    buyerRefund: config.buyerRefund,
    buyerReceiver: config.buyerReceiver,
    windows: {
      fund: config.fundWindow,
      submit: config.submitWindow,
      review: config.reviewWindow,
      correction: config.correctionWindow,
      dispute: config.disputeWindow,
    },
    state: (DEAL_STATES[state.state] ?? 'None') as DealState,
    reason: (REASONS[state.reason] ?? 'None') as Reason,
    round: state.round,
    corrections: state.corrections,
    deadlines: {
      fundBy: timestamps.fundBy,
      submitBy: timestamps.submitBy,
      reviewBy: timestamps.reviewBy,
      correctionBy: timestamps.correctionBy,
      disputeBy: timestamps.disputeBy,
    },
    submittedFingerprint: fingerprints.submitted,
    settledFingerprint: fingerprints.settled,
  };
}

export function dealStateLabel(state: DealState): string {
  const labels: Record<DealState, string> = {
    None: 'No deal',
    Opened: 'Awaiting funding',
    Funded: 'Awaiting submission',
    Submitted: 'Under review',
    Correcting: 'Changes requested',
    Disputed: 'In dispute',
    Settled: 'Settled',
    Cancelled: 'Cancelled',
  };
  return labels[state];
}

export function reasonLabel(reason: Reason): string {
  const labels: Record<Reason, string> = {
    None: '',
    SellerCancelled: 'Seller cancelled',
    FundExpired: 'Funding expired',
    SubmitExpired: 'Submission expired',
    BuyerDeclined: 'Buyer declined',
    ReviewExpired: 'Review expired',
    CorrectionExpired: 'Correction expired',
    ReviewerRefund: 'Reviewer refunded',
    DisputeExpired: 'Dispute expired',
    BuyerAccepted: 'Buyer accepted',
    ReviewerReleased: 'Reviewer released',
  };
  return labels[reason];
}

export function isTerminal(state: DealState): boolean {
  return state === 'Settled' || state === 'Cancelled';
}

export type OutcomeLabel =
  | 'Fully handed over'
  | 'Handed over with limitations'
  | 'Transferred, pending first edit'
  | 'Not completed';

export function outcomeLabel(state: DealState, reason: Reason): OutcomeLabel {
  if (state === 'Settled') {
    if (reason === 'BuyerAccepted') return 'Fully handed over';
    if (reason === 'ReviewerReleased') return 'Handed over with limitations';
    return 'Transferred, pending first edit';
  }
  if (state === 'Cancelled') return 'Not completed';
  return 'Transferred, pending first edit';
}

export function outcomeSealText(state: DealState, reason: Reason): string {
  if (state === 'Settled' && reason === 'BuyerAccepted') return 'FULLY HANDED OVER';
  if (state === 'Settled' && reason === 'ReviewerReleased') return 'HANDED OVER (REVIEWER RELEASED)';
  if (state === 'Cancelled') return `CANCELLED — ${reasonLabel(reason)}`;
  return 'PENDING';
}

export function formatUSDC(amount: bigint): string {
  const whole = amount / 1_000_000n;
  const frac = amount % 1_000_000n;
  if (frac === 0n) return `${whole}.00`;
  const fracStr = frac.toString().padStart(6, '0').replace(/0+$/, '');
  return `${whole}.${fracStr.length < 2 ? fracStr.padEnd(2, '0') : fracStr}`;
}
