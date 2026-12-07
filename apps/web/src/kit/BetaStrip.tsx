import s from './BetaStrip.module.css';

export function BetaStrip({ cap }: { cap?: string }) {
  return (
    <div className={s.strip} role="status">
      <span>Beta</span>
      <span className={s.sep} aria-hidden="true">·</span>
      <span>not independently audited</span>
      {cap && (
        <>
          <span className={s.sep} aria-hidden="true">·</span>
          <span>deal limit {cap} USDC</span>
        </>
      )}
    </div>
  );
}
