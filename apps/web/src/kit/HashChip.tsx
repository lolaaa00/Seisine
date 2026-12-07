import { useCallback, useState } from 'react';
import { Copy, Check, ExternalLink } from 'lucide-react';
import s from './HashChip.module.css';

interface Props {
  value: string;
  truncate?: number;
}

function explorerUrl(value: string): string | null {
  if (!value || !value.startsWith('0x')) return null;
  if (value.length === 42) return `https://www.oklink.com/xlayer/address/${value}`;
  if (value.length === 66) return `https://www.oklink.com/xlayer/tx/${value}`;
  return null;
}

export function HashChip({ value, truncate = 6 }: Props) {
  const [copied, setCopied] = useState(false);
  const display =
    value.length > truncate * 2 + 2
      ? `${value.slice(0, truncate + 2)}…${value.slice(-truncate)}`
      : value;
  const url = explorerUrl(value);

  const copy = useCallback(() => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [value]);

  return (
    <span className={s.chip}>
      <span className={s.text} title={value}>{display}</span>
      <button className={s.copy} onClick={copy} aria-label="Copy">
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={s.explorer}
          aria-label="View on explorer"
        >
          <ExternalLink size={12} />
        </a>
      )}
    </span>
  );
}
