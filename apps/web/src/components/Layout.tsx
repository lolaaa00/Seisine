import { Outlet, Link } from 'react-router-dom';
import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { Button, BetaStrip } from '../kit';
import { useSeisinAddress } from '../state/contracts';
import { useNetworkGuard } from '../hooks/useNetworkGuard';
import { useWalletBalances } from '../hooks/useWalletBalances';
import s from './Layout.module.css';

export function Layout() {
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();
  const seisin = useSeisinAddress();
  const { isWrongNetwork, switchToXLayer } = useNetworkGuard();
  const { okb, usdc } = useWalletBalances();

  return (
    <>
      <BetaStrip cap="25" />
      {isWrongNetwork && (
        <div className={s.networkGuard} role="alert">
          <span>Wrong network.</span>
          <button className={s.switchBtn} onClick={switchToXLayer}>
            Switch to X Layer
          </button>
        </div>
      )}
      <header className={s.header}>
        <div>
          <Link to="/" className={s.logo}>
            Seisin
          </Link>
          <span className={s.tagline}>Delivered means yours.</span>
        </div>
        <nav className={s.nav} aria-label="Main">
          {isConnected && (
            <Link to="/new" className={s.navLink}>Start a handover</Link>
          )}
          <Link to="/risks" className={s.navLink}>Risks</Link>
          {isConnected && (
            <Link to="/mine" className={s.navLink}>
              My handovers
            </Link>
          )}
          {isConnected && (
            <Link to="/connect" className={s.navLink}>
              Share address
            </Link>
          )}
          {isConnected ? (
            <Button
              variant="secondary"
              className={s.connectBtn}
              onClick={() => disconnect()}
            >
              <span>{address?.slice(0, 6)}…{address?.slice(-4)}</span>
              {usdc !== null && <span className={s.balance}>{usdc} USDC</span>}
              {okb !== null && <span className={s.balance}>{okb} OKB</span>}
            </Button>
          ) : (
            <Button
              className={s.connectBtn}
              onClick={() => connect({ connector: injected() })}
            >
              Connect wallet
            </Button>
          )}
        </nav>
      </header>
      <main className={s.main}>
        <Outlet />
      </main>
      <footer className={s.footer} role="contentinfo">
        <div className={s.footerInner}>
          <div className={s.footerLinks}>
            <Link to="/risks" className={s.footerLink}>Risks</Link>
            <a
              href="https://github.com/lolaaa00/Seisine"
              target="_blank"
              rel="noopener noreferrer"
              className={s.footerLink}
            >
              Source
            </a>
          </div>
          <div className={s.footerMeta}>
            <span className={s.footerContract}>
              Contract:{' '}
              <a
                href={`https://www.oklink.com/xlayer/address/${seisin}`}
                target="_blank"
                rel="noopener noreferrer"
                className={s.footerAddr}
              >
                {seisin.slice(0, 6)}…{seisin.slice(-4)}
              </a>
            </span>
            <span>v0.1.0-beta</span>
          </div>
        </div>
      </footer>
    </>
  );
}
