import s from './Skeleton.module.css';

interface Props {
  lines?: number;
  width?: string;
}

export function Skeleton({ lines = 3, width = '100%' }: Props) {
  return (
    <div className={s.skeleton} style={{ width }} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className={s.line}
          style={{ width: i === lines - 1 ? '60%' : '100%' }}
        />
      ))}
    </div>
  );
}
