import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { initialized, login, setup } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSetup = !initialized;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isSetup) {
        await setup(name, email, password);
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-mark" aria-hidden="true">EM</div>
          <div className="brand-text">
            <span className="brand-name">Employee Management</span>
            <span className="brand-sub">HRMS</span>
          </div>
        </div>

        <h1>{isSetup ? 'Create Admin Account' : 'Sign in to Employee Management'}</h1>
        <p className="auth-sub">
          {isSetup
            ? 'No user accounts exist yet. Set up your first Super Admin account to secure the system.'
            : 'Enter your work email and password to access your workspace.'}
        </p>

        {isSetup && (
          <div className="auth-notice">
            <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              Your existing employee records remain untouched. This account will have Super Admin access.
            </span>
          </div>
        )}

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack-form">
          {isSetup && (
            <label className="field">
              <span>Full name</span>
              <input
                type="text"
                placeholder="e.g. Alok Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </label>
          )}

          <label className="field">
            <span>Work email</span>
            <input
              type="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              placeholder={isSetup ? 'Minimum 8 characters' : 'Enter your password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={isSetup ? 8 : undefined}
              autoComplete={isSetup ? 'new-password' : 'current-password'}
            />
          </label>

          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ marginTop: 4 }}>
            {submitting
              ? isSetup
                ? 'Creating account...'
                : 'Signing in...'
              : isSetup
                ? 'Create Super Admin & Continue'
                : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
