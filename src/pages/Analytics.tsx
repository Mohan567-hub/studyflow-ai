import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, BookOpen, HelpCircle, Timer, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyState, PageHeader, ProgressBar } from '../components/ui';
import { BarChart, DonutChart } from '../components/charts';
import {
  addDays,
  durationLabel,
  formatDateShort,
  startOfMonth,
  startOfWeek,
  todayStr,
} from '../lib/date';
import {
  currentWeekSeries,
  getSubjectStats,
  minutesInRange,
  monthlyStudySeries,
  overallSyllabusPercent,
  quizStats,
  subjectTimeDistribution,
  totalStudyMinutes,
  weeklyStudySeries,
} from '../lib/progress';

export default function Analytics() {
  const { state } = useApp();
  const [range, setRange] = useState<'weekly' | 'monthly'>('weekly');

  const today = todayStr();
  const weekStart = startOfWeek(today);
  const thisWeek = minutesInRange(state, weekStart, addDays(weekStart, 6));
  const thisMonth = minutesInRange(state, startOfMonth(today), today);
  const allTime = totalStudyMinutes(state);
  const series = range === 'weekly' ? weeklyStudySeries(state, 8) : monthlyStudySeries(state, 6);
  const seriesTotal = series.reduce((sum, d) => sum + d.value, 0);
  const week = currentWeekSeries(state);
  const dist = subjectTimeDistribution(state);
  const distTotal = dist.reduce((sum, d) => sum + d.minutes, 0);
  const quiz = quizStats(state);
  const subjectStats = getSubjectStats(state).filter((s) => s.total > 0);
  const syllabus = overallSyllabusPercent(state);
  const allTopics = state.subjects.flatMap((s) => s.topics);
  const completed = allTopics.filter((t) => t.status === 'Completed').length;
  const inProgress = allTopics.filter((t) => t.status === 'In Progress').length;
  const pending = allTopics.filter((t) => t.status === 'Pending').length;

  const hasStudyData = allTime > 0;

  return (
    <>
      <PageHeader
        eyebrow="Study analytics"
        title="Analytics"
        subtitle="See how much you study, where your time goes, and how quizzes and syllabus progress change over time."
        actions={
          <div className="segmented" role="tablist" aria-label="Chart range">
            <button
              type="button"
              role="tab"
              aria-selected={range === 'weekly'}
              className={range === 'weekly' ? 'active' : ''}
              onClick={() => setRange('weekly')}
            >
              Weekly
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={range === 'monthly'}
              className={range === 'monthly' ? 'active' : ''}
              onClick={() => setRange('monthly')}
            >
              Monthly
            </button>
          </div>
        }
      />

      <section className="stat-grid" aria-label="Study totals">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-violet">
              <Timer size={19} />
            </span>
          </div>
          <div className="stat-value">{durationLabel(thisWeek)}</div>
          <div className="stat-label">This week</div>
          <div className="stat-sub">Since Monday · goal is {durationLabel(state.profile.dailyGoalMinutes)} a day</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-blue">
              <BarChart3 size={19} />
            </span>
          </div>
          <div className="stat-value">{durationLabel(thisMonth)}</div>
          <div className="stat-label">This month</div>
          <div className="stat-sub">Includes sessions and focus timers</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-green">
              <TrendingUp size={19} />
            </span>
          </div>
          <div className="stat-value">{durationLabel(allTime)}</div>
          <div className="stat-label">All-time study time</div>
          <div className="stat-sub">{state.focusSessions.length} focus session{state.focusSessions.length === 1 ? '' : 's'} logged</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-pink">
              <HelpCircle size={19} />
            </span>
            <span className="badge badge-pink">{quiz.attempts} quiz{quiz.attempts === 1 ? '' : 'zes'}</span>
          </div>
          <div className="stat-value">{quiz.average === null ? '—' : `${quiz.average}%`}</div>
          <div className="stat-label">Quiz average</div>
          <div className="stat-sub">
            {quiz.best === null ? 'Take a quiz to see your score.' : `Best score ${quiz.best}%`}
          </div>
        </div>
      </section>

      <div className="analytics-grid">
        {/* Study time trend */}
        <section className="card card-pad">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <BarChart3 size={18} /> Study time per {range === 'weekly' ? 'week' : 'month'}
              </h2>
              <p className="card-sub">
                Last {series.length} {range === 'weekly' ? 'weeks' : 'months'} ·{' '}
                {durationLabel(seriesTotal)} in total
              </p>
            </div>
          </div>
          <BarChart
            data={series.map((d) => ({ label: d.label, value: d.value, current: d.current }))}
            height={160}
            ariaLabel={`Study minutes per ${range === 'weekly' ? 'week' : 'month'}`}
          />
        </section>

        {/* Subject distribution */}
        <section className="card card-pad">
          <div className="card-head">
            <div>
              <h2 className="card-title">Subject-wise time distribution</h2>
              <p className="card-sub">Share of completed study time for each subject.</p>
            </div>
          </div>
          {dist.length === 0 ? (
            <EmptyState
              compact
              icon={<BookOpen size={20} />}
              title="No study time logged yet"
              text="Finish a session or a focus timer with a subject. Your time split will show here."
              action={
                <Link to="/planner" className="btn btn-soft btn-sm">
                  Open planner
                </Link>
              }
            />
          ) : (
            <div className="donut-wrap">
              <DonutChart
                segments={dist.map((d) => ({
                  value: d.minutes,
                  color: d.subject.color,
                  label: d.subject.name,
                }))}
                center={
                  <>
                    <span className="donut-center-strong">{durationLabel(distTotal)}</span>
                    <span className="donut-center-small">total time</span>
                  </>
                }
              />
              <div className="legend">
                {dist.map((d) => (
                  <div className="legend-item" key={d.subject.id}>
                    <span className="legend-dot" style={{ background: d.subject.color }} />
                    <span className="legend-name">{d.subject.name}</span>
                    <span className="legend-value">{durationLabel(d.minutes)}</span>
                    <span className="legend-pct">{Math.round(d.percent)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* This week day by day */}
        <section className="card card-pad">
          <div className="card-head">
            <div>
              <h2 className="card-title">This week, day by day</h2>
              <p className="card-sub">
                {thisWeek > 0
                  ? `${durationLabel(thisWeek)} studied since Monday.`
                  : 'No study logged this week yet.'}
              </p>
            </div>
          </div>
          <BarChart
            data={week.map((d) => ({ label: d.label, value: d.value, current: d.current }))}
            height={140}
            ariaLabel="Study minutes for each day of this week"
          />
        </section>

        {/* Completed vs pending */}
        <section className="card card-pad">
          <div className="card-head">
            <div>
              <h2 className="card-title">Completed vs pending topics</h2>
              <p className="card-sub">Your syllabus progress across all subjects.</p>
            </div>
          </div>
          {allTopics.length === 0 ? (
            <EmptyState
              compact
              icon={<BookOpen size={20} />}
              title="No topics yet"
              text="Add subjects and topics to track syllabus progress here."
              action={
                <Link to="/subjects" className="btn btn-soft btn-sm">
                  Open Subjects
                </Link>
              }
            />
          ) : (
            <div className="donut-wrap">
              <DonutChart
                size={158}
                thickness={20}
                segments={[
                  { value: completed, color: '#10b981', label: 'Completed' },
                  { value: inProgress, color: '#f59e0b', label: 'In Progress' },
                  { value: pending, color: 'var(--border-strong)', label: 'Pending' },
                ]}
                center={
                  <>
                    <span className="donut-center-strong">{syllabus}%</span>
                    <span className="donut-center-small">complete</span>
                  </>
                }
              />
              <div className="legend">
                <div className="legend-item">
                  <span className="legend-dot" style={{ background: '#10b981' }} />
                  <span className="legend-name">Completed</span>
                  <span className="legend-value">{completed}</span>
                </div>
                <div className="legend-item">
                  <span className="legend-dot" style={{ background: '#f59e0b' }} />
                  <span className="legend-name">In Progress</span>
                  <span className="legend-value">{inProgress}</span>
                </div>
                <div className="legend-item">
                  <span className="legend-dot" style={{ background: 'var(--border-strong)' }} />
                  <span className="legend-name">Pending</span>
                  <span className="legend-value">{pending}</span>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Subject progress list */}
        <section className="card card-pad" style={{ gridColumn: '1 / -1' }}>
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <BookOpen size={18} /> Progress over time by subject
              </h2>
              <p className="card-sub">Topic count and quiz average for each subject.</p>
            </div>
            <Link to="/subjects" className="card-link">
              Open Subjects
            </Link>
          </div>
          {subjectStats.length === 0 ? (
            <p className="small muted">No subjects with topics yet.</p>
          ) : (
            <div className="grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
              {subjectStats.map((stat) => (
                <div className="sp-row" key={stat.subject.id}>
                  <div className="sp-top">
                    <span className="row" style={{ gap: 7, minWidth: 0 }}>
                      <i className="dot" style={{ background: stat.subject.color }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {stat.subject.name}
                      </span>
                    </span>
                    <span>{stat.percent}%</span>
                  </div>
                  <ProgressBar
                    value={stat.percent}
                    color={stat.subject.color}
                    label={`${stat.subject.name} syllabus progress`}
                  />
                  <div className="sp-meta">
                    {stat.completed} of {stat.total} topics done · {stat.weak} weak
                    {stat.quizAverage === null
                      ? ' · no quizzes yet'
                      : ` · quiz average ${stat.quizAverage}%`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Quiz performance */}
        <section className="card card-pad" style={{ gridColumn: '1 / -1' }}>
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <HelpCircle size={18} /> Quiz performance
              </h2>
              <p className="card-sub">
                {quiz.attempts === 0
                  ? 'No quizzes taken yet.'
                  : `${quiz.attempts} attempt${quiz.attempts === 1 ? '' : 's'} · average ${quiz.average ?? 0}% · best ${quiz.best ?? 0}%`}
              </p>
            </div>
            <Link to="/quiz" className="card-link">
              Take a quiz
            </Link>
          </div>
          {quiz.bySubject.length === 0 ? (
            <EmptyState
              compact
              icon={<HelpCircle size={20} />}
              title="No quiz results yet"
              text="Take a daily quiz. Your scores, average and weak topics update right away."
              action={
                <Link to="/quiz" className="btn btn-soft btn-sm">
                  Open Daily Quiz
                </Link>
              }
            />
          ) : (
            <div className="subject-progress">
              {quiz.bySubject.map((row) => (
                <div className="sp-row" key={row.subject.id}>
                  <div className="sp-top">
                    <span className="row" style={{ gap: 7 }}>
                      <i className="dot" style={{ background: row.subject.color }} />
                      {row.subject.name}
                    </span>
                    <span>
                      {row.average}% avg · best {row.best}% · {row.attempts} attempt
                      {row.attempts === 1 ? '' : 's'}
                    </span>
                  </div>
                  <ProgressBar
                    value={row.average}
                    color={row.subject.color}
                    label={`${row.subject.name} quiz average`}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {!hasStudyData && state.subjects.length > 0 && (
        <div className="notice notice-info">
          <Timer size={16} />
          <span>
            Your charts will fill up as you finish sessions and focus timers. Try the Focus Timer
            for one 25-minute block.
          </span>
          <Link to="/focus" className="btn btn-soft btn-sm">
            Start a focus block
          </Link>
        </div>
      )}
    </>
  );
}
