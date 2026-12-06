import { Outlet, Link } from 'react-router-dom';
import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { Button } from '../kit';
import s from './Layout.module.css';

export function Layout() {
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();

  return (
    <>
      <header className={s.header}>
        <div>
          <Link to="/" className={s.logo}>
            Seisin
          </Link>
          <span className={s.tagline}>Delivered means yours.</span>
        </div>
        <nav className={s.nav}>
          {isConnected && (
            <Link to="/mine" className={s.navLink}>
              My handovers
            </Link>
          )}
          {isConnected ? (
            <Button
              variant="secondary"
              className={s.connectBtn}
              onClick={() => disconnect()}
            >
              {address?.slice(0, 6)}…{address?.slice(-4)}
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
    </>
  );
}
