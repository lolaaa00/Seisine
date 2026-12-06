import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { type Address, erc20Abi } from 'viem';

const USDC_ADDRESS = (import.meta.env.VITE_USDC_ADDRESS ?? '0x0000000000000000000000000000000000000000') as Address;

export function useUsdcApproval(spender: Address, amount: bigint) {
  const { address } = useAccount();

  const { data: allowance, refetch } = useReadContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [address!, spender],
    query: { enabled: !!address },
  });

  const { data: balance } = useReadContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [address!],
    query: { enabled: !!address },
  });

  const { writeContract, data: txHash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  const needsApproval = (allowance ?? 0n) < amount;
  const hasSufficientBalance = (balance ?? 0n) >= amount;

  const approve = () => {
    writeContract({
      address: USDC_ADDRESS,
      abi: erc20Abi,
      functionName: 'approve',
      args: [spender, amount],
    });
  };

  return {
    allowance: allowance ?? 0n,
    balance: balance ?? 0n,
    needsApproval,
    hasSufficientBalance,
    approve,
    refetch,
    isApproving: isPending || isConfirming,
    isApproved: isSuccess,
  };
}
