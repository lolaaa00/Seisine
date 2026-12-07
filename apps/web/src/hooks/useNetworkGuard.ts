import { useAccount, useSwitchChain } from 'wagmi';

export function useNetworkGuard() {
  const { chain, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();

  const isWrongNetwork = isConnected && chain?.id !== 196;

  const switchToXLayer = () => {
    switchChain({ chainId: 196 });
  };

  return { isWrongNetwork, switchToXLayer };
}
