'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bookmark, BookmarkCheck, CheckCircle2 } from 'lucide-react';
import { API_BASE, authFetch, getStoredToken, getStoredUser } from '@/lib/api';

export default function ApplyButton({ jobId }: { jobId: number }) {
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [appliedStage, setAppliedStage] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isEmployer, setIsEmployer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);

  useEffect(() => {
    const token = getStoredToken();
    const user = getStoredUser();
    if (!token) return;
    if (Number(user?.roleId) === 2 || String(user?.roleName || '').toLowerCase().includes('employer')) {
      setIsEmployer(true);
    }
    authFetch(`/jobs/${jobId}/my-status`)
      .then((res) => {
        if (res?.hasApplied) {
          setAppliedStage(res.applicationStage || 'Applied');
        }
        if (typeof res?.isSaved === 'boolean') {
          setIsSaved(res.isSaved);
        }
      })
      .catch(() => {});
  }, [jobId]);

  async function handleToggleSave() {
    const token = getStoredToken();
    if (!token) {
      router.push('/login');
      return;
    }
    setSavingBookmark(true);
    setStatus('');
    try {
      const res = await fetch(`${API_BASE}/jobs/${jobId}/save`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Unable to update saved job');
      setIsSaved(Boolean(data.saved));
      setStatus(data.saved ? 'Saved to your Saved Jobs list!' : 'Removed from Saved Jobs.');
    } catch (err: any) {
      setStatus(err.message);
    } finally {
      setSavingBookmark(false);
    }
  }

  async function handleApply() {
    const token = getStoredToken();
    if (!token) {
      router.push('/login');
      return;
    }
    setLoading(true);
    setStatus('');
    try {
      const res = await fetch(`${API_BASE}/jobs/${jobId}/apply`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Unable to apply');
      setAppliedStage('Applied');
      setStatus('Applied successfully! Track status in My Jobs or Candidate Portal.');
    } catch (err: any) {
      setStatus(err.message);
    } finally {
      setLoading(false);
    }
  }

  const saveButton = (
    <button
      type="button"
      className="btn btn-outline"
      onClick={handleToggleSave}
      disabled={savingBookmark}
      aria-pressed={isSaved}
    >
      {isSaved ? <BookmarkCheck size={15} color="var(--primary)" /> : <Bookmark size={15} />}
      {savingBookmark ? 'Saving...' : isSaved ? 'Saved Job' : 'Save Job'}
    </button>
  );

  if (isEmployer) {
    return (
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        {saveButton}
        <Link href="/employer" className="btn btn-outline">
          Manage in Employer Hub
        </Link>
      </div>
    );
  }

  if (appliedStage) {
    return (
      <div style={{ display: 'grid', justifyItems: 'end', gap: 8 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }}>
          {saveButton}
          <span className="salary-pill" style={{ padding: '8px 14px', fontSize: 14 }}>
            <CheckCircle2 size={15} /> {appliedStage}
          </span>
        </div>
        <Link href="/my-jobs?tab=applied" style={{ fontSize: 12.5, color: 'var(--primary)', fontWeight: 600 }}>
          View in Applied Jobs →
        </Link>
        {status && <div style={{ fontSize: 12.5, color: 'var(--primary)', fontWeight: 600 }}>{status}</div>}
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', justifyItems: 'end', gap: 8 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        {saveButton}
        <button className="btn btn-primary" onClick={handleApply} disabled={loading}>
          {loading ? 'Submitting...' : 'Apply Now'}
        </button>
      </div>
      {status && <div style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 600 }}>{status}</div>}
    </div>
  );
}
