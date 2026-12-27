import { useEffect, useState } from 'react';
import { Plus, Briefcase, Users, Trash2 } from 'lucide-react';
import { recruitmentApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { StatusBadge, Modal, Spinner, EmptyState } from '../components/ui.jsx';

const STAGES = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];

export default function RecruitmentPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('pipeline');
  const [jobs, setJobs] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);

  const [jobOpen, setJobOpen] = useState(false);
  const [jobForm, setJobForm] = useState({ title: '', department: '', location: 'Hybrid', employmentType: 'Full-time', openings: 1, salaryRange: '', description: '' });

  const [candOpen, setCandOpen] = useState(false);
  const [candForm, setCandForm] = useState({ jobId: '', name: '', email: '', phone: '', source: 'Direct', interviewDate: '', interviewerName: '', interviewNotes: '' });

  async function loadAll() {
    setLoading(true);
    try {
      const [jRes, cRes] = await Promise.all([recruitmentApi.jobs(), recruitmentApi.candidates()]);
      setJobs(jRes.data || []);
      setCandidates(cRes.data || []);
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

  async function handleCreateJob(e) {
    e.preventDefault();
    try {
      await recruitmentApi.createJob(jobForm);
      toast.success('Job opening created');
      setJobOpen(false);
      setJobForm({ title: '', department: '', location: 'Hybrid', employmentType: 'Full-time', openings: 1, salaryRange: '', description: '' });
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleCreateCandidate(e) {
    e.preventDefault();
    try {
      await recruitmentApi.createCandidate(candForm);
      toast.success('Candidate added to pipeline');
      setCandOpen(false);
      setCandForm({ jobId: '', name: '', email: '', phone: '', source: 'Direct', interviewDate: '', interviewerName: '', interviewNotes: '' });
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function moveStage(id, stage) {
    try {
      await recruitmentApi.updateCandidate(id, { stage });
      setCandidates((prev) => prev.map((c) => (c._id === id ? { ...c, stage } : c)));
      toast.success(`Moved to ${stage}`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function deleteJob(id) {
    try {
      await recruitmentApi.deleteJob(id);
      toast.success('Job deleted');
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Recruitment Management</h2>
          <p>Track open positions, candidates, interviews, and your hiring pipeline.</p>
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCandOpen(true)} disabled={jobs.length === 0}>
              <Users size={15} /> Add Candidate
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setJobOpen(true)}>
              <Plus size={16} /> Post Job Opening
            </button>
          </div>
        )}
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'pipeline' ? 'active' : ''}`} onClick={() => setTab('pipeline')}>
          Pipeline ({candidates.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'jobs' ? 'active' : ''}`} onClick={() => setTab('jobs')}>
          Job Openings ({jobs.length})
        </button>
      </div>

      {loading ? (
        <Spinner label="Loading recruitment..." />
      ) : tab === 'pipeline' ? (
        candidates.length === 0 ? (
          <section className="card">
            <EmptyState icon={Users} title="No candidates in pipeline" description="Create a job opening and add candidates to track interviews and offers." />
          </section>
        ) : (
          <div className="pipeline-grid">
            {STAGES.map((stage) => {
              const items = candidates.filter((c) => c.stage === stage);
              return (
                <div key={stage} className="pipeline-col">
                  <div className="pipeline-col-head">
                    <span>{stage}</span>
                    <span className="muted tabular">{items.length}</span>
                  </div>
                  {items.map((c) => (
                    <div key={c._id} className="candidate-card">
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>{c.name}</div>
                      <div className="muted small-text">{c.jobId?.title || 'Role'}</div>
                      {c.interviewDate && (
                        <div className="small-text" style={{ color: 'var(--primary)' }}>
                          Interview: {new Date(c.interviewDate).toLocaleDateString()}
                        </div>
                      )}
                      <select
                        className="select"
                        style={{ height: 30, fontSize: 12 }}
                        value={c.stage}
                        onChange={(e) => moveStage(c._id, e.target.value)}
                      >
                        {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )
      ) : jobs.length === 0 ? (
        <section className="card">
          <EmptyState icon={Briefcase} title="No open positions" description="Post your first job opening to start recruiting." />
        </section>
      ) : (
        <div className="dept-grid">
          {jobs.map((job) => (
            <div key={job._id} className="dept-card">
              <div className="dept-card-head">
                <div>
                  <h3 style={{ margin: 0, fontSize: 15.5 }}>{job.title}</h3>
                  <div className="muted small-text">{job.department} · {job.location}</div>
                </div>
                <StatusBadge status={job.status} />
              </div>
              {job.description && <p className="muted small-text" style={{ margin: 0 }}>{job.description}</p>}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: 12.5 }}>
                <span><strong>{job.openings}</strong> opening(s) · <strong>{job.activeCandidates}</strong> active</span>
                {isAdmin && (
                  <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={() => deleteJob(job._id)}>
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={jobOpen} onClose={() => setJobOpen(false)} title="Post Job Opening" width={520}>
        <form onSubmit={handleCreateJob} className="stack-form">
          <div className="form-grid">
            <label className="field"><span>Job Title *</span><input required value={jobForm.title} onChange={(e) => setJobForm((j) => ({ ...j, title: e.target.value }))} /></label>
            <label className="field"><span>Department *</span><input required value={jobForm.department} onChange={(e) => setJobForm((j) => ({ ...j, department: e.target.value }))} /></label>
            <label className="field"><span>Location</span><input value={jobForm.location} onChange={(e) => setJobForm((j) => ({ ...j, location: e.target.value }))} /></label>
            <label className="field"><span>Openings</span><input type="number" min="1" value={jobForm.openings} onChange={(e) => setJobForm((j) => ({ ...j, openings: Number(e.target.value) }))} /></label>
          </div>
          <label className="field"><span>Salary Range</span><input value={jobForm.salaryRange} onChange={(e) => setJobForm((j) => ({ ...j, salaryRange: e.target.value }))} placeholder="e.g. ₹8L – ₹12L" /></label>
          <label className="field"><span>Description</span><textarea rows={3} value={jobForm.description} onChange={(e) => setJobForm((j) => ({ ...j, description: e.target.value }))} /></label>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setJobOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Publish Opening</button>
          </div>
        </form>
      </Modal>

      <Modal open={candOpen} onClose={() => setCandOpen(false)} title="Add Candidate" width={500}>
        <form onSubmit={handleCreateCandidate} className="stack-form">
          <label className="field">
            <span>Job Opening *</span>
            <select required value={candForm.jobId} onChange={(e) => setCandForm((c) => ({ ...c, jobId: e.target.value }))}>
              <option value="">Select role</option>
              {jobs.map((j) => <option key={j._id} value={j._id}>{j.title} ({j.department})</option>)}
            </select>
          </label>
          <div className="form-grid">
            <label className="field"><span>Full Name *</span><input required value={candForm.name} onChange={(e) => setCandForm((c) => ({ ...c, name: e.target.value }))} /></label>
            <label className="field"><span>Email *</span><input type="email" required value={candForm.email} onChange={(e) => setCandForm((c) => ({ ...c, email: e.target.value }))} /></label>
            <label className="field"><span>Phone</span><input value={candForm.phone} onChange={(e) => setCandForm((c) => ({ ...c, phone: e.target.value }))} /></label>
            <label className="field"><span>Interview Date</span><input type="date" value={candForm.interviewDate} onChange={(e) => setCandForm((c) => ({ ...c, interviewDate: e.target.value }))} /></label>
          </div>
          <label className="field"><span>Interviewer / Notes</span><input value={candForm.interviewNotes} onChange={(e) => setCandForm((c) => ({ ...c, interviewNotes: e.target.value }))} /></label>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setCandOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Add Candidate</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
