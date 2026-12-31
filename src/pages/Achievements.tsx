import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookCheck,
  CheckCircle2,
  Flame,
  ListChecks,
  Lock,
  RefreshCw,
  Rocket,
  Target,
  Timer,
  Trophy,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyState, PageHeader, ProgressBar } from '../components/ui';
import { ProgressRing } from '../components/charts';
import { formatDateShort } from '../lib/date';
import { achievementsList } from '../lib/progress';

const ICONS: Record<string, LucideIcon> = {
  Rocket,
  Flame,
  BookCheck,
  RefreshCw,
  ListChecks,
  Target,
  Timer,
  Trophy,
};

type Filter = 'all' | 'earned' | 'locked';

export default function Achievements() {
  const { state } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const badges = achievementsList(state);
  const earned = badges.filter((b) => b.earned);
  const locked = badges.filter((b) => !b.earned);
  const percent = badges.length === 0 ? 0 : Math.round((earned.length / badges.length) * 100);

  const nextBadge = [...locked].sort((a, b) => {
    const ra = (a.target - Math.min(a.current, a.target)) / a.target;
    const rb = (b.target - Math.min(b.current, b.target)) / b.target;
    return ra - rb;
  })[0];

  const visible = badges.filter((b) =>
    filter === 'all' ? true : filter === 'earned' ? b.earned : !b.earned,
  );

  return (
    <>
      <PageHeader
        eyebrow="Rewards & achievements"
        title="Achievements"
        subtitle="Badges mark your study habits: sessions finished, topics completed, streaks kept and revisions done. Earned badges stay with you."
        actions={
          <>
            <Link to="/planner" className="btn btn-secondary btn-sm">
              Open planner
            </Link>
            <Link to="/quiz" className="btn btn-primary btn-sm">
              Take a quiz
            </Link>
          </>
        }
      />

      <section className="card card-pad">
        <div className="goal-body">
          <ProgressRing percent={percent} size={140} stroke={13}>
            <strong className="ring-value">
              {earned.length}/{badges.length}
            </strong>
            <span className="ring-label">unlocked</span>
          </ProgressRing>
          <div className="grow">
            <h2 className="card-title" style={{ marginBottom: 6 }}>
              <Trophy size={18} /> {percent === 100 ? 'All badges unlocked!' : 'Your badge progress'}
            </h2>
            <p className="small muted" style={{ maxWidth: '62ch' }}>
              {earned.length === 0
                ? 'No badges yet. Finish a study block on your timetable to unlock your first one.'
                : `You have unlocked ${earned.length} of ${badges.length} badges. Keep going to fill the shelf.`}
            </p>
            {nextBadge && (
              <div className="priority-item" style={{ marginTop: 12, maxWidth: 520 }}>
                <span className="stat-icon tone-violet">
                  {(() => {
                    const Icon = ICONS[nextBadge.icon] ?? Trophy;
                    return <Icon size={19} />;
                  })()}
                </span>
                <div className="item-main">
                  <strong>Next up: {nextBadge.title}</strong>
                  <span>
                    {Math.min(nextBadge.current, nextBadge.target)} of {nextBadge.target}{' '}
                    {nextBadge.unit} · {nextBadge.description}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="row-between wrap">
        <div className="segmented" role="tablist" aria-label="Filter badges">
          {(
            [
              { key: 'all', label: `All (${badges.length})` },
              { key: 'earned', label: `Earned (${earned.length})` },
              { key: 'locked', label: `Locked (${locked.length})` },
            ] as Array<{ key: Filter; label: string }>
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={filter === item.key}
              className={filter === item.key ? 'active' : ''}
              onClick={() => setFilter(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <section className="card">
          <EmptyState
            compact
            icon={<Trophy size={22} />}
            title={filter === 'earned' ? 'No badges unlocked yet' : 'Everything is unlocked'}
            text={
              filter === 'earned'
                ? 'Finish a study session, a quiz or a topic to earn your first badge.'
                : 'You have earned every badge. Great work!'
            }
          />
        </section>
      ) : (
        <section className="badge-grid" aria-label="Badges">
          {visible.map((badge) => {
            const Icon = ICONS[badge.icon] ?? Trophy;
            const pct = Math.min(100, Math.round((badge.current / badge.target) * 100));
            const toGo = Math.max(0, badge.target - Math.min(badge.current, badge.target));
            return (
              <article
                key={badge.id}
                className={`card badge-card ${badge.earned ? 'earned' : 'locked'}`}
              >
                <div className={`badge-icon tone-${badge.accent}`}>
                  <Icon size={24} />
                </div>
                <div>
                  <h3 className="badge-title">{badge.title}</h3>
                  <p className="badge-desc">{badge.description}</p>
                </div>
                <div className="badge-foot">
                  <div className="badge-progress-label">
                    <span>
                      {badge.earned
                        ? 'Earned'
                        : `${Math.min(badge.current, badge.target)} / ${badge.target} ${badge.unit}`}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <ProgressBar value={pct} label={`${badge.title} progress`} />
                  {badge.earned ? (
                    <span className="badge-earned">
                      <CheckCircle2 size={13} /> Unlocked
                      {badge.earnedAt ? ` on ${formatDateShort(badge.earnedAt.slice(0, 10))}` : ''}
                    </span>
                  ) : (
                    <span className="badge-lockline">
                      <Lock size={12} /> {toGo} {badge.unit} to go
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </>
  );
}
