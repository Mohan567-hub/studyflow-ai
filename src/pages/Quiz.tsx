import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { QuizAttempt } from '../types';
import { EmptyState, Modal, PageHeader } from '../components/ui';
import { ProgressRing } from '../components/charts';
import { formatDateShort, todayStr } from '../lib/date';
import { quizStats } from '../lib/progress';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function Quiz() {
  const { state, submitQuiz, addQuestion, deleteQuestion } = useApp();
  const [params] = useSearchParams();
  const topicParam = params.get('topic');

  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [mode, setMode] = useState<'idle' | 'taking' | 'result'>('idle');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [submitError, setSubmitError] = useState('');

  const [bankOpen, setBankOpen] = useState(false);
  const [qText, setQText] = useState('');
  const [qOptions, setQOptions] = useState(['', '', '', '']);
  const [qCorrect, setQCorrect] = useState(0);
  const [qExplanation, setQExplanation] = useState('');
  const [qError, setQError] = useState('');

  // Open the topic from a ?topic= link.
  useEffect(() => {
    if (!topicParam) return;
    for (const subject of state.subjects) {
      const topic = subject.topics.find((t) => t.id === topicParam);
      if (topic) {
        setSubjectId(subject.id);
        setTopicId(topic.id);
        setMode('idle');
        break;
      }
    }
  }, [topicParam, state.subjects]);

  const activeSubject = state.subjects.find((s) => s.id === subjectId) ?? state.subjects[0];
  const activeTopic =
    activeSubject?.topics.find((t) => t.id === topicId) ??
    activeSubject?.topics.find((t) => t.questions.length > 0) ??
    activeSubject?.topics[0];
  const questions = activeTopic?.questions ?? [];
  const stats = quizStats(state);

  const weakTopics = state.subjects.flatMap((subject) =>
    subject.topics.filter((t) => t.weak).map((topic) => ({ subject, topic })),
  );
  const attempts = [...state.quizAttempts]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);

  const selectSubject = (id: string) => {
    setSubjectId(id);
    const subject = state.subjects.find((s) => s.id === id);
    const topic = subject?.topics.find((t) => t.questions.length > 0) ?? subject?.topics[0];
    setTopicId(topic?.id ?? '');
    setMode('idle');
    setAttempt(null);
  };

  const selectTopic = (id: string) => {
    setTopicId(id);
    setMode('idle');
    setAttempt(null);
  };

  const startQuiz = () => {
    if (!activeSubject || !activeTopic || questions.length === 0) return;
    setAnswers({});
    setIndex(0);
    setAttempt(null);
    setSubmitError('');
    setMode('taking');
  };

  const submit = () => {
    if (!activeSubject || !activeTopic) return;
    if (Object.keys(answers).length < questions.length) {
      setSubmitError('Answer every question before you submit. Use the numbers to jump to a question.');
      return;
    }
    const result = submitQuiz(activeSubject.id, activeTopic.id, answers);
    if (!result) {
      setSubmitError('Could not save this quiz. Try again.');
      return;
    }
    setAttempt(result);
    setSubmitError('');
    setMode('result');
  };

  const practiceTopic = (subId: string, topId: string) => {
    setSubjectId(subId);
    setTopicId(topId);
    setMode('idle');
    setAttempt(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openBank = () => {
    setQText('');
    setQOptions(['', '', '', '']);
    setQCorrect(0);
    setQExplanation('');
    setQError('');
    setBankOpen(true);
  };

  const submitQuestion = (event: FormEvent) => {
    event.preventDefault();
    if (!activeSubject || !activeTopic) return;
    const result = addQuestion(activeSubject.id, activeTopic.id, {
      text: qText,
      options: qOptions,
      correct: qCorrect,
      explanation: qExplanation,
    });
    if (!result.ok) {
      setQError(result.error ?? 'Could not add this question.');
      return;
    }
    setQText('');
    setQOptions(['', '', '', '']);
    setQCorrect(0);
    setQExplanation('');
    setQError('');
  };

  const percent = attempt && attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0;
  const currentQuestion = questions[index];
  const answeredCount = Object.keys(answers).length;

  return (
    <>
      <PageHeader
        eyebrow="Daily quiz"
        title="Daily Quiz"
        subtitle="Five quick questions per topic. See your score, read the explanation for each answer, and let weak results mark topics for extra study."
        actions={
          activeSubject && activeTopic ? (
            <button type="button" className="btn btn-secondary" onClick={openBank}>
              <Plus size={16} /> Question bank
            </button>
          ) : undefined
        }
      />

      <div className="split">
        <div className="stack">
          {state.subjects.length === 0 ? (
            <section className="card">
              <EmptyState
                icon={<HelpCircle size={24} />}
                title="No topics to quiz yet"
                text="Add a subject and a topic in Subjects, then add your own questions here to start a quiz."
                action={
                  <Link to="/subjects" className="btn btn-primary">
                    Go to Subjects
                  </Link>
                }
              />
            </section>
          ) : mode === 'taking' && activeSubject && activeTopic && currentQuestion ? (
            <section className="card quiz-card">
              <div className="quiz-top">
                <span className="row" style={{ gap: 7, minWidth: 0 }}>
                  <i className="dot" style={{ background: activeSubject.color }} />
                  <span className="small strong">
                    {activeSubject.name} · {activeTopic.title}
                  </span>
                </span>
                <span className="quiz-count">
                  Question {index + 1} of {questions.length}
                </span>
              </div>
              <div className="quiz-dots" role="tablist" aria-label="Questions">
                {questions.map((q, i) => (
                  <button
                    key={q.id}
                    type="button"
                    className={`quiz-dot ${answers[q.id] !== undefined ? 'answered' : ''} ${
                      i === index ? 'current' : ''
                    }`}
                    onClick={() => {
                      setIndex(i);
                      setSubmitError('');
                    }}
                    aria-label={`Question ${i + 1}${answers[q.id] !== undefined ? ', answered' : ''}`}
                    aria-current={i === index}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <h2 className="quiz-question">{currentQuestion.text}</h2>
              <div className="quiz-options" role="radiogroup" aria-label="Answer options">
                {currentQuestion.options.map((option, i) => {
                  const selected = answers[currentQuestion.id] === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`option ${selected ? 'selected' : ''}`}
                      onClick={() => {
                        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: i }));
                        setSubmitError('');
                      }}
                    >
                      <span className="option-letter">{LETTERS[i]}</span>
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>
              {submitError && (
                <div className="form-error" style={{ marginTop: 14 }} role="alert">
                  {submitError}
                </div>
              )}
              <div className="quiz-nav">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIndex((i) => Math.max(0, i - 1))}
                  disabled={index === 0}
                >
                  <ChevronLeft size={16} /> Previous
                </button>
                <span className="tiny muted">
                  {answeredCount} of {questions.length} answered
                </span>
                {index < questions.length - 1 ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
                  >
                    Next <ChevronRight size={16} />
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={submit}>
                    <CheckCircle2 size={16} /> Submit quiz
                  </button>
                )}
              </div>
            </section>
          ) : mode === 'result' && attempt && activeSubject && activeTopic ? (
            <section className="card quiz-card">
              <div className="score-hero">
                <ProgressRing percent={percent} size={124} stroke={11}>
                  <strong className="ring-value">{percent}%</strong>
                  <span className="ring-label">
                    {attempt.score} / {attempt.total}
                  </span>
                </ProgressRing>
                <div className="score-copy">
                  <h3>
                    {percent >= 80
                      ? 'Strong result!'
                      : percent >= 60
                        ? 'Good effort. Keep going.'
                        : 'Needs more practice.'}
                  </h3>
                  <p>
                    {percent >= 80
                      ? `${activeTopic.title} is not marked weak. Try a harder topic or keep this one fresh with a revision.`
                      : percent >= 60
                        ? `You got ${attempt.score} of ${attempt.total} right on ${activeTopic.title}. Review the answers below, then try again.`
                        : `${activeTopic.title} is now marked as a weak topic. The planner will give it extra study time.`}
                  </p>
                </div>
              </div>
              <div className="review-list">
                {questions.map((q, i) => {
                  const given = attempt.answers.find((a) => a.questionId === q.id);
                  const selected = given ? given.selected : -1;
                  const correct = selected === q.correct;
                  return (
                    <div key={q.id} className={`review-item ${correct ? 'correct' : 'wrong'}`}>
                      <div className="review-q">
                        {correct ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
                        <span>
                          {i + 1}. {q.text}
                        </span>
                      </div>
                      <div className="review-answers">
                        <span>
                          Your answer:{' '}
                          <strong>
                            {selected >= 0
                              ? `${LETTERS[selected]}. ${q.options[selected]}`
                              : 'Not answered'}
                          </strong>
                        </span>
                        {!correct && (
                          <span>
                            Correct answer:{' '}
                            <strong>
                              {LETTERS[q.correct]}. {q.options[q.correct]}
                            </strong>
                          </span>
                        )}
                      </div>
                      <div className="explanation">
                        <strong>Why:</strong> {q.explanation}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="quiz-nav">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setMode('idle');
                    setAttempt(null);
                  }}
                >
                  Back to quiz home
                </button>
                <button type="button" className="btn btn-primary" onClick={startQuiz}>
                  <RotateCcw size={16} /> Try again
                </button>
              </div>
            </section>
          ) : (
            <section className="card quiz-card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">
                    <HelpCircle size={18} /> Choose a topic
                  </h2>
                  <p className="card-sub">
                    Demo topics have 5 questions each. Add your own questions to any topic.
                  </p>
                </div>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label className="field-label" htmlFor="quiz-subject">
                    Subject
                  </label>
                  <select
                    id="quiz-subject"
                    className="select"
                    value={activeSubject?.id ?? ''}
                    onChange={(e) => selectSubject(e.target.value)}
                  >
                    {state.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="quiz-topic">
                    Topic
                  </label>
                  <select
                    id="quiz-topic"
                    className="select"
                    value={activeTopic?.id ?? ''}
                    onChange={(e) => selectTopic(e.target.value)}
                    disabled={!activeSubject || activeSubject.topics.length === 0}
                  >
                    {(activeSubject?.topics ?? []).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} · {t.questions.length} question
                        {t.questions.length === 1 ? '' : 's'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {activeTopic ? (
                <>
                  <div className="row wrap" style={{ marginTop: 14 }}>
                    <span className="badge badge-gray">{activeTopic.difficulty}</span>
                    <span className="badge badge-violet">{activeTopic.status}</span>
                    <span
                      className={`badge ${
                        activeTopic.questions.length >= 5 ? 'badge-green' : 'badge-amber'
                      }`}
                    >
                      {activeTopic.questions.length} question
                      {activeTopic.questions.length === 1 ? '' : 's'}
                    </span>
                    {activeTopic.weak && <span className="badge badge-amber">Weak topic</span>}
                  </div>
                  {activeTopic.questions.length === 0 && (
                    <div className="notice notice-info" style={{ marginTop: 14 }}>
                      This topic has no questions yet. Add custom questions to start a quiz.
                      <button type="button" className="btn btn-soft btn-sm" onClick={openBank}>
                        <Plus size={15} /> Add questions
                      </button>
                    </div>
                  )}
                  {activeTopic.questions.length > 0 && activeTopic.questions.length < 5 && (
                    <div className="notice notice-info" style={{ marginTop: 14 }}>
                      This topic has {activeTopic.questions.length} question
                      {activeTopic.questions.length === 1 ? '' : 's'}. The daily quiz uses 5
                      questions per topic. Add more to make it fuller.
                    </div>
                  )}
                  <div className="row wrap" style={{ marginTop: 18 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={startQuiz}
                      disabled={activeTopic.questions.length === 0}
                    >
                      <HelpCircle size={16} /> Start quiz
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={openBank}>
                      <Plus size={16} /> Add or edit questions
                    </button>
                  </div>
                </>
              ) : (
                <EmptyState
                  compact
                  icon={<HelpCircle size={22} />}
                  title="This subject has no topics"
                  text="Add a topic in Subjects first. Then you can add quiz questions for it."
                  action={
                    <Link to="/subjects" className="btn btn-primary btn-sm">
                      Open Subjects
                    </Link>
                  }
                />
              )}
            </section>
          )}
        </div>

        <aside className="split-side">
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <Target size={18} /> Weak topics
                </h2>
                <p className="card-sub">A score under 60% marks a topic as weak.</p>
              </div>
            </div>
            {weakTopics.length === 0 ? (
              <p className="small muted">
                No weak topics right now. Flag one in Subjects, or score under 60% on a quiz.
              </p>
            ) : (
              <div className="weak-list">
                {weakTopics.slice(0, 5).map(({ subject, topic }) => (
                  <div className="weak-item" key={topic.id}>
                    <i className="dot" style={{ background: subject.color }} />
                    <div className="item-main">
                      <strong>{topic.title}</strong>
                      <span>
                        {subject.name} · {topic.questions.length} question
                        {topic.questions.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => practiceTopic(subject.id, topic.id)}
                    >
                      Practice
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">Recent attempts</h2>
                <p className="card-sub">
                  {stats.average === null
                    ? 'No quizzes taken yet.'
                    : `Average score ${stats.average}% · best ${stats.best ?? 0}%`}
                </p>
              </div>
            </div>
            {attempts.length === 0 ? (
              <p className="small muted">
                Start a quiz to see your scores here. Your average and weak topics update after
                each quiz.
              </p>
            ) : (
              <div className="attempt-list">
                {attempts.map((a) => {
                  const pct = a.total > 0 ? Math.round((a.score / a.total) * 100) : 0;
                  const subject = state.subjects.find((s) => s.id === a.subjectId);
                  const topic = subject?.topics.find((t) => t.id === a.topicId);
                  return (
                    <div className="attempt-row" key={a.id}>
                      <span
                        className={`attempt-score ${pct >= 80 ? 'good' : pct < 60 ? 'low' : ''}`}
                      >
                        {pct}%
                      </span>
                      <div className="item-main">
                        <strong>{topic?.title ?? 'Quiz'}</strong>
                        <span>
                          {subject?.name ?? 'Subject'} · {a.score}/{a.total} ·{' '}
                          {a.date === todayStr() ? 'Today' : formatDateShort(a.date)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Question bank modal */}
      <Modal
        open={bankOpen}
        title="Question bank"
        subtitle={
          activeSubject && activeTopic
            ? `${activeSubject.name}: ${activeTopic.title} · ${questions.length} question${
                questions.length === 1 ? '' : 's'
              }`
            : undefined
        }
        size="lg"
        onClose={() => setBankOpen(false)}
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setBankOpen(false)}>
            Close
          </button>
        }
      >
        {activeTopic && (
          <div className="stack">
            <div className="stack-sm">
              <h3 className="card-title">Existing questions</h3>
              {questions.length === 0 ? (
                <p className="small muted">
                  No questions yet for this topic. Use the form below to add the first one.
                </p>
              ) : (
                <div className="question-manage-list">
                  {questions.map((q, i) => (
                    <div className="manage-q" key={q.id}>
                      <span>
                        <strong>
                          {i + 1}. {q.text}
                        </strong>
                        <span className="muted" style={{ display: 'block', marginTop: 2 }}>
                          Answer: {LETTERS[q.correct]}. {q.options[q.correct]}
                        </span>
                      </span>
                      {q.custom ? (
                        <>
                          <span className="badge badge-violet">Custom</span>
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() => {
                              if (activeSubject) deleteQuestion(activeSubject.id, activeTopic.id, q.id);
                            }}
                            aria-label={`Delete question ${i + 1}`}
                            title="Delete custom question"
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      ) : (
                        <span className="badge badge-gray">Demo</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="stack-sm">
              <h3 className="card-title">
                <Plus size={17} /> Add a custom question
              </h3>
              <form className="form-grid" onSubmit={submitQuestion} noValidate>
                {qError && (
                  <div className="form-error full" role="alert">
                    {qError}
                  </div>
                )}
                <div className="field full">
                  <label className="field-label" htmlFor="q-text">
                    Question
                  </label>
                  <textarea
                    id="q-text"
                    className="textarea"
                    value={qText}
                    onChange={(e) => setQText(e.target.value)}
                    placeholder="e.g. What is the derivative of x²?"
                    maxLength={240}
                  />
                </div>
                {qOptions.map((option, i) => (
                  <div className="field" key={i}>
                    <label className="field-label" htmlFor={`q-opt-${i}`}>
                      Option {LETTERS[i]}
                    </label>
                    <input
                      id={`q-opt-${i}`}
                      className="input"
                      value={option}
                      onChange={(e) => {
                        const next = [...qOptions];
                        next[i] = e.target.value;
                        setQOptions(next);
                      }}
                      placeholder={`Answer choice ${LETTERS[i]}`}
                      maxLength={120}
                    />
                  </div>
                ))}
                <div className="field full">
                  <label className="field-label" htmlFor="q-correct">
                    Correct option
                  </label>
                  <select
                    id="q-correct"
                    className="select"
                    value={qCorrect}
                    onChange={(e) => setQCorrect(Number(e.target.value))}
                  >
                    {LETTERS.map((letter, i) => (
                      <option key={letter} value={i}>
                        {letter} — {qOptions[i].trim() || `Option ${letter}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field full">
                  <label className="field-label" htmlFor="q-explain">
                    Explanation
                  </label>
                  <textarea
                    id="q-explain"
                    className="textarea"
                    value={qExplanation}
                    onChange={(e) => setQExplanation(e.target.value)}
                    placeholder="Explain why the correct answer is right."
                    maxLength={300}
                  />
                </div>
                <div className="full">
                  <button type="submit" className="btn btn-primary">
                    <Plus size={16} /> Add question
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
