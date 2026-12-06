import { useAccount } from 'wagmi';
import { useState } from 'react';
import { Button } from '../kit';

export function Connect() {
  const { address, isConnected } = useAccount();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ maxWidth: '480px', margin: '0 auto', textAlign: 'center', padding: 'var(--space-12) 0' }}>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--text-xl)', marginBottom: 'var(--space-4)' }}>
        Share my address
      </h1>
      {isConnected && address ? (
        <>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-soft)', marginBottom: 'var(--space-6)' }}>
            Give this address to the seller so they can add you as the buyer or reviewer.
          </p>
          <div style={{
            background: 'var(--slate-wash)',
            padding: 'var(--space-3) var(--space-4)',
            borderRadius: 'var(--radius)',
            fontFamily: 'var(--font-mono)',
            fontSize: 'var(--text-sm)',
            wordBreak: 'break-all',
            marginBottom: 'var(--space-4)',
          }}>
            {address}
          </div>
          <Button onClick={handleCopy}>{copied ? 'Copied' : 'Copy address'}</Button>
        </>
      ) : (
        <p>Connect your wallet to see your address.</p>
      )}
    </div>
  );
}
