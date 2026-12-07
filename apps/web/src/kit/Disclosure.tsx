import { useState, useId } from 'react';
import { ChevronDown } from 'lucide-react';
import s from './Disclosure.module.css';

interface Props {
  label: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  onOpen?: () => void;
}

export function Disclosure({ label, children, defaultOpen = false, onOpen }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const triggerId = `disc-btn-${id}`;
  const contentId = `disc-${id}`;

  return (
    <div className={s.disclosure}>
      <button
        id={triggerId}
        className={s.trigger}
        onClick={() => { const next = !open; setOpen(next); if (next && onOpen) onOpen(); }}
        aria-expanded={open}
        aria-controls={contentId}
      >
        <span>{label}</span>
        <ChevronDown size={16} className={`${s.icon} ${open ? s.iconOpen : ''}`} />
      </button>
      <div
        id={contentId}
        className={`${s.content} ${open ? s.contentOpen : ''}`}
        role="region"
        aria-labelledby={triggerId}
        hidden={!open}
      >
        {children}
      </div>
    </div>
  );
}
