import { useAccount } from 'wagmi';
import { Button, useToast } from '../kit';
import s from './Connect.module.css';

export function Connect() {
  const { address, isConnected } = useAccount();
  const toast = useToast();

  const handleCopy = async () => {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    toast('Address copied');
  };

  return (
    <div className={s.page}>
      <h1 className={s.title}>Share my address</h1>
      {isConnected && address ? (
        <>
          <p className={s.hint}>
            Give this address to the seller so they can add you as the buyer or reviewer.
          </p>
          <div className={s.address}>{address}</div>
          <Button onClick={handleCopy}>Copy address</Button>
        </>
      ) : (
        <p>Connect your wallet to see your address.</p>
      )}
    </div>
  );
}
