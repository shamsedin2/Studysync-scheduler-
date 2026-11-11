import { Link } from 'react-router-dom';

export default function Logo({ to = '/', light = false }) {
  return (
    <Link to={to} className={`logo ${light ? 'logo-light' : ''}`} aria-label="StudySync home">
      <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill={light ? '#2a2d55' : '#1b1d3a'} />
        <rect x="14" y="18" width="36" height="32" rx="6" fill="none" stroke="#f6c453" strokeWidth="4" />
        <path d="M14 28h36" stroke="#f6c453" strokeWidth="4" />
        <path d="M24 12v10M40 12v10" stroke="#f6c453" strokeWidth="4" strokeLinecap="round" />
        <path
          d="M25 39l5 5 10-10"
          fill="none"
          stroke="#7ee0c3"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>StudySync</span>
    </Link>
  );
}
