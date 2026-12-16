import { Link } from 'react-router-dom';

export function Logo({ light = false, onClick }: { light?: boolean; onClick?: () => void }) {
  return (
    <Link to="/" className={`brand-logo${light ? ' brand-logo--light' : ''}`} onClick={onClick} aria-label="Rida Photo Studio — Home">
      <span className="brand-logo__name">Rida</span>{' '}
      <span className="brand-logo__divider" aria-hidden="true" />{' '}
      <span className="brand-logo__studio">Photo<br />{' '}Studio</span>
    </Link>
  );
}
