import { FormEvent, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface LoginViewProps {
  onLogin: (email: string, password: string) => Promise<void>;
  error: string;
}

export function LoginView({ onLogin, error }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onLogin(email, password);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-rings" aria-hidden="true" />

      <div className="login-container">
        <section className="login-hero">
          <div className="login-brand-circle">
            <img src="/logo/logo.jpg" alt="SABKA Logo" className="login-brand-img" />
          </div>
          <p className="login-brand-sub">Jobs &amp; more</p>
          <h1 className="login-brand-title">Employment Made Easier</h1>
        </section>

        <section className="login-panel">
          <form className="login-card" onSubmit={handleSubmit}>
            <div className="login-card-head">
              <span className="login-admin-kicker">Admin Dashboard</span>
              <h2 className="login-card-title">Login to your account</h2>
            </div>

            {error && (
              <div className="login-error-box" role="alert">
                {error}
              </div>
            )}

            <div className="login-fields">
              <div>
                <label className="login-sr-label" htmlFor="admin-email">Email</label>
                <input
                  id="admin-email"
                  className="login-input"
                  type="email"
                  autoComplete="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="login-pwd-wrap">
                <label className="login-sr-label" htmlFor="admin-pwd">Password</label>
                <input
                  id="admin-pwd"
                  className="login-input"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="login-pwd-toggle"
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPwd((v) => !v)}
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <button className="login-submit-btn" type="submit" disabled={submitting}>
                {submitting ? 'Signing in...' : 'Sign in'}
              </button>
            </div>

            <div className="login-card-foot">
              Authorized staff only · <code>admin@sabka.local</code>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
