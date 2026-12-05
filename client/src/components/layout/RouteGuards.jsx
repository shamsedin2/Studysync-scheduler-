import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

function FullPageLoader() {
  return (
    <div className="page-loader" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>Loading your planner…</span>
    </div>
  );
}

/**
 * Shown when a saved session could not be checked because the API is down or
 * still waking up. The session is kept, so "Try again" usually just works.
 */
function ServerUnreachable() {
  const { restoreError, retry, logout } = useAuth();
  return (
    <main className="crash" role="alert">
      <h1>Can&apos;t reach StudySync right now</h1>
      <p>
        {restoreError?.message || 'The server did not respond.'} You&apos;re still signed in. If the
        app was idle, the server may need up to a minute to wake up.
      </p>
      <div className="crash-actions">
        <button type="button" className="btn btn-primary" onClick={retry}>
          Try again
        </button>
        <button type="button" className="btn btn-ghost" onClick={logout}>
          Log out
        </button>
      </div>
    </main>
  );
}

/** Only logged-in users may pass; others go to /login and come back after. */
export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'checking') return <FullPageLoader />;
  if (status === 'unreachable') return <ServerUnreachable />;
  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

/** Login / register pages: already-logged-in users go straight to the dashboard. */
export function PublicOnlyRoute() {
  const { status } = useAuth();
  if (status === 'checking') return <FullPageLoader />;
  if (status === 'unreachable') return <ServerUnreachable />;
  if (status === 'authenticated') return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
