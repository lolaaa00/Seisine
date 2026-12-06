import { describe, it, expect } from 'vitest';
import { assembleDeal, dealStateLabel, reasonLabel, isTerminal, formatUSDC } from '../deal.js';

describe('assembleDeal', () => {
  it('maps raw structs to Deal', () => {
    const deal = assembleDeal(
      1n,
      {
        seller: '0x1111111111111111111111111111111111111111',
        buyer: '0x2222222222222222222222222222222222222222',
        reviewer: '0x3333333333333333333333333333333333333333',
        nft: '0x4444444444444444444444444444444444444444',
        tokenId: 42n,
        container: '0x5555555555555555555555555555555555555555',
      },
      {
        price: 100_000_000n,
        sellerPayout: '0x1111111111111111111111111111111111111111',
        buyerRefund: '0x2222222222222222222222222222222222222222',
        buyerReceiver: '0x2222222222222222222222222222222222222222',
        fundWindow: 3600,
        submitWindow: 3600,
        reviewWindow: 3600,
        correctionWindow: 3600,
        disputeWindow: 3600,
      },
      { state: 3, reason: 0, round: 1, corrections: 0 },
      { openedAt: 1700000000, fundBy: 1700003600, submitBy: 1700007200, reviewBy: 1700010800, correctionBy: 0, disputeBy: 0 },
      {
        submitted: '0x0000000000000000000000000000000000000000000000000000000000000abc',
        settled: '0x0000000000000000000000000000000000000000000000000000000000000000',
      },
    );
    expect(deal.state).toBe('Submitted');
    expect(deal.round).toBe(1);
    expect(deal.price).toBe(100_000_000n);
    expect(deal.windows.fund).toBe(3600);
  });
});

describe('dealStateLabel', () => {
  it('returns labels', () => {
    expect(dealStateLabel('Opened')).toBe('Awaiting funding');
    expect(dealStateLabel('Settled')).toBe('Settled');
  });
});

describe('reasonLabel', () => {
  it('returns labels', () => {
    expect(reasonLabel('BuyerAccepted')).toBe('Buyer accepted');
    expect(reasonLabel('None')).toBe('');
  });
});

describe('isTerminal', () => {
  it('recognizes terminal states', () => {
    expect(isTerminal('Settled')).toBe(true);
    expect(isTerminal('Cancelled')).toBe(true);
    expect(isTerminal('Submitted')).toBe(false);
    expect(isTerminal('Opened')).toBe(false);
  });
});

describe('formatUSDC', () => {
  it('formats whole amounts', () => {
    expect(formatUSDC(100_000_000n)).toBe('100.00');
  });

  it('formats fractional amounts', () => {
    expect(formatUSDC(1_500_000n)).toBe('1.50');
    expect(formatUSDC(99_999n)).toBe('0.099999');
  });

  it('formats zero', () => {
    expect(formatUSDC(0n)).toBe('0.00');
  });
});
