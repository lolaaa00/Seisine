import s from './EmptyState.module.css';

interface Props {
  message: string;
  children?: React.ReactNode;
}

export function EmptyState({ message, children }: Props) {
  return (
    <div className={s.empty}>
      <p className={s.message}>{message}</p>
      {children && <div className={s.action}>{children}</div>}
    </div>
  );
}
