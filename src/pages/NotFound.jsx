import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '../components/ui';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-6 py-28 text-center">
      <span className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
        <Compass className="h-8 w-8" />
      </span>
      <p className="eyebrow mb-3">Page not found</p>
      <h1 className="heading-display text-4xl">This page does not exist</h1>
      <p className="mt-3 text-ink-400">The link may be old or typed incorrectly.</p>
      <Button as={Link} to="/" size="lg" className="mt-8">
        Go to events
      </Button>
    </div>
  );
}
