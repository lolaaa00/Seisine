import type { ContractError } from '@seisin/core';

interface Props {
  error: ContractError;
  onDismiss?: () => void;
}

export function TxError({ error, onDismiss }: Props) {
  return (
    <div role="alert" aria-live="assertive" style={{
      background: 'var(--paper-raised)',
      border: '1px solid var(--wax)',
      borderRadius: 'var(--radius)',
      padding: 'var(--space-3) var(--space-4)',
      fontSize: 'var(--text-sm)',
    }}>
      <div style={{ color: 'var(--wax)', fontWeight: 500, marginBottom: 'var(--space-1)' }}>
        Transaction failed
      </div>
      <p style={{ marginBottom: 'var(--space-2)' }}>{error.message}</p>
      {error.movedAssets !== 'none' && error.movedAssets !== 'unknown' && (
        <p style={{ color: 'var(--ochre)', marginBottom: 'var(--space-2)' }}>
          Moved: {error.movedAssets}
        </p>
      )}
      <p style={{ color: 'var(--ink-soft)' }}>{error.nextAction}</p>
      {onDismiss && (
        <button
          onClick={onDismiss}
          style={{
            marginTop: 'var(--space-2)',
            background: 'none',
            border: 'none',
            color: 'var(--ink-soft)',
            cursor: 'pointer',
            textDecoration: 'underline',
            fontSize: 'var(--text-sm)',
          }}
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
