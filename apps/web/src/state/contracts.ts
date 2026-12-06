import type { Address } from 'viem';

// Deployment address — set after mainnet deployment.
// For now, placeholder that will be overridden by env.
const SEISIN_ADDRESS = (import.meta.env.VITE_SEISIN_ADDRESS ?? '0x0000000000000000000000000000000000000000') as Address;

export function useSeisinAddress(): Address {
  return SEISIN_ADDRESS;
}
