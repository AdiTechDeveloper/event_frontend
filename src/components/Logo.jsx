import { Link } from 'react-router-dom';
import { cx } from './ui';

export const APP_NAME = import.meta.env.VITE_APP_NAME || 'EventSuite';

export default function Logo({ to = '/', className }) {
  return (
    <Link to={to} className={cx('group inline-flex items-center gap-3', className)}>
      <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 via-brand-500 to-pink-400 shadow-lg shadow-brand-500/25">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path d="M6 4h12v3H9.5v3H17v3H9.5v4H18v3H6z" fill="#fff" />
        </svg>
      </span>
      <span className="font-display text-xl font-semibold tracking-tight text-ink-900">{APP_NAME}</span>
    </Link>
  );
}
