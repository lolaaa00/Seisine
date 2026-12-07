import s from './TxProgress.module.css';

export type StepStatus = 'pending' | 'active' | 'done' | 'failed';

export interface TxStep {
  label: string;
  status: StepStatus;
}

export function TxProgress({ steps }: { steps: TxStep[] }) {
  return (
    <ol className={s.list} aria-live="polite" aria-label="Transaction progress">
      {steps.map((step, i) => (
        <li key={i} className={`${s.step} ${s[step.status]}`}>
          <span className={s.indicator} aria-hidden="true">
            {step.status === 'done' ? '✓' : step.status === 'failed' ? '✗' : step.status === 'active' ? '•' : '–'}
          </span>
          <span>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}
