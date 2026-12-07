import { useState } from 'react';
import s from './RegisterStrip.module.css';

export interface RegisterEntry {
  date: string;
  event: string;
  txHash?: string;
  active?: boolean;
}

function explorerUrl(hash: string): string {
  return `https://www.oklink.com/xlayer/tx/${hash}`;
}

export function RegisterStrip({ entries }: { entries: RegisterEntry[] }) {
  const [expanded, setExpanded] = useState(false);
  const activeEntry = entries.find((e) => e.active) ?? entries[entries.length - 1];

  return (
    <div className={s.strip} role="list" aria-label="Register">
      {activeEntry && (
        <div className={s.mobileSummary}>
          <span className={s.mobileEvent}>{activeEntry.event}</span>
          <span className={s.mobileDate}>{activeEntry.date}</span>
          <button
            className={s.expandBtn}
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
          >
            {expanded ? 'Hide steps' : 'All steps'}
          </button>
        </div>
      )}
      <div className={`${s.entries} ${expanded ? s.entriesExpanded : ''}`}>
        {entries.map((e, i) => (
          <div
            key={i}
            className={`${s.entry} ${e.active ? s.active : ''}`}
            role="listitem"
          >
            <span className={s.date}>{e.date}</span>
            <span className={s.rule} aria-hidden="true" />
            <span className={s.event}>{e.event}</span>
            {e.txHash && (
              <a
                href={explorerUrl(e.txHash)}
                target="_blank"
                rel="noopener noreferrer"
                className={s.txLink}
                aria-label={`Transaction ${e.txHash.slice(0, 8)}`}
              >
                tx {e.txHash.slice(0, 6)}…{e.txHash.slice(-4)}
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
