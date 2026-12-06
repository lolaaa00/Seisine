import { useState, useCallback } from 'react';
import { useWriteContract, useWaitForTransactionReceipt, usePublicClient } from 'wagmi';
import { type Abi, type Address, decodeErrorResult } from 'viem';
import { SEISIN_ABI, decodeContractError, type ContractError } from '@seisin/core';

export type TxPhase = 'idle' | 'pending' | 'confirming' | 'success' | 'error';

export interface TxState {
  phase: TxPhase;
  hash?: `0x${string}`;
  error?: ContractError;
  rawError?: string;
}

export function useSeisinTx() {
  const [state, setState] = useState<TxState>({ phase: 'idle' });
  const { writeContractAsync } = useWriteContract();
  const client = usePublicClient();

  const execute = useCallback(
    async (params: {
      address: Address;
      functionName: string;
      args: readonly unknown[];
    }) => {
      setState({ phase: 'pending' });
      try {
        const hash = await writeContractAsync({
          address: params.address,
          abi: SEISIN_ABI as any,
          functionName: params.functionName,
          args: params.args as any,
        });
        setState({ phase: 'confirming', hash });

        const receipt = await client!.waitForTransactionReceipt({ hash });
        if (receipt.status === 'success') {
          setState({ phase: 'success', hash });
        } else {
          setState({
            phase: 'error',
            hash,
            error: decodeContractError('unknown'),
            rawError: 'Transaction reverted',
          });
        }
        return receipt;
      } catch (err: any) {
        const message = err?.message ?? String(err);
        if (message.includes('User rejected') || message.includes('user rejected')) {
          setState({ phase: 'idle' });
          return null;
        }

        let contractError: ContractError | undefined;
        try {
          if (err?.data) {
            const decoded = decodeErrorResult({ abi: SEISIN_ABI as Abi, data: err.data });
            contractError = decodeContractError(decoded.errorName);
          }
        } catch {
          // Could not decode — use raw message
        }

        if (!contractError) {
          for (const errorName of [
            'BadState', 'NotSeller', 'NotBuyer', 'NotReviewer', 'NotParty',
            'TooEarly', 'TooLate', 'BadRound', 'BadFingerprint', 'BadWindow',
            'BadPrice', 'BadAddress', 'NotCircuit', 'NotOpened', 'NotHolder',
            'NotApproved', 'ActiveDealExists', 'FundingShortfall', 'TransferFailed',
          ]) {
            if (message.includes(errorName)) {
              contractError = decodeContractError(errorName);
              break;
            }
          }
        }

        setState({
          phase: 'error',
          error: contractError ?? {
            name: 'Unknown',
            message: 'The transaction failed.',
            movedAssets: 'unknown',
            nextAction: 'Check the transaction details.',
          },
          rawError: message.slice(0, 500),
        });
        return null;
      }
    },
    [writeContractAsync, client],
  );

  const reset = useCallback(() => setState({ phase: 'idle' }), []);

  return { ...state, execute, reset };
}
