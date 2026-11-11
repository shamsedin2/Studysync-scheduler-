import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Hi, {user?.name?.split(' ')[0]}</h1>
          <p>Your courses and tasks will appear here.</p>
        </div>
      </header>
    </div>
  );
}
