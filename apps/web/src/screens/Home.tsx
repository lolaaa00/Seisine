import { Link } from 'react-router-dom';
import { useAccount, useConnect } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { Button, Seal } from '../kit';
import s from './Home.module.css';

export function Home() {
  const { isConnected } = useAccount();
  const { connect } = useConnect();
  return (
    <div className={s.page}>
      <div className={s.hero}>
        <Seal level="transferred" size={64} />
        <h1 className={s.title}>Verified website handover</h1>
        <p className={s.subtitle}>
          Seisin lets you hand a website to a new owner with proof: the buyer verifies the files,
          one transaction swaps the site for payment, and the buyer edits independently from that moment.
        </p>
      </div>

      <div className={s.steps}>
        <div className={s.step}>
          <span className={s.stepNum}>1</span>
          <div>
            <h2 className={s.stepTitle}>Verify</h2>
            <p className={s.stepText}>The buyer checks every file against cryptographic fingerprints.</p>
          </div>
        </div>
        <div className={s.step}>
          <span className={s.stepNum}>2</span>
          <div>
            <h2 className={s.stepTitle}>Transfer</h2>
            <p className={s.stepText}>One atomic transaction swaps the Circuit NFT for USDC.</p>
          </div>
        </div>
        <div className={s.step}>
          <span className={s.stepNum}>3</span>
          <div>
            <h2 className={s.stepTitle}>Own</h2>
            <p className={s.stepText}>The buyer edits the site independently. A certificate records the handover.</p>
          </div>
        </div>
      </div>

      <div className={s.actions}>
        {isConnected ? (
          <>
            <Link to="/new"><Button>Start a handover</Button></Link>
            <Link to="/mine"><Button variant="secondary">Find my handovers</Button></Link>
          </>
        ) : (
          <div className={s.connectPanel}>
            <p className={s.connectText}>Connect your wallet to start or join a handover. Seisin reads the X Layer contract to identify your role and show your deals.</p>
            <Button onClick={() => connect({ connector: injected() })}>Connect wallet</Button>
          </div>
        )}
      </div>

      <div className={s.sampleLink}>
        <Link to="/c/0" className={s.sampleAnchor}>See what a certificate looks like</Link>
      </div>
    </div>
  );
}
