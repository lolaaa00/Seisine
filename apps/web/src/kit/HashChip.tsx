import { useCallback, useState } from 'react';
import { Copy, Check } from 'lucide-react';
import s from './HashChip.module.css';

interface Props {
  value: string;
  truncate?: number;
}

export function HashChip({ value, truncate = 6 }: Props) {
  const [copied, setCopied] = useState(false);
  const display =
    value.length > truncate * 2 + 2
      ? `${value.slice(0, truncate + 2)}…${value.slice(-truncate)}`
      : value;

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
    </span>
  );
}
