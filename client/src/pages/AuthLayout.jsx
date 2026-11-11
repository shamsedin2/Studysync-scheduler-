import Logo from '../components/ui/Logo';
import '../styles/auth.css';

/** Shared two-column frame for the login and registration pages. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth">
      <aside className="auth-aside" aria-hidden="true">
        <Logo light />
        <div className="auth-aside-body">
          <p className="auth-aside-quote">
            Know what to study between classes, without planning the whole week in your head.
          </p>
          <ul className="auth-aside-week">
            <li style={{ '--c': '#4f63d8' }}>
              <span>Mon</span>Data Structures, 2 h
            </li>
            <li style={{ '--c': '#d9503f' }}>
              <span>Tue</span>Calculus II, 1.5 h
            </li>
            <li style={{ '--c': '#0e9384' }}>
              <span>Wed</span>Ethics reading, 1 h
            </li>
          </ul>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-mobile-logo">
          <Logo />
        </div>
        <div className="auth-card">
          <h1>{title}</h1>
          {subtitle && <p className="auth-subtitle">{subtitle}</p>}
          {children}
        </div>
        {footer && <p className="auth-footer">{footer}</p>}
      </main>
    </div>
  );
}
