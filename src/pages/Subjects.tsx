import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Flag, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Difficulty, Subject, Topic, TopicStatus } from '../types';
import { ConfirmModal, EmptyState, Modal, PageHeader, ProgressBar } from '../components/ui';
import { SUBJECT_COLORS } from '../data/demo';
import { getSubjectStats, overallSyllabusPercent } from '../lib/progress';

const DIFF_TONE: Record<Difficulty, string> = {
  Easy: 'badge-green',
  Medium: 'badge-amber',
  Hard: 'badge-red',
};

const STATUS_OPTIONS: TopicStatus[] = ['Pending', 'In Progress', 'Completed'];

export default function Subjects() {
  const {
    state,
    addSubject,
    updateSubject,
    deleteSubject,
    addTopic,
    updateTopic,
    deleteTopic,
    toggleWeak,
    resetDemo,
  } = useApp();

  const [subjectModal, setSubjectModal] = useState<{ open: boolean; id: string | null }>({
    open: false,
    id: null,
  });
  const [subjectName, setSubjectName] = useState('');
  const [subjectColor, setSubjectColor] = useState(SUBJECT_COLORS[0]);
  const [subjectError, setSubjectError] = useState('');

  const [topicModal, setTopicModal] = useState<{
    open: boolean;
    subjectId: string;
    topicId: string | null;
  }>({ open: false, subjectId: '', topicId: null });
  const [topicTitle, setTopicTitle] = useState('');
  const [topicDifficulty, setTopicDifficulty] = useState<Difficulty>('Medium');
  const [topicStatus, setTopicStatus] = useState<TopicStatus>('Pending');
  const [topicWeak, setTopicWeak] = useState(false);
  const [topicError, setTopicError] = useState('');

  const [pendingSubjectDelete, setPendingSubjectDelete] = useState<Subject | null>(null);
  const [pendingTopicDelete, setPendingTopicDelete] = useState<{
    subjectId: string;
    topic: Topic;
  } | null>(null);

  const stats = getSubjectStats(state);
  const syllabus = overallSyllabusPercent(state);
  const allTopics = state.subjects.flatMap((s) => s.topics);
  const completedTopics = allTopics.filter((t) => t.status === 'Completed').length;
  const weakTopics = state.subjects.flatMap((subject) =>
    subject.topics.filter((t) => t.weak).map((topic) => ({ subject, topic })),
  );

  const openAddSubject = () => {
    setSubjectName('');
    setSubjectColor(SUBJECT_COLORS[state.subjects.length % SUBJECT_COLORS.length]);
    setSubjectError('');
    setSubjectModal({ open: true, id: null });
  };

  const openEditSubject = (subject: Subject) => {
    setSubjectName(subject.name);
    setSubjectColor(subject.color);
    setSubjectError('');
    setSubjectModal({ open: true, id: subject.id });
  };

  const submitSubject = (event: FormEvent) => {
    event.preventDefault();
    const result = subjectModal.id
      ? updateSubject(subjectModal.id, { name: subjectName, color: subjectColor })
      : addSubject(subjectName, subjectColor);
    if (!result.ok) {
      setSubjectError(result.error ?? 'Could not save this subject.');
      return;
    }
    setSubjectModal({ open: false, id: null });
  };

  const openAddTopic = (subjectId: string) => {
    setTopicTitle('');
    setTopicDifficulty('Medium');
    setTopicStatus('Pending');
    setTopicWeak(false);
    setTopicError('');
    setTopicModal({ open: true, subjectId, topicId: null });
  };

  const openEditTopic = (subjectId: string, topic: Topic) => {
    setTopicTitle(topic.title);
    setTopicDifficulty(topic.difficulty);
    setTopicStatus(topic.status);
    setTopicWeak(topic.weak);
    setTopicError('');
    setTopicModal({ open: true, subjectId, topicId: topic.id });
  };

  const submitTopic = (event: FormEvent) => {
    event.preventDefault();
    const result = topicModal.topicId
      ? updateTopic(topicModal.subjectId, topicModal.topicId, {
          title: topicTitle,
          difficulty: topicDifficulty,
          status: topicStatus,
          weak: topicWeak,
        })
      : addTopic(topicModal.subjectId, topicTitle, topicDifficulty);
    if (!result.ok) {
      setTopicError(result.error ?? 'Could not save this topic.');
      return;
    }
    setTopicModal({ open: false, subjectId: '', topicId: null });
  };

  const topicSubject = state.subjects.find((s) => s.id === topicModal.subjectId);

  return (
    <>
      <PageHeader
        eyebrow="Subject & syllabus manager"
        title="Subjects & Syllabus"
        subtitle="Add your subjects and topics, set difficulty, and mark progress. Completed topics create revision sessions for 1, 3 and 7 days later."
        actions={
          <>
            <button type="button" className="btn btn-primary" onClick={openAddSubject}>
              <Plus size={16} /> Add subject
            </button>
          </>
        }
      />

      <section className="stat-grid" aria-label="Syllabus summary">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-violet">
              <BookOpen size={19} />
            </span>
          </div>
          <div className="stat-value">{syllabus}%</div>
          <div className="stat-label">Syllabus complete</div>
          <div className="stat-sub">
            {completedTopics} of {allTopics.length} topics done
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-blue">
              <BookOpen size={19} />
            </span>
          </div>
          <div className="stat-value">{state.subjects.length}</div>
          <div className="stat-label">Subjects</div>
          <div className="stat-sub">{allTopics.length} topics in total</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-green">
              <BookOpen size={19} />
            </span>
          </div>
          <div className="stat-value">{completedTopics}</div>
          <div className="stat-label">Topics completed</div>
          <div className="stat-sub">
            {allTopics.filter((t) => t.status === 'In Progress').length} in progress ·{' '}
            {allTopics.filter((t) => t.status === 'Pending').length} pending
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-red">
              <Target size={19} />
            </span>
          </div>
          <div className="stat-value">{weakTopics.length}</div>
          <div className="stat-label">Weak topics</div>
          <div className="stat-sub">Flagged for extra study and revision</div>
        </div>
      </section>

      {state.subjects.length === 0 ? (
        <section className="card">
          <EmptyState
            icon={<BookOpen size={24} />}
            title="No subjects yet"
            text="Add a subject such as Mathematics, then add its topics. You can also load the sample student to see how everything works."
            action={
              <>
                <button type="button" className="btn btn-primary" onClick={openAddSubject}>
                  <Plus size={16} /> Add subject
                </button>
                <button type="button" className="btn btn-secondary" onClick={resetDemo}>
                  Load sample data
                </button>
              </>
            }
          />
        </section>
      ) : (
        <>
          {/* Weak topics */}
          <section className="card card-pad" id="weak">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <Target size={18} /> Weak topic tracker
                </h2>
                <p className="card-sub">
                  Weak topics get extra study time in the planner and more revision. A quiz score
                  under 60% also marks a topic as weak.
                </p>
              </div>
              <Link to="/quiz" className="card-link">
                Open quiz
              </Link>
            </div>
            {weakTopics.length === 0 ? (
              <EmptyState
                compact
                icon={<Target size={20} />}
                title="No weak topics flagged"
                text="Use the flag button on a topic, or score under 60% on its quiz."
              />
            ) : (
              <div className="weak-grid">
                {weakTopics.map(({ subject, topic }) => (
                  <div className="weak-card" key={topic.id}>
                    <i className="dot" style={{ background: subject.color }} />
                    <div className="item-main">
                      <strong>{topic.title}</strong>
                      <span>
                        {subject.name} · {topic.difficulty} · {topic.status}
                      </span>
                    </div>
                    <Link
                      to={`/quiz?topic=${encodeURIComponent(topic.id)}`}
                      className="btn btn-soft btn-sm"
                    >
                      Practice
                    </Link>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => toggleWeak(subject.id, topic.id)}
                      title="Remove weak flag"
                      aria-label={`Remove weak flag from ${topic.title}`}
                    >
                      <Flag size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Subject cards */}
          <section className="subject-grid" aria-label="Subjects">
            {stats.map((stat) => {
              const subject = stat.subject;
              return (
                <article className="card subject-card" key={subject.id}>
                  <div className="subject-top">
                    <span className="subject-badge" style={{ background: subject.color }}>
                      {subject.name.trim().charAt(0).toUpperCase() || 'S'}
                    </span>
                    <div className="subject-info">
                      <h2 className="subject-name">{subject.name}</h2>
                      <div className="subject-meta">
                        <span className="badge badge-gray">
                          {stat.total} topic{stat.total === 1 ? '' : 's'}
                        </span>
                        <span className="badge badge-green">{stat.completed} done</span>
                        {stat.weak > 0 && (
                          <span className="badge badge-amber">{stat.weak} weak</span>
                        )}
                      </div>
                    </div>
                    <div className="subject-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => openEditSubject(subject)}
                        aria-label={`Edit ${subject.name}`}
                        title="Edit subject"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => setPendingSubjectDelete(subject)}
                        aria-label={`Delete ${subject.name}`}
                        title="Delete subject"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="subject-progress-block">
                    <div className="subject-progress-top">
                      <span>Syllabus completion</span>
                      <strong>{stat.percent}%</strong>
                    </div>
                    <ProgressBar
                      value={stat.percent}
                      color={subject.color}
                      label={`${subject.name} syllabus completion`}
                    />
                  </div>

                  <div className="topic-list">
                    {subject.topics.length === 0 && (
                      <div className="topic-empty">
                        No topics yet. Add your first topic to start tracking this syllabus.
                      </div>
                    )}
                    {subject.topics.map((topic) => (
                      <div
                        key={topic.id}
                        className={`topic-row ${topic.weak ? 'weak' : ''} ${
                          topic.status === 'Completed' ? 'is-complete' : ''
                        }`}
                      >
                        <div className="topic-line">
                          <span className={`badge ${DIFF_TONE[topic.difficulty]}`}>
                            {topic.difficulty}
                          </span>
                          <span className="topic-title">{topic.title}</span>
                          <div className="topic-controls">
                            <select
                              className="select mini-select"
                              value={topic.status}
                              aria-label={`Status of ${topic.title}`}
                              onChange={(e) =>
                                updateTopic(subject.id, topic.id, {
                                  status: e.target.value as TopicStatus,
                                })
                              }
                            >
                              {STATUS_OPTIONS.map((status) => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className={`icon-btn ${topic.weak ? 'weak-on' : ''}`}
                              onClick={() => toggleWeak(subject.id, topic.id)}
                              title={topic.weak ? 'Remove weak flag' : 'Mark as weak'}
                              aria-label={
                                topic.weak
                                  ? `Remove weak flag from ${topic.title}`
                                  : `Mark ${topic.title} as weak`
                              }
                              aria-pressed={topic.weak}
                            >
                              <Flag size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => openEditTopic(subject.id, topic)}
                              title="Edit topic"
                              aria-label={`Edit ${topic.title}`}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              onClick={() => setPendingTopicDelete({ subjectId: subject.id, topic })}
                              title="Delete topic"
                              aria-label={`Delete ${topic.title}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                        {(topic.weak || topic.questions.length > 0 || topic.status === 'Completed') && (
                          <div className="session-meta" style={{ marginTop: 0 }}>
                            {topic.weak && <span className="badge badge-amber">Weak · extra time</span>}
                            {topic.status === 'Completed' && (
                              <span className="badge badge-green">Revisions on 1, 3, 7 days</span>
                            )}
                            {topic.questions.length > 0 && (
                              <span>
                                {topic.questions.length} quiz question
                                {topic.questions.length === 1 ? '' : 's'}
                              </span>
                            )}
                            <Link
                              to={`/quiz?topic=${encodeURIComponent(topic.id)}`}
                              className="card-link"
                              style={{ fontSize: '0.72rem' }}
                            >
                              Practice quiz
                            </Link>
                          </div>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => openAddTopic(subject.id)}
                    >
                      <Plus size={15} /> Add topic
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        </>
      )}

      {/* Subject modal */}
      <Modal
        open={subjectModal.open}
        title={subjectModal.id ? 'Edit subject' : 'Add subject'}
        subtitle="Subjects group your topics, exams and study sessions."
        onClose={() => setSubjectModal({ open: false, id: null })}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSubjectModal({ open: false, id: null })}
            >
              Cancel
            </button>
            <button type="submit" form="subject-form" className="btn btn-primary">
              {subjectModal.id ? 'Save changes' : 'Add subject'}
            </button>
          </>
        }
      >
        <form id="subject-form" className="stack-sm" onSubmit={submitSubject} noValidate>
          {subjectError && (
            <div className="form-error" role="alert">
              {subjectError}
            </div>
          )}
          <div className="field">
            <label className="field-label" htmlFor="sub-name">
              Subject name
            </label>
            <input
              id="sub-name"
              className="input"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="e.g. Mathematics"
              maxLength={40}
              autoFocus
            />
          </div>
          <div className="field">
            <span className="field-label">Colour</span>
            <div className="color-swatches" role="group" aria-label="Subject colour">
              {SUBJECT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`swatch ${subjectColor === color ? 'active' : ''}`}
                  style={{ background: color }}
                  onClick={() => setSubjectColor(color)}
                  aria-label={`Colour ${color}`}
                  aria-pressed={subjectColor === color}
                />
              ))}
            </div>
          </div>
        </form>
      </Modal>

      {/* Topic modal */}
      <Modal
        open={topicModal.open}
        title={topicModal.topicId ? 'Edit topic' : 'Add topic'}
        subtitle={topicSubject ? `${topicSubject.name} · new topics start as Pending.` : undefined}
        onClose={() => setTopicModal({ open: false, subjectId: '', topicId: null })}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setTopicModal({ open: false, subjectId: '', topicId: null })}
            >
              Cancel
            </button>
            <button type="submit" form="topic-form" className="btn btn-primary">
              {topicModal.topicId ? 'Save changes' : 'Add topic'}
            </button>
          </>
        }
      >
        <form id="topic-form" className="stack-sm" onSubmit={submitTopic} noValidate>
          {topicError && (
            <div className="form-error" role="alert">
              {topicError}
            </div>
          )}
          <div className="field">
            <label className="field-label" htmlFor="top-title">
              Topic name
            </label>
            <input
              id="top-title"
              className="input"
              value={topicTitle}
              onChange={(e) => setTopicTitle(e.target.value)}
              placeholder="e.g. Trigonometry"
              maxLength={60}
              autoFocus
            />
          </div>
          <div className="field">
            <span className="field-label">Difficulty</span>
            <div className="segmented" role="group" aria-label="Difficulty">
              {(['Easy', 'Medium', 'Hard'] as Difficulty[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  className={topicDifficulty === level ? 'active' : ''}
                  aria-pressed={topicDifficulty === level}
                  onClick={() => setTopicDifficulty(level)}
                >
                  {level}
                </button>
              ))}
            </div>
            <span className="field-hint">
              Hard topics are planned first at high energy and skipped at low energy.
            </span>
          </div>
          {topicModal.topicId && (
            <>
              <div className="field">
                <label className="field-label" htmlFor="top-status">
                  Status
                </label>
                <select
                  id="top-status"
                  className="select"
                  value={topicStatus}
                  onChange={(e) => setTopicStatus(e.target.value as TopicStatus)}
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
                <span className="field-hint">
                  Completed topics get revision sessions on day 1, 3 and 7.
                </span>
              </div>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={topicWeak}
                  onChange={(e) => setTopicWeak(e.target.checked)}
                />
                Mark as a weak topic
              </label>
            </>
          )}
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(pendingSubjectDelete)}
        title="Delete this subject?"
        message={
          pendingSubjectDelete
            ? `"${pendingSubjectDelete.name}" and its ${pendingSubjectDelete.topics.length} topic(s), exams, sessions, revisions and quiz attempts will be deleted. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete subject"
        onConfirm={() => {
          if (pendingSubjectDelete) deleteSubject(pendingSubjectDelete.id);
        }}
        onClose={() => setPendingSubjectDelete(null)}
      />

      <ConfirmModal
        open={Boolean(pendingTopicDelete)}
        title="Delete this topic?"
        message={
          pendingTopicDelete
            ? `"${pendingTopicDelete.topic.title}" and its sessions, revisions and quiz attempts will be deleted. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete topic"
        onConfirm={() => {
          if (pendingTopicDelete) {
            deleteTopic(pendingTopicDelete.subjectId, pendingTopicDelete.topic.id);
          }
        }}
        onClose={() => setPendingTopicDelete(null)}
      />
    </>
  );
}
