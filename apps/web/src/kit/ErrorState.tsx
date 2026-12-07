import { Link } from 'react-router-dom';
import { Button } from './Button';
import s from './ErrorState.module.css';

interface Props {
  title: string;
  message: string;
  action?: { label: string; to: string };
  retry?: () => void;
}

export function ErrorState({ title, message, action, retry }: Props) {
  return (
    <div className={s.container} role="alert">
      <div className={s.icon}>!</div>
      <h2 className={s.title}>{title}</h2>
      <p className={s.message}>{message}</p>
      <div className={s.actions}>
        {retry && (
          <Button variant="secondary" onClick={retry}>Try again</Button>
        )}
        {action && (
          <Link to={action.to}><Button variant="secondary">{action.label}</Button></Link>
        )}
      </div>
    </div>
  );
}
