import { Link } from 'react-router-dom';
import { useAccount } from 'wagmi';
import { Button } from '../kit';

export function Home() {
  const { isConnected } = useAccount();
  return (
    <div style={{ maxWidth: 'var(--max-reading)', margin: '0 auto' }}>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--text-2xl)', marginBottom: 'var(--space-4)' }}>
        Verified website handover
      </h1>
      <p style={{ color: 'var(--ink-soft)', marginBottom: 'var(--space-8)', lineHeight: 1.6 }}>
        Seisin lets you hand a website to a new owner with proof: the buyer verifies the files,
        one transaction swaps the site for payment, and the buyer edits independently from that moment.
      </p>
      {isConnected ? (
        <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
          <Link to="/new"><Button>Start a handover</Button></Link>
          <Link to="/mine"><Button variant="secondary">My handovers</Button></Link>
        </div>
      ) : (
        <p style={{ color: 'var(--ink-soft)' }}>Connect your wallet to begin.</p>
      )}
    </div>
  );
}
