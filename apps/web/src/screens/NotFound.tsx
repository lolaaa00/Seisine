import { ErrorState } from '../kit';

export function NotFound() {
  return (
    <ErrorState
      title="Page not found"
      message="This page does not exist. Check the URL or go back to the home page."
      action={{ label: 'Go home', to: '/' }}
    />
  );
}
