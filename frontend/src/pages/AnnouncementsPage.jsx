import { useEffect, useState } from 'react';
import { Megaphone, Plus, Trash2, Pin, Calendar } from 'lucide-react';
import { announcementApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { StatusBadge, Modal, Spinner, EmptyState } from '../components/ui.jsx';

export default function AnnouncementsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);

  const [noticeOpen, setNoticeOpen] = useState(false);
  const [noticeForm, setNoticeForm] = useState({ title: '', content: '', category: 'General', priority: 'Normal', pinned: false, eventDate: '' });

  const [holOpen, setHolOpen] = useState(false);
  const [holForm, setHolForm] = useState({ name: '', date: '', type: 'Public', description: '' });

  async function loadAll() {
    setLoading(true);
    try {
      const [aRes, hRes] = await Promise.all([announcementApi.list(), announcementApi.holidays()]);
      setItems(aRes.data || []);
      setHolidays(hRes.data || []);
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

  async function handlePublish(e) {
    e.preventDefault();
    try {
      await announcementApi.create(noticeForm);
      toast.success('Announcement published');
      setNoticeOpen(false);
      setNoticeForm({ title: '', content: '', category: 'General', priority: 'Normal', pinned: false, eventDate: '' });
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleAddHoliday(e) {
    e.preventDefault();
    try {
      await announcementApi.createHoliday(holForm);
      toast.success('Holiday added');
      setHolOpen(false);
      setHolForm({ name: '', date: '', type: 'Public', description: '' });
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Company Announcements & Holidays</h2>
          <p>HR notices, policy updates, upcoming events, and official holidays.</p>
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setHolOpen(true)}>
              <Calendar size={15} /> Add Holiday
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setNoticeOpen(true)}>
              <Plus size={16} /> New Announcement
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <Spinner label="Loading announcements..." />
      ) : (
        <div className="dashboard-bottom-grid">
          <div className="announcement-list">
            {items.length === 0 ? (
              <section className="card">
                <EmptyState icon={Megaphone} title="No announcements yet" description="Company notices and HR updates will appear here." />
              </section>
            ) : (
              items.map((a) => (
                <article key={a._id} className={`announcement-card ${a.pinned ? 'pinned' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div className="announcement-meta">
                      {a.pinned && <Pin size={14} style={{ color: 'var(--primary)' }} />}
                      <StatusBadge status={a.priority} />
                      <span className="badge">{a.category}</span>
                      <span className="muted small-text">{new Date(a.createdAt).toLocaleDateString()}</span>
                    </div>
                    {isAdmin && (
                      <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={async () => { await announcementApi.remove(a._id); toast.success('Deleted'); loadAll(); }}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <h3 style={{ margin: '0 0 6px', fontSize: 16 }}>{a.title}</h3>
                  <p style={{ margin: 0, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>{a.content}</p>
                </article>
              ))
            )}
          </div>

          <section className="card" style={{ alignSelf: 'start' }}>
            <div className="card-header">
              <h3>Holiday Calendar</h3>
              <span className="muted small-text">{holidays.length} listed</span>
            </div>
            <div className="card-body">
              {holidays.length === 0 ? (
                <p className="muted small-text" style={{ margin: 0 }}>No holidays added yet.</p>
              ) : (
                <div className="detail-list">
                  {holidays.map((h) => (
                    <div key={h._id} className="detail-item" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div className="detail-value">{h.name}</div>
                        <div className="detail-label tabular">{h.date} · {h.type}</div>
                      </div>
                      {isAdmin && (
                        <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={async () => { await announcementApi.deleteHoliday(h._id); loadAll(); }}>
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      <Modal open={noticeOpen} onClose={() => setNoticeOpen(false)} title="Publish Announcement" width={520}>
        <form onSubmit={handlePublish} className="stack-form">
          <label className="field"><span>Title *</span><input required value={noticeForm.title} onChange={(e) => setNoticeForm((n) => ({ ...n, title: e.target.value }))} /></label>
          <div className="form-grid">
            <label className="field">
              <span>Category</span>
              <select value={noticeForm.category} onChange={(e) => setNoticeForm((n) => ({ ...n, category: e.target.value }))}>
                <option>General</option><option>HR Notice</option><option>Policy Update</option><option>Event</option><option>Achievement</option>
              </select>
            </label>
            <label className="field">
              <span>Priority</span>
              <select value={noticeForm.priority} onChange={(e) => setNoticeForm((n) => ({ ...n, priority: e.target.value }))}>
                <option>Normal</option><option>Important</option><option>Urgent</option>
              </select>
            </label>
          </div>
          <label className="field"><span>Message *</span><textarea rows={4} required value={noticeForm.content} onChange={(e) => setNoticeForm((n) => ({ ...n, content: e.target.value }))} /></label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
            <input type="checkbox" checked={noticeForm.pinned} onChange={(e) => setNoticeForm((n) => ({ ...n, pinned: e.target.checked }))} />
            Pin this announcement to the top
          </label>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setNoticeOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Publish</button>
          </div>
        </form>
      </Modal>

      <Modal open={holOpen} onClose={() => setHolOpen(false)} title="Add Holiday" width={420}>
        <form onSubmit={handleAddHoliday} className="stack-form">
          <label className="field"><span>Holiday Name *</span><input required value={holForm.name} onChange={(e) => setHolForm((h) => ({ ...h, name: e.target.value }))} placeholder="Republic Day" /></label>
          <div className="form-grid">
            <label className="field"><span>Date *</span><input type="date" required value={holForm.date} onChange={(e) => setHolForm((h) => ({ ...h, date: e.target.value }))} /></label>
            <label className="field">
              <span>Type</span>
              <select value={holForm.type} onChange={(e) => setHolForm((h) => ({ ...h, type: e.target.value }))}>
                <option>Public</option><option>Company</option><option>Optional</option>
              </select>
            </label>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setHolOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Add Holiday</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
