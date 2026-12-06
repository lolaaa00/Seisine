import { type ReactNode } from 'react';
import s from './DeedPanel.module.css';

interface Props {
  clause?: string;
  title: string;
  children: ReactNode;
}

export function DeedPanel({ clause, title, children }: Props) {
  return (
    <section className={s.panel}>
      <h3 className={s.heading}>
        {clause && <span className={s.clause}>{clause}</span>}
        {title}
      </h3>
      {children}
    </section>
  );
}
