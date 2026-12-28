import { Link } from 'react-router-dom';
import { cx } from './ui';

export const APP_NAME = import.meta.env.VITE_APP_NAME || 'The Adi Tech';

// The Adi Tech logo, shown in the admin panel, staff login, scanner and the general public pages
export const LOGO_SRC = '/brand/theaditech-logo.svg';

const SIZES = {
  sm: 'h-9',
  md: 'h-12',
  lg: 'h-16',
};

export default function Logo({ to = '/', size = 'md', className }) {
  return (
    <Link to={to} className={cx('inline-flex shrink-0 items-center', className)} aria-label={APP_NAME}>
      <img src={LOGO_SRC} alt={APP_NAME} className={cx('w-auto object-contain', SIZES[size] || SIZES.md)} />
    </Link>
  );
}
