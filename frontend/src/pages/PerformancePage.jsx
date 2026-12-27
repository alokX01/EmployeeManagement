import { useEffect, useState } from 'react';
import { Plus, Target, Star, Trash2 } from 'lucide-react';
import { performanceApi, employeeApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { StatusBadge, Avatar, Modal, Spinner, EmptyState } from '../components/ui.jsx';

export default function PerformancePage() {
  const { isAdmin, isManager } = useAuth();
  const isLeader = isAdmin || isManager;
  const toast = useToast();

  const [tab, setTab] = useState('goals');
  const [goals, setGoals] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [goalOpen, setGoalOpen] = useState(false);
  const [goalForm, setGoalForm] = useState({ employeeId: '', title: '', description: '', cycle: `Q${Math.floor(new Date().getMonth() / 3) + 1} ${new Date().getFullYear()}`, targetDate: '' });

  const [reviewOpen, setReviewOpen] = useState(false);
  const [editingReview, setEditingReview] = useState(null);
  const [reviewForm, setReviewForm] = useState({ employeeId: '', cycle: `H2 ${new Date().getFullYear()}`, selfAssessment: '', achievements: '', managerFeedback: '', areasToImprove: '', rating: '' });

  async function loadAll() {
    setLoading(true);
    try {
      const [gRes, rRes, eRes] = await Promise.all([
        performanceApi.goals(),
        performanceApi.reviews(),
        isLeader ? employeeApi.list() : Promise.resolve({ data: [] })
      ]);
      setGoals(gRes.data || []);
      setReviews(rRes.data || []);
      setEmployees(eRes.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateGoal(e) {
    e.preventDefault();
    try {
      await performanceApi.createGoal(goalForm);
      toast.success('Goal added');
      setGoalOpen(false);
      setGoalForm((f) => ({ ...f, title: '', description: '' }));
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function updateGoalProgress(goal, progress) {
    try {
      await performanceApi.updateGoal(goal._id, { progress: Number(progress) });
      setGoals((prev) => prev.map((g) => (g._id === goal._id ? { ...g, progress: Number(progress), status: Number(progress) === 100 ? 'Completed' : Number(progress) > 0 ? 'In Progress' : 'Not Started' } : g)));
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleDeleteGoal(id) {
    try {
      await performanceApi.deleteGoal(id);
      toast.success('Goal deleted');
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  function openNewReview() {
    setEditingReview(null);
    setReviewForm({ employeeId: '', cycle: `H2 ${new Date().getFullYear()}`, selfAssessment: '', achievements: '', managerFeedback: '', areasToImprove: '', rating: '' });
    setReviewOpen(true);
  }

  function openEditReview(r) {
    setEditingReview(r);
    setReviewForm({
      employeeId: r.employeeId?._id || '',
      cycle: r.cycle,
      selfAssessment: r.selfAssessment || '',
      achievements: r.achievements || '',
      managerFeedback: r.managerFeedback || '',
      areasToImprove: r.areasToImprove || '',
      rating: r.rating ? String(r.rating) : ''
    });
    setReviewOpen(true);
  }

  async function handleSaveReview(e) {
    e.preventDefault();
    try {
      if (editingReview) {
        await performanceApi.updateReview(editingReview._id, {
          ...reviewForm,
          status: isLeader && reviewForm.rating ? 'Completed' : undefined
        });
        toast.success('Review updated');
      } else {
        await performanceApi.createReview(reviewForm);
        toast.success('Review saved');
      }
      setReviewOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Performance Management</h2>
          <p>Track quarterly goals, achievements, self-assessments, and manager reviews.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={openNewReview}>
            <Star size={15} /> Add Review
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setGoalOpen(true)}>
            <Plus size={16} /> Add Goal
          </button>
        </div>
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'goals' ? 'active' : ''}`} onClick={() => setTab('goals')}>
          Goals & Achievements ({goals.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'reviews' ? 'active' : ''}`} onClick={() => setTab('reviews')}>
          Performance Reviews ({reviews.length})
        </button>
      </div>

      {loading ? (
        <Spinner label="Loading performance data..." />
      ) : tab === 'goals' ? (
        goals.length === 0 ? (
          <section className="card">
            <EmptyState icon={Target} title="No goals created yet" description="Set measurable objectives to track progress each quarter." />
          </section>
        ) : (
          <div className="dept-grid">
            {goals.map((g) => (
              <div key={g._id} className="dept-card">
                <div className="dept-card-head">
                  <div>
                    <h3 style={{ margin: 0, fontSize: 15 }}>{g.title}</h3>
                    <div className="muted small-text">{g.employeeId?.name} · {g.cycle}</div>
                  </div>
                  <StatusBadge status={g.status} />
                </div>
                {g.description && <p className="muted small-text" style={{ margin: 0 }}>{g.description}</p>}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, fontSize: 12.5 }}>
                    <span className="muted">Progress</span>
                    <strong className="tabular">{g.progress}%</strong>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${g.progress}%` }} />
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="10"
                    value={g.progress}
                    onChange={(e) => updateGoalProgress(g, e.target.value)}
                    style={{ width: '100%', marginTop: 6 }}
                    aria-label={`Progress for ${g.title}`}
                  />
                </div>
                {isLeader && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={() => handleDeleteGoal(g._id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <section className="card">
          {reviews.length === 0 ? (
            <EmptyState icon={Star} title="No performance reviews yet" description="Start a self-assessment or manager review cycle." />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Cycle</th>
                    <th>Rating</th>
                    <th>Feedback Summary</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reviews.map((r) => (
                    <tr key={r._id}>
                      <td>
                        <div className="cell-user">
                          <Avatar name={r.employeeId?.name || '?'} size="sm" />
                          <div className="cell-user-text">
                            <span style={{ fontWeight: 500 }}>{r.employeeId?.name}</span>
                            <span className="cell-sub">{r.employeeId?.department}</span>
                          </div>
                        </div>
                      </td>
                      <td>{r.cycle}</td>
                      <td className="tabular">{r.rating ? `${r.rating} / 5 ★` : 'Pending'}</td>
                      <td className="muted small-text" style={{ maxWidth: 260 }}>{r.managerFeedback || r.selfAssessment || '—'}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td style={{ textAlign: 'right' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditReview(r)}>Open</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <Modal open={goalOpen} onClose={() => setGoalOpen(false)} title="Add Goal" width={480}>
        <form onSubmit={handleCreateGoal} className="stack-form">
          {isLeader && (
            <label className="field">
              <span>Employee</span>
              <select value={goalForm.employeeId} onChange={(e) => setGoalForm((f) => ({ ...f, employeeId: e.target.value }))}>
                <option value="">Self</option>
                {employees.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
              </select>
            </label>
          )}
          <label className="field">
            <span>Goal Title *</span>
            <input required value={goalForm.title} onChange={(e) => setGoalForm((f) => ({ ...f, title: e.target.value }))} placeholder="Reduce page load time by 25%" />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea rows={3} value={goalForm.description} onChange={(e) => setGoalForm((f) => ({ ...f, description: e.target.value }))} />
          </label>
          <div className="form-grid">
            <label className="field">
              <span>Cycle</span>
              <input value={goalForm.cycle} onChange={(e) => setGoalForm((f) => ({ ...f, cycle: e.target.value }))} />
            </label>
            <label className="field">
              <span>Target Date</span>
              <input type="date" value={goalForm.targetDate} onChange={(e) => setGoalForm((f) => ({ ...f, targetDate: e.target.value }))} />
            </label>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setGoalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Goal</button>
          </div>
        </form>
      </Modal>

      <Modal open={reviewOpen} onClose={() => setReviewOpen(false)} title={editingReview ? 'Performance Review' : 'New Performance Review'} width={560}>
        <form onSubmit={handleSaveReview} className="stack-form">
          {!editingReview && isLeader && (
            <label className="field">
              <span>Employee</span>
              <select value={reviewForm.employeeId} onChange={(e) => setReviewForm((f) => ({ ...f, employeeId: e.target.value }))}>
                <option value="">Self</option>
                {employees.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
              </select>
            </label>
          )}
          <label className="field">
            <span>Cycle *</span>
            <input required disabled={Boolean(editingReview)} value={reviewForm.cycle} onChange={(e) => setReviewForm((f) => ({ ...f, cycle: e.target.value }))} />
          </label>
          <label className="field">
            <span>Self-Assessment</span>
            <textarea rows={3} value={reviewForm.selfAssessment} onChange={(e) => setReviewForm((f) => ({ ...f, selfAssessment: e.target.value }))} />
          </label>
          <label className="field">
            <span>Key Achievements</span>
            <textarea rows={2} value={reviewForm.achievements} onChange={(e) => setReviewForm((f) => ({ ...f, achievements: e.target.value }))} />
          </label>
          {isLeader && (
            <>
              <label className="field">
                <span>Manager Feedback</span>
                <textarea rows={3} value={reviewForm.managerFeedback} onChange={(e) => setReviewForm((f) => ({ ...f, managerFeedback: e.target.value }))} />
              </label>
              <label className="field">
                <span>Areas to Improve</span>
                <textarea rows={2} value={reviewForm.areasToImprove} onChange={(e) => setReviewForm((f) => ({ ...f, areasToImprove: e.target.value }))} />
              </label>
              <label className="field">
                <span>Overall Rating (1–5)</span>
                <select value={reviewForm.rating} onChange={(e) => setReviewForm((f) => ({ ...f, rating: e.target.value }))}>
                  <option value="">Not rated yet</option>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} — {['', 'Needs Improvement', 'Developing', 'Meets Expectations', 'Exceeds Expectations', 'Outstanding'][n]}</option>)}
                </select>
              </label>
            </>
          )}
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setReviewOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Review</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
