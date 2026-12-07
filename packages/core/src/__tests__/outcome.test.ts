import { describe, it, expect } from 'vitest';
import { outcomeLabel, outcomeSealText, type OutcomeLabel } from '../deal.js';
import type { DealState, Reason } from '../types.js';

describe('outcomeLabel (§9.4)', () => {
  const cases: Array<{ state: DealState; reason: Reason; expected: OutcomeLabel }> = [
    { state: 'Settled', reason: 'BuyerAccepted', expected: 'Fully handed over' },
    { state: 'Settled', reason: 'ReviewerReleased', expected: 'Handed over with limitations' },
    { state: 'Cancelled', reason: 'SellerCancelled', expected: 'Not completed' },
    { state: 'Cancelled', reason: 'FundExpired', expected: 'Not completed' },
    { state: 'Cancelled', reason: 'SubmitExpired', expected: 'Not completed' },
    { state: 'Cancelled', reason: 'BuyerDeclined', expected: 'Not completed' },
    { state: 'Cancelled', reason: 'ReviewExpired', expected: 'Not completed' },
    { state: 'Cancelled', reason: 'CorrectionExpired', expected: 'Not completed' },
    { state: 'Cancelled', reason: 'ReviewerRefund', expected: 'Not completed' },
    { state: 'Cancelled', reason: 'DisputeExpired', expected: 'Not completed' },
    { state: 'Opened', reason: 'None', expected: 'Transferred, pending first edit' },
    { state: 'Funded', reason: 'None', expected: 'Transferred, pending first edit' },
    { state: 'Submitted', reason: 'None', expected: 'Transferred, pending first edit' },
    { state: 'Correcting', reason: 'None', expected: 'Transferred, pending first edit' },
    { state: 'Disputed', reason: 'None', expected: 'Transferred, pending first edit' },
  ];

  for (const { state, reason, expected } of cases) {
    it(`${state}/${reason} → "${expected}"`, () => {
      expect(outcomeLabel(state, reason)).toBe(expected);
    });
  }
});

describe('outcomeSealText', () => {
  it('Settled/BuyerAccepted → FULLY HANDED OVER', () => {
    expect(outcomeSealText('Settled', 'BuyerAccepted')).toBe('FULLY HANDED OVER');
  });

  it('Settled/ReviewerReleased → HANDED OVER (REVIEWER RELEASED)', () => {
    expect(outcomeSealText('Settled', 'ReviewerReleased')).toBe('HANDED OVER (REVIEWER RELEASED)');
  });

  it('Cancelled shows reason', () => {
    expect(outcomeSealText('Cancelled', 'BuyerDeclined')).toBe('CANCELLED — Buyer declined');
    expect(outcomeSealText('Cancelled', 'ReviewerRefund')).toBe('CANCELLED — Reviewer refunded');
  });

  it('non-terminal states → PENDING', () => {
    expect(outcomeSealText('Submitted', 'None')).toBe('PENDING');
  });
});

describe('claims ladder (§9.4) — forbidden phrases never appear', () => {
  const BANNED = [
    'secure',
    'guaranteed',
    'trustless',
    'audited',
    'exclusive ownership',
    'fully decentralised',
    '100% safe',
  ];

  const allLabels = [
    outcomeSealText('Settled', 'BuyerAccepted'),
    outcomeSealText('Settled', 'ReviewerReleased'),
    outcomeSealText('Cancelled', 'SellerCancelled'),
    outcomeSealText('Cancelled', 'FundExpired'),
    outcomeSealText('Cancelled', 'BuyerDeclined'),
    outcomeSealText('Cancelled', 'ReviewerRefund'),
    outcomeSealText('Cancelled', 'DisputeExpired'),
    outcomeSealText('Submitted', 'None'),
    outcomeLabel('Settled', 'BuyerAccepted'),
    outcomeLabel('Settled', 'ReviewerReleased'),
    outcomeLabel('Cancelled', 'SellerCancelled'),
    outcomeLabel('Opened', 'None'),
  ];

  for (const banned of BANNED) {
    it(`no label contains "${banned}"`, () => {
      for (const label of allLabels) {
        expect(label.toLowerCase()).not.toContain(banned.toLowerCase());
      }
    });
  }
});
