'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Briefcase, RotateCcw, ShieldCheck, Smartphone, UserCheck } from 'lucide-react';
import { API_BASE, saveSession } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<'candidate' | 'employer'>('candidate');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [consentGranted, setConsentGranted] = useState(true);
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [devOtp, setDevOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [isSignupMode, setIsSignupMode] = useState(false);

  useEffect(() => {
    function applyQuery(searchStr: string) {
      const qs = new URLSearchParams(searchStr);
      const mode = qs.get('mode');
      const roleParam = qs.get('role');
      setIsSignupMode(mode === 'signup');
      if (roleParam === 'employer' || roleParam === 'candidate') {
        setRole(roleParam);
      }
    }
    applyQuery(window.location.search);

    function onCustomNav(e: Event) {
      const detail = (e as CustomEvent<string>).detail || '';
      const qIdx = detail.indexOf('?');
      if (qIdx >= 0) {
        applyQuery(detail.slice(qIdx));
      } else {
        applyQuery('');
      }
    }
    function onPop() {
      applyQuery(window.location.search);
    }
    window.addEventListener('sabka-login-query', onCustomNav);
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('sabka-login-query', onCustomNav);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function requestOtp(e?: FormEvent) {
    if (e) e.preventDefault();
    setError('');
    if (!consentGranted) {
      setError('Please accept the Terms, Privacy Notice, and profile consent to continue.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/otp/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'OTP request failed');
      setDevOtp(data.devOtp || '');
      setStep('verify');
      setResendIn(30);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, otp, name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'OTP verification failed');
      saveSession(data.accessToken, data.user);
      const isEmployer = Number(data.user?.roleId) === 2 || role === 'employer';
      router.push(isEmployer ? '/employer' : '/candidate');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <section className="web-login-screen">
        <div className="web-login-rings" aria-hidden="true" />

        <div className="container web-login-container">
          <div className="web-login-hero">
            <Link href="/" className="web-login-brand-circle" aria-label="Back to SABKA Home" title="Back to SABKA Home">
              <img src="/logo/logo.jpg" alt="SABKA Logo" className="web-login-brand-img" />
            </Link>
            <p className="web-login-brand-sub">Jobs &amp; more</p>
            <h1 className="web-login-brand-title">Employment Made Easier</h1>
          </div>

          <div className="web-login-panel">
            <section className="web-login-card">
              <div className="web-login-card-head">
                <span className="web-login-kicker">
                  {role === 'employer' ? 'Employer Portal' : 'Job Seeker Portal'}
                </span>
                <h2 className="web-login-card-title">
                  {isSignupMode ? 'Create your account' : 'Login to your account'}
                </h2>
              </div>

              {error && (
                <div className="web-login-error" role="alert">
                  {error}
                </div>
              )}

              {step === 'request' ? (
                <form onSubmit={requestOtp} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                  <div className="web-login-role-switch" role="group" aria-label="Account type">
                    <button
                      type="button"
                      className={`web-login-role-btn ${role === 'candidate' ? 'active' : ''}`}
                      onClick={() => setRole('candidate')}
                    >
                      <UserCheck size={14} /> Job Seeker
                    </button>
                    <button
                      type="button"
                      className={`web-login-role-btn ${role === 'employer' ? 'active' : ''}`}
                      onClick={() => setRole('employer')}
                    >
                      <Briefcase size={14} /> Employer
                    </button>
                  </div>

                  <div className="web-login-phone-box">
                    <Smartphone size={15} color="#4A277C" />
                    <span className="web-login-cc">+91</span>
                    <input
                      className="web-login-phone-input"
                      placeholder="Mobile"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      required
                    />
                  </div>

                  <label className="web-login-consent">
                    <input
                      type="checkbox"
                      checked={consentGranted}
                      onChange={(e) => setConsentGranted(e.target.checked)}
                    />
                    <span>
                      I agree to SABKA Terms &amp; Privacy Notice for OTP login, AI CV processing &amp; verified employer discovery.
                    </span>
                  </label>

                  <button className="web-login-submit" type="submit" disabled={loading}>
                    {loading ? 'Sending OTP...' : 'Sign in'} <ArrowRight size={15} />
                  </button>
                </form>
              ) : (
                <form onSubmit={verifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {devOtp && (
                    <div className="web-login-dev-otp">
                      Dev Mode OTP: <strong>{devOtp}</strong>
                    </div>
                  )}
                  <input
                    className="web-login-input"
                    placeholder="Full Name (for new accounts)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <input
                    className="web-login-input"
                    placeholder="Enter 6-digit OTP"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    required
                  />
                  <button className="web-login-submit" type="submit" disabled={loading}>
                    <ShieldCheck size={15} /> {loading ? 'Verifying...' : 'Verify & Continue'}
                  </button>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className="web-login-secondary-btn"
                      type="button"
                      disabled={resendIn > 0 || loading}
                      onClick={() => requestOtp()}
                    >
                      <RotateCcw size={13} /> {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend OTP'}
                    </button>
                    <button
                      className="web-login-secondary-btn"
                      type="button"
                      onClick={() => setStep('request')}
                    >
                      Change Mobile
                    </button>
                  </div>
                </form>
              )}

              <div className="web-login-card-foot">
                {isSignupMode ? 'Already have an account? ' : 'Not a user? '}
                <button
                  type="button"
                  className="web-login-mode-link"
                  onClick={() => setIsSignupMode((prev) => !prev)}
                >
                  {isSignupMode ? 'Sign In' : 'Sign Up'}
                </button>
              </div>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}
