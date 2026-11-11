import { Link } from 'react-router-dom';
import Logo from '../components/ui/Logo';

export default function NotFoundPage() {
  return (
    <div className="page-loader" style={{ gap: 18, padding: 24, textAlign: 'center' }}>
      <Logo />
      <h1 style={{ fontSize: 'var(--step-4)' }}>This page is not on the schedule</h1>
      <p style={{ color: 'var(--text-muted)' }}>The link may be broken or the page was moved.</p>
      <Link to="/" className="btn btn-primary">
        Go to the home page
      </Link>
    </div>
  );
}
