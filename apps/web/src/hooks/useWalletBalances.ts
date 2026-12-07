import { useAccount, useBalance, useReadContract } from 'wagmi';
import { formatUnits, type Address } from 'viem';

const USDC_ADDRESS = (import.meta.env.VITE_USDC_ADDRESS ?? '0x0000000000000000000000000000000000000000') as Address;

const ERC20_BALANCE_ABI = [
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const;

export function useWalletBalances() {
  const { address, isConnected } = useAccount();

  const { data: nativeBalance } = useBalance({
    address,
    query: { enabled: isConnected },
  });

  const { data: usdcRaw } = useReadContract({
    address: USDC_ADDRESS,
    abi: ERC20_BALANCE_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: { enabled: isConnected && !!address },
  });

  const okb = nativeBalance
    ? Number(formatUnits(nativeBalance.value, nativeBalance.decimals)).toFixed(
        nativeBalance.value > 0n ? 4 : 2,
      )
    : null;

  const usdc = usdcRaw != null
    ? Number(formatUnits(usdcRaw as bigint, 6)).toFixed(2)
    : null;

  return { okb, usdc };
}
