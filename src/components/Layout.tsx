import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Flame,
  HelpCircle,
  Info,
  LayoutDashboard,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDateLong, formatDateShort, todayStr } from '../lib/date';
import { upcomingExams } from '../lib/progress';
import { Avatar } from './ui';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, key: 'dashboard' },
  { to: '/planner', label: 'Study Planner', icon: CalendarDays, key: 'planner' },
  { to: '/subjects', label: 'Subjects & Syllabus', icon: BookOpen, key: 'subjects' },
  { to: '/revision', label: 'Revision', icon: RefreshCw, key: 'revision' },
  { to: '/quiz', label: 'Daily Quiz', icon: HelpCircle, key: 'quiz' },
  { to: '/focus', label: 'Focus Timer', icon: Timer, key: 'focus' },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, key: 'analytics' },
  { to: '/achievements', label: 'Achievements', icon: Trophy, key: 'achievements' },
  { to: '/settings', label: 'Settings', icon: Settings, key: 'settings' },
];

const MOBILE_NAV = [
  { to: '/', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/planner', label: 'Planner', icon: CalendarDays },
  { to: '/subjects', label: 'Subjects', icon: BookOpen },
  { to: '/quiz', label: 'Quiz', icon: HelpCircle },
  { to: '/focus', label: 'Focus', icon: Timer },
];

export function Layout() {
  const { state, toggleTheme } = useApp();
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  const today = todayStr();

  useEffect(() => {
    setNavOpen(false);
  }, [location.pathname]);

  const missedCount = state.sessions.filter(
    (s) => s.type !== 'break' && !s.completed && s.missed,
  ).length;
  const revisionDue = state.revisions.filter(
    (r) => !r.completed && r.dueDate <= today,
  ).length;
  const nextExam = upcomingExams(state, 1)[0];
  const displayName = state.profile.name.trim() || 'Student';
  const gradeLabel = state.profile.grade.trim() || 'Study planner';
  const badges: Record<string, number> = {
    planner: missedCount,
    revision: revisionDue,
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${navOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="brand-row">
          <Link to="/" className="brand" onClick={() => setNavOpen(false)}>
            <span className="brand-mark">
              <Sparkles size={20} strokeWidth={2.4} />
            </span>
            <span className="brand-text">
              <strong>StudyFlow AI</strong>
              <small>Smart study planner</small>
            </span>
          </Link>
          <button
            type="button"
            className="btn btn-icon btn-ghost sidebar-close"
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <div className="nav-section-label">Workspace</div>
        <nav className="nav-list">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const badge = badges[item.key];
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={19} strokeWidth={2.1} />
                <span>{item.label}</span>
                {badge > 0 && <span className="nav-badge">{badge}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-spacer" />

        <Link to="/planner" className="sidebar-exam-card">
          <div className="sidebar-exam-top">
            <span className="sidebar-exam-label">
              <CalendarClock size={15} /> Next exam
            </span>
            <ChevronRight size={16} />
          </div>
          {nextExam ? (
            <>
              <strong>{nextExam.title}</strong>
              <div className="sidebar-exam-meta">
                <span>{formatDateShort(nextExam.date)}</span>
                <span className="sidebar-count">
                  {nextExam.daysLeft === 0
                    ? 'Today'
                    : `${nextExam.daysLeft} day${nextExam.daysLeft === 1 ? '' : 's'} left`}
                </span>
              </div>
              <div className="sidebar-exam-bar" aria-hidden="true">
                <span
                  style={{
                    width: `${Math.max(10, Math.min(100, 100 - Math.min(nextExam.daysLeft, 28) * 3.2))}%`,
                  }}
                />
              </div>
            </>
          ) : (
            <>
              <strong>No exams on the calendar</strong>
              <p>Add exam dates in Settings to make your plan smarter.</p>
            </>
          )}
        </Link>

        <Link to="/settings" className="sidebar-profile" aria-label="Open profile settings">
          <Avatar name={displayName} size={38} />
          <span className="sidebar-profile-text">
            <strong>{displayName}</strong>
            <small>{gradeLabel}</small>
          </span>
          <Settings size={17} />
        </Link>
      </aside>

      {navOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setNavOpen(false)}
        />
      )}

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-icon btn-ghost menu-btn"
              onClick={() => setNavOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={21} />
            </button>
            <div className="topbar-mobile-brand">
              <span className="brand-mark small">
                <Sparkles size={16} strokeWidth={2.4} />
              </span>
              <strong>StudyFlow AI</strong>
            </div>
            <div className="topbar-date">
              <CalendarDays size={16} />
              <span>{formatDateLong(today)}</span>
            </div>
          </div>
          <div className="topbar-right">
            <Link to="/planner" className="energy-pill" title="Change your energy level in the planner">
              <Flame size={15} />
              <span>{state.profile.energy} energy</span>
            </Link>
            <button
              type="button"
              className="btn btn-icon btn-secondary theme-toggle"
              onClick={toggleTheme}
              aria-label={state.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={state.theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {state.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link to="/settings" className="topbar-profile">
              <Avatar name={displayName} size={34} />
              <span className="topbar-name">{displayName.split(' ')[0]}</span>
            </Link>
          </div>
        </header>

        <main className="page">
          <Outlet />
        </main>

        <nav className="bottom-nav" aria-label="Quick navigation">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={20} strokeWidth={2.1} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export function ToastViewport() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? AlertCircle : Info;
        return (
          <div key={toast.id} className={`toast toast-${toast.tone}`} role="status">
            <Icon size={18} />
            <span>{toast.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss message"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

