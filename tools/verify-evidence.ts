#!/usr/bin/env npx tsx
/**
 * verify-evidence.ts — Reads a Seisin deal from the contract and prints
 * the evidence a certificate would show. Run against a live RPC or fork.
 *
 * Usage: npx tsx tools/verify-evidence.ts <dealId> [--rpc <url>]
 */

import { createPublicClient, http, type Address } from 'viem';
import { SEISIN_ABI, DEAL_STATES, REASONS, formatUSDC, outcomeLabel, outcomeSealText } from '@seisin/core';
import type { DealState, Reason } from '@seisin/core';

const xlayer = {
  id: 196,
  name: 'X Layer',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.xlayer.tech'] } },
} as const;

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args[0] === '--help') {
    console.log('Usage: npx tsx tools/verify-evidence.ts <dealId> [--rpc <url>] [--address <seisin>]');
    process.exit(0);
  }

  const dealId = BigInt(args[0]);
  const rpcIdx = args.indexOf('--rpc');
  const rpcUrl = rpcIdx >= 0 ? args[rpcIdx + 1] : process.env.XLAYER_RPC || 'https://rpc.xlayer.tech';
  const addrIdx = args.indexOf('--address');
  const seisinAddr = (addrIdx >= 0 ? args[addrIdx + 1] : process.env.SEISIN_ADDRESS || '') as Address;

  if (!seisinAddr) {
    console.error('Error: set SEISIN_ADDRESS env or pass --address <addr>');
    process.exit(1);
  }

  const client = createPublicClient({
    chain: xlayer,
    transport: http(rpcUrl),
  });

  console.log(`\n  Seisin Evidence Report`);
  console.log(`  Deal #${dealId} on ${rpcUrl}\n`);
  console.log('─'.repeat(60));

  const [core, config, state, timestamps, fingerprints] = await Promise.all([
    client.readContract({ address: seisinAddr, abi: SEISIN_ABI as any, functionName: 'getDealCore', args: [dealId] }),
    client.readContract({ address: seisinAddr, abi: SEISIN_ABI as any, functionName: 'getDealConfig', args: [dealId] }),
    client.readContract({ address: seisinAddr, abi: SEISIN_ABI as any, functionName: 'getDealState', args: [dealId] }),
    client.readContract({ address: seisinAddr, abi: SEISIN_ABI as any, functionName: 'getDealTimestamps', args: [dealId] }),
    client.readContract({ address: seisinAddr, abi: SEISIN_ABI as any, functionName: 'getDealFingerprints', args: [dealId] }),
  ]) as [any, any, any, any, any];

  const dealState: DealState = DEAL_STATES[Number(state.state)] ?? 'None';
  const reason: Reason = REASONS[Number(state.reason)] ?? 'None';
  const price = config.price as bigint;
  const feeBps = config.feeBps ? Number(config.feeBps) : 0;
  const fee = price ? (price * BigInt(feeBps)) / 10000n : 0n;
  const net = price ? price - fee : 0n;

  console.log(`\n  OUTCOME: ${outcomeSealText(dealState, reason)}`);
  console.log(`  Label:   ${outcomeLabel(dealState, reason)}\n`);

  console.log('  Parties');
  console.log(`    Seller:   ${core.seller}`);
  console.log(`    Buyer:    ${core.buyer}`);
  console.log(`    Reviewer: ${core.reviewer}`);
  console.log(`    Receiver: ${config.buyerReceiver}`);

  console.log('\n  Subject');
  console.log(`    NFT:       ${core.nft}`);
  console.log(`    Token ID:  ${core.tokenId}`);
  console.log(`    Container: ${core.container}`);

  console.log('\n  Settlement');
  console.log(`    Price:          ${formatUSDC(price)} USDC`);
  console.log(`    Fee:            ${formatUSDC(fee)} USDC (${feeBps / 100}%)`);
  console.log(`    Net to seller:  ${formatUSDC(net)} USDC`);
  console.log(`    Round:          ${state.round}`);
  console.log(`    Corrections:    ${state.corrections}`);

  const ZERO = '0x0000000000000000000000000000000000000000000000000000000000000000';
  if (fingerprints.submitted !== ZERO) {
    console.log(`    Submitted FP:   ${fingerprints.submitted}`);
  }
  if (fingerprints.settled !== ZERO) {
    console.log(`    Settled FP:     ${fingerprints.settled}`);
  }

  console.log('\n  Timestamps');
  const fmt = (ts: number | bigint) => {
    const n = Number(ts);
    return n > 0 ? new Date(n * 1000).toISOString() : '—';
  };
  console.log(`    Opened:    ${fmt(timestamps.openedAt)}`);
  console.log(`    Fund by:   ${fmt(timestamps.fundBy)}`);
  console.log(`    Submit by: ${fmt(timestamps.submitBy)}`);
  console.log(`    Review by: ${fmt(timestamps.reviewBy)}`);
  if (Number(timestamps.correctionBy) > 0) console.log(`    Correct by: ${fmt(timestamps.correctionBy)}`);
  if (Number(timestamps.disputeBy) > 0) console.log(`    Dispute by: ${fmt(timestamps.disputeBy)}`);

  console.log('\n  Contract');
  console.log(`    State:  ${dealState}`);
  console.log(`    Reason: ${reason}`);
  console.log(`    Seisin: ${seisinAddr}`);

  console.log('\n' + '─'.repeat(60));
  console.log(`  Generated: ${new Date().toISOString()}`);
  console.log(`  This is a read-only evidence report from on-chain data.\n`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
