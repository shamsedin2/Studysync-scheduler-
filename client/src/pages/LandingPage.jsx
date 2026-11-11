import { Link } from 'react-router-dom';
import Logo from '../components/ui/Logo';
import { useAuth } from '../context/AuthContext';
import '../styles/landing.css';

/* Sample week used by the hero illustration. Each block is a study session
   placed before its course's deadline — exactly what SSS does for students. */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const BLOCKS = [
  { day: 0, start: 0, span: 2, label: 'Data Structures', c: '#4f63d8' },
  { day: 0, start: 3, span: 1, label: 'Ethics reading', c: '#0e9384' },
  { day: 1, start: 1, span: 2, label: 'Calculus II', c: '#d9503f' },
  { day: 2, start: 0, span: 1, label: 'Ethics reading', c: '#0e9384' },
  { day: 2, start: 2, span: 2, label: 'Data Structures', c: '#4f63d8' },
  { day: 3, start: 1, span: 3, label: 'Calc II exam prep', c: '#d9503f' },
  { day: 4, start: 0, span: 2, label: 'Lab report', c: '#c47f00' },
  { day: 5, start: 1, span: 2, label: 'Lab report', c: '#c47f00' },
  { day: 6, start: 2, span: 1, label: 'Weekly review', c: '#8a4fd8' },
];
const DEADLINES = [
  { title: 'Linked list assignment', course: 'Data Structures', due: 'Wed 11:59 pm', c: '#4f63d8' },
  { title: 'Midterm exam', course: 'Calculus II', due: 'Fri 9:00 am', c: '#d9503f' },
  { title: 'Osmosis lab report', course: 'Biology Lab', due: 'Sun 5:00 pm', c: '#c47f00' },
];

function HeroWeek() {
  return (
    <div className="hero-visual" aria-hidden="true">
      <div className="deadline-pile">
        {DEADLINES.map((d, i) => (
          <div key={d.title} className="deadline-slip" style={{ '--c': d.c, '--i': i }}>
            <strong>{d.title}</strong>
            <span className="slip-meta">
              <span>{d.course}</span>
              <span>Due {d.due}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="week-board">
        <div className="week-board-head">
          {DAYS.map((day, i) => (
            <span key={day} className={i === 2 ? 'is-today' : ''}>
              {day}
            </span>
          ))}
        </div>
        <div className="week-board-grid">
          {BLOCKS.map((b, i) => (
            <div
              key={i}
              className="study-block"
              style={{
                '--c': b.c,
                gridColumn: b.day + 1,
                gridRow: `${b.start + 1} / span ${b.span}`,
                '--delay': `${0.35 + i * 0.07}s`,
              }}
            >
              {b.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  {
    title: 'Add your courses',
    body: 'Give each class a color and its credit hours. Everything you add is organized by course.',
  },
  {
    title: 'Drop in every deadline',
    body: 'Assignments, exams, projects and readings, each with a due date, priority and an honest estimate of the hours it needs.',
  },
  {
    title: 'Get a plan for the week',
    body: 'StudySync spreads the work across the hours you have before each deadline, and warns you when something will not fit.',
  },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="landing">
      <header className="landing-nav">
        <Logo />
        <nav aria-label="Account" className="landing-nav-actions">
          {isAuthenticated ? (
            <Link to="/dashboard" className="btn btn-primary">
              Open my planner
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">
                Log in
              </Link>
              <Link to="/register" className="btn btn-primary">
                Create free account
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <h1>Turn a pile of deadlines into a plan for the week.</h1>
            <p className="hero-lede">
              StudySync is a study planner for college students. Add your courses and due dates once,
              and see exactly what to work on each day — before the night-before panic.
            </p>
            <div className="hero-actions">
              <Link to={isAuthenticated ? '/dashboard' : '/register'} className="btn btn-highlight btn-lg">
                {isAuthenticated ? 'Open my planner' : 'Start planning, free'}
              </Link>
              {!isAuthenticated && (
                <Link to="/login" className="btn btn-secondary btn-lg">
                  I have an account
                </Link>
              )}
            </div>
            <p className="hero-note">Set up three courses and five tasks in under five minutes.</p>
          </div>
          <HeroWeek />
        </section>

        <section className="how" aria-labelledby="how-title">
          <h2 id="how-title">How it works</h2>
          <ol className="how-steps">
            {STEPS.map((step) => (
              <li key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="why" aria-labelledby="why-title">
          <div className="why-inner">
            <h2 id="why-title">Built for how students actually juggle a semester</h2>
            <dl className="why-list">
              <div>
                <dt>Every deadline in one place</dt>
                <dd>Stop checking the LMS, three syllabi and your inbox to find out what is due.</dd>
              </div>
              <div>
                <dt>Effort, not just dates</dt>
                <dd>A 10-hour project and a 30-minute quiz are not the same task. Estimates make the plan realistic.</dd>
              </div>
              <div>
                <dt>Private by default</dt>
                <dd>Your account is protected with a hashed password and an encrypted connection.</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <p>StudySync Scheduler — a final project by Shamseldin Adam, Holy Family University.</p>
      </footer>
    </div>
  );
}
