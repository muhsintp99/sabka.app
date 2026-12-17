'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { API_BASE, authFetch, getStoredToken, getStoredUser, WebSessionUser } from '@/lib/api';

type Mode = 'builder' | 'upload' | 'preview';
type TemplateKey = 'modern_pro' | 'clean_classic' | 'creative' | 'minimal';

const STEPS = [
  '1. Intro',
  '2. Education',
  '3. Experience',
  '4. Skills',
  '5. Projects',
  '6. Preferences',
];

const TEMPLATES: { key: TemplateKey; label: string; desc: string }[] = [
  { key: 'modern_pro', label: 'Modern Pro', desc: 'Polished purple header accent & clear ATS hierarchy' },
  { key: 'clean_classic', label: 'Clean Classic', desc: 'Traditional crisp dark header for corporate roles' },
  { key: 'creative', label: 'Creative', desc: 'Teal accent stripe highlighting portfolio & projects' },
  { key: 'minimal', label: 'Minimal', desc: 'Ultra-clean monochrome ATS layout' },
];

export default function CvBuilderPage() {
  const [sessionUser, setSessionUser] = useState<WebSessionUser | null>(null);
  const [hasToken, setHasToken] = useState(false);

  const [mode, setMode] = useState<Mode>('builder');
  const [step, setStep] = useState(1);

  // Existing CV upload / parser state (§3.3)
  const [uploadFilename, setUploadFilename] = useState('');
  const [uploadMimeType, setUploadMimeType] = useState('');
  const [uploadFileBase64, setUploadFileBase64] = useState('');
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState('');
  const [uploadFileSizeKb, setUploadFileSizeKb] = useState<number | null>(null);
  const [rawCvText, setRawCvText] = useState('');
  const [parseResult, setParseResult] = useState<any>(null);
  const [parsing, setParsing] = useState(false);

  // 6-Step Builder state (§3.4)
  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('');
  const [shortIntro, setShortIntro] = useState('');
  const [careerObjective, setCareerObjective] = useState('');
  const [currentLocation, setCurrentLocation] = useState('');
  const [isFresher, setIsFresher] = useState(true);

  const [educations, setEducations] = useState([
    { qualification: '', degree: '', institution: '', completionYear: '', grade: '' },
  ]);
  const [experiences, setExperiences] = useState([
    { employer: '', designation: '', dates: '', achievements: '', isInternship: true },
  ]);

  const [skillInput, setSkillInput] = useState('');
  const [technicalSkills, setTechnicalSkills] = useState<string[]>(['Communication', 'MS Office']);
  const [softSkillInput, setSoftSkillInput] = useState('');
  const [softSkills, setSoftSkills] = useState<string[]>(['Teamwork', 'Problem Solving']);
  const [toolInput, setToolInput] = useState('');
  const [tools, setTools] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>(['English']);
  const [certifications, setCertifications] = useState<string[]>([]);
  const [certInput, setCertInput] = useState('');

  const [projects, setProjects] = useState([
    { title: '', role: '', description: '', awards: '' },
  ]);
  const [skipProjects, setSkipProjects] = useState(false);

  const [preferredRole, setPreferredRole] = useState('');
  const [preferredIndustry, setPreferredIndustry] = useState('');
  const [expectedSalary, setExpectedSalary] = useState('');
  const [preferredLocation, setPreferredLocation] = useState('');
  const [employmentType, setEmploymentType] = useState('full_time');
  const [joiningAvailability, setJoiningAvailability] = useState('Immediate');
  const [includePreferencesInExport, setIncludePreferencesInExport] = useState(false);

  const [templateKey, setTemplateKey] = useState<TemplateKey>('modern_pro');
  const [generatedDoc, setGeneratedDoc] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const tokenExists = Boolean(getStoredToken());
    const storedUser = getStoredUser();
    setHasToken(tokenExists);
    setSessionUser(storedUser);
    if (storedUser?.name) {
      setFullName((prev) => prev || storedUser.name);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (uploadPreviewUrl) {
        URL.revokeObjectURL(uploadPreviewUrl);
      }
    };
  }, [uploadPreviewUrl]);

  function addTag(value: string, list: string[], setter: (v: string[]) => void, clear: () => void) {
    const clean = value.trim();
    if (!clean) return;
    if (!list.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      setter([...list, clean]);
    }
    clear();
  }

  function readFileAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read selected file'));
      reader.readAsDataURL(file);
    });
  }

  async function inspectCvPayload(payload: {
    filename: string;
    mimeType?: string;
    rawText?: string;
    fileBase64?: string;
  }) {
    setError('');
    setStatusMsg('');
    setParsing(true);
    try {
      const token = getStoredToken();
      let res: any;
      if (token) {
        res = await authFetch('/candidates/cv/parse', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } else {
        const r = await fetch(`${API_BASE}/candidates/cv/inspect`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data?.message || 'Unable to inspect CV document');
        res = data;
      }
      setParseResult(res);
      if (res?.extracted?.extractedText && !payload.rawText?.trim()) {
        setRawCvText(res.extracted.extractedText);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to inspect CV document');
    } finally {
      setParsing(false);
    }
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError('Please upload a CV document under 15 MB.');
      return;
    }

    if (uploadPreviewUrl) {
      URL.revokeObjectURL(uploadPreviewUrl);
    }

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const nextPreviewUrl = isPdf ? URL.createObjectURL(file) : '';

    setUploadFilename(file.name);
    setUploadMimeType(file.type || '');
    setUploadPreviewUrl(nextPreviewUrl);
    setUploadFileSizeKb(Math.max(1, Math.round(file.size / 1024)));
    setParseResult(null);

    try {
      let textPreview = '';
      if (file.type.startsWith('text/') || file.name.toLowerCase().endsWith('.txt')) {
        textPreview = await file.text();
        setRawCvText(textPreview);
      } else {
        setRawCvText('');
      }
      const dataUrl = await readFileAsDataUrl(file);
      const b64 = dataUrl.includes(',') ? dataUrl.split(',', 2)[1] : dataUrl;
      setUploadFileBase64(b64);

      await inspectCvPayload({
        filename: file.name,
        mimeType: file.type,
        rawText: textPreview,
        fileBase64: b64,
      });
    } catch (err: any) {
      setError(err?.message || 'Could not process selected file.');
    }
  }

  async function runParseCv(e: FormEvent) {
    e.preventDefault();
    if (!rawCvText.trim() && !uploadFileBase64) {
      setError('Select a CV document (PDF, DOCX, DOC, TXT) or paste CV text first.');
      return;
    }
    await inspectCvPayload({
      filename: uploadFilename || 'resume.txt',
      mimeType: uploadMimeType || undefined,
      rawText: rawCvText,
      fileBase64: uploadFileBase64 || undefined,
    });
  }

  function applyExtractedToBuilder() {
    if (!parseResult?.extracted) return;
    const ext = parseResult.extracted;
    if (ext.fullName && (!fullName || fullName === sessionUser?.name)) {
      setFullName(String(ext.fullName));
    }
    if (ext.location && !currentLocation) {
      setCurrentLocation(String(ext.location));
    }
    if (Array.isArray(ext.skills) && ext.skills.length > 0) {
      setTechnicalSkills((prev) => Array.from(new Set([...prev, ...ext.skills])));
    }
    if (Array.isArray(ext.languages) && ext.languages.length > 0) {
      setLanguages((prev) => Array.from(new Set([...prev, ...ext.languages])));
    }
    if (Array.isArray(ext.educations) && ext.educations.length > 0) {
      setEducations((prev) => {
        const hasAny = prev.some((ed) => ed.qualification || ed.degree || ed.institution);
        if (hasAny) return prev;
        return ext.educations.slice(0, 2).map((q: string) => ({
          qualification: q,
          degree: q,
          institution: '',
          completionYear: '',
          grade: '',
        }));
      });
    }
    if (ext.summaryPreview && !shortIntro) {
      setShortIntro(String(ext.summaryPreview).slice(0, 280));
    }
    setStatusMsg('Extracted document details loaded into the 6-step builder for review.');
    setMode('builder');
    setStep(1);
  }

  async function runGenerateCv(targetMode: Mode = 'preview') {
    setError('');
    setStatusMsg('');
    const payload = {
      fullName: fullName.trim() || 'Candidate',
      title: title.trim() || preferredRole.trim(),
      shortIntro,
      careerObjective,
      currentLocation,
      isFresher,
      educations: educations.filter((ed) => ed.qualification || ed.degree || ed.institution),
      experiences: experiences.filter((ex) => ex.employer || ex.designation || ex.achievements),
      technicalSkills,
      softSkills,
      tools,
      languages,
      certifications,
      projects: skipProjects ? [] : projects.filter((p) => p.title || p.description),
      careerPreferences: {
        preferredRole,
        preferredIndustry,
        expectedSalary,
        preferredLocation,
        employmentType,
        joiningAvailability,
      },
      includePreferencesInExport,
      templateKey,
    };

    if (!getStoredToken()) {
      // Allow previewing locally even before OTP sign-in
      const localSummary =
        shortIntro.trim() ||
        `${isFresher ? 'Motivated fresher' : 'Experienced professional'} targeting ${payload.title || 'career'} opportunities${currentLocation ? ` in ${currentLocation}` : ''}, skilled in ${technicalSkills.slice(0, 5).join(', ') || 'core domains'}.`;
      setGeneratedDoc({
        templateKey,
        header: { fullName: payload.fullName, title: payload.title, location: currentLocation },
        professionalSummary: localSummary,
        education: payload.educations,
        workExperience: payload.experiences,
        skills: { technical: technicalSkills, soft: softSkills, tools, languages, certifications },
        projects: payload.projects,
        ...(includePreferencesInExport ? { careerPreferences: payload.careerPreferences } : {}),
      });
      if (!shortIntro.trim()) setShortIntro(localSummary);
      setMode(targetMode);
      return;
    }

    setBusy(true);
    try {
      const res = await authFetch('/candidates/cv/generate', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setGeneratedDoc(res.cv);
      if (res.cv?.professionalSummary && !shortIntro.trim()) {
        setShortIntro(res.cv.professionalSummary);
      }
      setMode(targetMode);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveCvToProfile() {
    setError('');
    setStatusMsg('');
    if (!getStoredToken()) {
      setError('Sign in with OTP first to save this generated CV to your candidate profile.');
      return;
    }
    if (!generatedDoc) return;
    setBusy(true);
    try {
      const saved = await authFetch('/candidates/cv/save', {
        method: 'POST',
        body: JSON.stringify({
          templateKey,
          title: `${generatedDoc.header?.title || 'Professional'} CV`,
          summaryText: generatedDoc.professionalSummary,
          cvPayload: { ...generatedDoc, templateKey },
          careerPreferences: {
            preferredRole,
            preferredIndustry,
            expectedSalary: expectedSalary ? Number(expectedSalary) : null,
            preferredLocation,
            employmentType,
            joiningAvailability,
          },
          includePreferencesInExport,
        }),
      });
      setStatusMsg(`Saved as active CV version v${saved.version} to your SABKA profile!`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container" style={{ paddingTop: 32 }}>
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
        <div>
          <span className="badge" style={{ marginBottom: 8 }}>
            <Sparkles size={13} /> SABKA AI Resume Studio
          </span>
          <h1 style={{ margin: 0, fontSize: 28 }}>6-Step AI CV Builder &amp; Extractor</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 14 }}>
            Upload an existing resume or build an ATS-friendly CV step by step with AI writing help and zero fabricated claims.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn ${mode === 'builder' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setMode('builder')}
          >
            <Sparkles size={15} /> Build With AI
          </button>
          <button
            type="button"
            className={`btn ${mode === 'upload' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setMode('upload')}
          >
            <Upload size={15} /> Upload &amp; Extract CV
          </button>
          <button
            type="button"
            className={`btn ${mode === 'preview' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => runGenerateCv('preview')}
          >
            <FileText size={15} /> Preview &amp; Export PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="no-print" style={{ background: '#fee2e2', color: '#b91c1c', padding: 12, borderRadius: 12, marginBottom: 16, fontSize: 13.5 }}>
          {error} {!hasToken && <Link href="/login" style={{ textDecoration: 'underline', marginLeft: 8 }}>Sign In Now</Link>}
        </div>
      )}

      {statusMsg && (
        <div className="no-print" style={{ background: '#dcfce7', color: '#166534', padding: 12, borderRadius: 12, marginBottom: 16, fontSize: 13.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span>{statusMsg}</span>
          <Link href="/candidate" style={{ fontWeight: 700, textDecoration: 'underline' }}>Go to Candidate Portal →</Link>
        </div>
      )}

      {/* MODE 1: UPLOAD & CHECK EXISTING CV DOCUMENT (§3.3) */}
      {mode === 'upload' && (
        <section className="portal-grid">
          <div style={{ display: 'grid', gap: 18 }}>
            <form onSubmit={runParseCv} className="card" style={{ display: 'grid', gap: 14 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Upload &amp; Check CV Document</h2>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
                Select a resume file (PDF, DOC, DOCX, TXT) to automatically inspect the document, run ATS verification checks, and preview its extracted content.
              </p>
              <input className="input" type="file" accept=".pdf,.doc,.docx,.txt" onChange={handleFileSelect} />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 200 }}
                  placeholder="Document filename (e.g. Nithin_Resume.pdf)"
                  value={uploadFilename}
                  onChange={(e) => setUploadFilename(e.target.value)}
                />
                {uploadFileSizeKb ? (
                  <span className="badge">{uploadFileSizeKb} KB</span>
                ) : null}
              </div>
              <textarea
                className="textarea"
                rows={7}
                placeholder="Extracted document text will appear here automatically after file upload — or paste CV text directly..."
                value={rawCvText}
                onChange={(e) => setRawCvText(e.target.value)}
              />
              <button className="btn btn-primary" type="submit" disabled={parsing}>
                <Upload size={15} /> {parsing ? 'Checking & Extracting Document...' : 'Check & Extract CV Document'}
              </button>
            </form>

            {(uploadPreviewUrl || parseResult?.extracted?.extractedText) && (
              <div className="card" style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <Eye size={16} color="var(--primary)" /> Uploaded Document Preview
                  </h3>
                  <span className="badge">
                    {parseResult?.documentCheck?.format || (uploadPreviewUrl ? 'PDF' : 'DOC')}
                    {parseResult?.documentCheck?.pageCount ? ` · ${parseResult.documentCheck.pageCount} Page(s)` : ''}
                  </span>
                </div>

                {uploadPreviewUrl ? (
                  <iframe
                    src={uploadPreviewUrl}
                    title={uploadFilename || 'Uploaded CV Preview'}
                    style={{
                      width: '100%',
                      height: 440,
                      border: '2px solid var(--border-card)',
                      borderRadius: 2,
                      background: '#ffffff',
                    }}
                  />
                ) : (
                  <pre
                    style={{
                      margin: 0,
                      padding: 14,
                      maxHeight: 340,
                      overflowY: 'auto',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      fontSize: 12.5,
                      lineHeight: 1.55,
                      background: 'var(--bg)',
                      border: '2px solid var(--border-card)',
                      borderRadius: 2,
                    }}
                  >
                    {parseResult?.extracted?.extractedText || rawCvText}
                  </pre>
                )}
              </div>
            )}
          </div>

          <div className="card" style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <FileCheck2 size={17} color="var(--primary)" /> Document Check &amp; Extraction
              </h3>
              {parseResult?.documentCheck && (
                <span className="salary-pill">
                  ATS Check: {parseResult.documentCheck.atsScore ?? 0}%
                </span>
              )}
            </div>

            {parsing ? (
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14 }}>
                Inspecting uploaded CV structure, contact details, education, and skills...
              </p>
            ) : !parseResult ? (
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14 }}>
                Upload a PDF, DOCX, DOC, or TXT resume on the left to run automated document verification and inspect extracted CV fields.
              </p>
            ) : (
              <>
                {parseResult.documentCheck && (
                  <div style={{ display: 'grid', gap: 10, padding: 12, borderRadius: 2, background: 'var(--surface-subtle)', border: '2px solid var(--border-card)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <strong style={{ fontSize: 13.5 }}>
                        {parseResult.documentCheck.isResumeLikely
                          ? 'Verified Resume Document'
                          : parseResult.documentCheck.isValidDocument
                            ? 'Readable Document — Incomplete CV Sections'
                            : 'Unreadable / Scanned Document'}
                      </strong>
                      <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {parseResult.documentCheck.wordCount || 0} words · {parseResult.documentCheck.pageCount || 1} page(s)
                      </span>
                    </div>
                    <div className="progress-track-light">
                      <div className="progress-fill-light" style={{ width: `${parseResult.documentCheck.atsScore ?? 0}%` }} />
                    </div>
                    <div style={{ display: 'grid', gap: 6 }}>
                      {(parseResult.documentCheck.checks || []).map((chk: any) => (
                        <div
                          key={chk.key}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 8,
                            fontSize: 12.5,
                            padding: '6px 8px',
                            borderRadius: 2,
                            background: 'var(--surface)',
                            border: '1.5px solid var(--border)',
                          }}
                        >
                          {chk.status === 'pass' ? (
                            <CheckCircle2 size={15} color="#16a34a" style={{ flexShrink: 0, marginTop: 1 }} />
                          ) : chk.status === 'warn' ? (
                            <AlertTriangle size={15} color="#d97706" style={{ flexShrink: 0, marginTop: 1 }} />
                          ) : (
                            <AlertCircle size={15} color="#dc2626" style={{ flexShrink: 0, marginTop: 1 }} />
                          )}
                          <div>
                            <strong style={{ display: 'block', fontSize: 12.5 }}>{chk.label}</strong>
                            <span style={{ color: 'var(--muted)' }}>{chk.detail}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                    {(parseResult.documentCheck.warnings || []).length > 0 && (
                      <div style={{ background: '#fef3c7', color: '#92400e', padding: 10, borderRadius: 2, fontSize: 12.5, fontWeight: 600 }}>
                        {parseResult.documentCheck.warnings.join(' ')}
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span className="badge">Name: {parseResult.extracted?.fullName || 'Not detected'}</span>
                  <span className="badge">Email: {parseResult.extracted?.email || 'Not detected'}</span>
                  <span className="badge">Mobile: {parseResult.extracted?.mobile || 'Not detected'}</span>
                  {parseResult.extracted?.location ? (
                    <span className="badge">Location: {parseResult.extracted.location}</span>
                  ) : null}
                </div>

                {(parseResult.extracted?.educations || []).length > 0 && (
                  <div>
                    <strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>Detected Qualifications</strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {parseResult.extracted.educations.map((ed: string) => (
                        <span key={ed} className="badge">{ed}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>Extracted Skills</strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(parseResult.extracted?.skills || []).length > 0 ? (
                      parseResult.extracted.skills.map((s: string) => (
                        <span key={s} className="badge">{s}</span>
                      ))
                    ) : (
                      <span style={{ fontSize: 13, color: 'var(--muted)' }}>No standard skills detected</span>
                    )}
                  </div>
                </div>

                {parseResult.flaggedForReview?.length > 0 && (
                  <div style={{ background: '#fef3c7', color: '#92400e', padding: 12, borderRadius: 2, fontSize: 13 }}>
                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <AlertCircle size={14} /> Flagged for Manual Review:
                    </strong>{' '}
                    {parseResult.flaggedForReview.join(', ')}
                  </div>
                )}
                <button type="button" className="btn btn-primary" onClick={applyExtractedToBuilder}>
                  Review &amp; Load Into 6-Step Builder <ArrowRight size={15} />
                </button>
              </>
            )}
          </div>
        </section>
      )}

      {/* MODE 2: 6-STEP GUIDED AI CV BUILDER (§3.4) */}
      {mode === 'builder' && (
        <section className="card" style={{ padding: 28, display: 'grid', gap: 20 }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, color: 'var(--muted)', marginBottom: 8 }}>
              <span>Step {step} of 6</span>
              <span>{Math.round((step / 6) * 100)}% Completed</span>
            </div>
            <div className="progress-track-light" style={{ marginBottom: 14 }}>
              <div className="progress-fill-light" style={{ width: `${(step / 6) * 100}%` }} />
            </div>
            <div className="stepper-pills">
              {STEPS.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  className={`step-pill ${step === idx + 1 ? 'active' : step > idx + 1 ? 'done' : ''}`}
                  onClick={() => setStep(idx + 1)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {step === 1 && (
            <div style={{ display: 'grid', gap: 14 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Tell Us About Yourself</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <input className="input" placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                <input className="input" placeholder="Professional Title / Desired Job Role *" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <input className="input" placeholder="Current City / District" value={currentLocation} onChange={(e) => setCurrentLocation(e.target.value)} />
              <textarea
                className="textarea"
                rows={3}
                placeholder="Short introduction (up to 300 characters)..."
                value={shortIntro}
                maxLength={300}
                onChange={(e) => setShortIntro(e.target.value)}
              />
              <textarea
                className="textarea"
                rows={2}
                placeholder="Career Objective (what role/growth you seek)..."
                value={careerObjective}
                maxLength={200}
                onChange={(e) => setCareerObjective(e.target.value)}
              />
              <div>
                <button type="button" className="btn btn-outline" onClick={() => runGenerateCv('builder')} disabled={busy}>
                  <Sparkles size={14} color="#632e75" /> {busy ? 'Writing Summary...' : 'AI Writing Assistant: Draft Intro From Profile'}
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: 20 }}>Educational Background</h2>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setEducations([...educations, { qualification: '', degree: '', institution: '', completionYear: '', grade: '' }])}
                >
                  <Plus size={14} /> Add Another Education
                </button>
              </div>
              {educations.map((ed, idx) => (
                <div key={idx} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, display: 'grid', gap: 10 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <input
                      className="input"
                      placeholder="Highest Qualification (e.g. Graduate, Diploma)"
                      value={ed.qualification}
                      onChange={(e) => {
                        const copy = [...educations];
                        copy[idx].qualification = e.target.value;
                        setEducations(copy);
                      }}
                    />
                    <input
                      className="input"
                      placeholder="Course / Degree Name"
                      value={ed.degree}
                      onChange={(e) => {
                        const copy = [...educations];
                        copy[idx].degree = e.target.value;
                        setEducations(copy);
                      }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.7fr 0.7fr auto', gap: 10 }}>
                    <input
                      className="input"
                      placeholder="Institution / University"
                      value={ed.institution}
                      onChange={(e) => {
                        const copy = [...educations];
                        copy[idx].institution = e.target.value;
                        setEducations(copy);
                      }}
                    />
                    <input
                      className="input"
                      placeholder="Year"
                      value={ed.completionYear}
                      onChange={(e) => {
                        const copy = [...educations];
                        copy[idx].completionYear = e.target.value;
                        setEducations(copy);
                      }}
                    />
                    <input
                      className="input"
                      placeholder="Grade / %"
                      value={ed.grade}
                      onChange={(e) => {
                        const copy = [...educations];
                        copy[idx].grade = e.target.value;
                        setEducations(copy);
                      }}
                    />
                    {educations.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setEducations(educations.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {step === 3 && (
            <div style={{ display: 'grid', gap: 14 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Work Experience &amp; Internships</h2>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn ${isFresher ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setIsFresher(true)}
                >
                  I&apos;m a Fresher (Highlight Internships / Training)
                </button>
                <button
                  type="button"
                  className={`btn ${!isFresher ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setIsFresher(false)}
                >
                  I&apos;m an Experienced Professional
                </button>
              </div>
              {experiences.map((ex, idx) => (
                <div key={idx} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, display: 'grid', gap: 10 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                    <input
                      className="input"
                      placeholder={isFresher ? 'Organization / Training Center' : 'Company / Employer Name'}
                      value={ex.employer}
                      onChange={(e) => {
                        const copy = [...experiences];
                        copy[idx].employer = e.target.value;
                        setExperiences(copy);
                      }}
                    />
                    <input
                      className="input"
                      placeholder="Role / Designation"
                      value={ex.designation}
                      onChange={(e) => {
                        const copy = [...experiences];
                        copy[idx].designation = e.target.value;
                        setExperiences(copy);
                      }}
                    />
                    <input
                      className="input"
                      placeholder="Duration (e.g. 2024–2026)"
                      value={ex.dates}
                      onChange={(e) => {
                        const copy = [...experiences];
                        copy[idx].dates = e.target.value;
                        setExperiences(copy);
                      }}
                    />
                  </div>
                  <textarea
                    className="textarea"
                    rows={2}
                    placeholder="Key responsibilities & achievements..."
                    value={ex.achievements}
                    onChange={(e) => {
                      const copy = [...experiences];
                      copy[idx].achievements = e.target.value;
                      setExperiences(copy);
                    }}
                  />
                </div>
              ))}
              <div>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setExperiences([...experiences, { employer: '', designation: '', dates: '', achievements: '', isInternship: isFresher }])}
                >
                  <Plus size={14} /> Add Experience Entry
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div style={{ display: 'grid', gap: 16 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Skills, Tools, Languages &amp; Certifications</h2>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Technical Skills</label>
                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                  <input className="input" style={{ flex: 1 }} placeholder="Add skill (e.g. React, Tally, Excel)" value={skillInput} onChange={(e) => setSkillInput(e.target.value)} />
                  <button type="button" className="btn btn-outline" onClick={() => addTag(skillInput, technicalSkills, setTechnicalSkills, () => setSkillInput(''))}>Add</button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  {technicalSkills.map((t) => (
                    <button key={t} type="button" className="badge" onClick={() => setTechnicalSkills(technicalSkills.filter((x) => x !== t))}>
                      {t} ×
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>Soft Skills</label>
                  <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                    <input className="input" style={{ flex: 1 }} placeholder="Add soft skill" value={softSkillInput} onChange={(e) => setSoftSkillInput(e.target.value)} />
                    <button type="button" className="btn btn-outline" onClick={() => addTag(softSkillInput, softSkills, setSoftSkills, () => setSoftSkillInput(''))}>Add</button>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {softSkills.map((t) => (
                      <button key={t} type="button" className="badge" onClick={() => setSoftSkills(softSkills.filter((x) => x !== t))}>{t} ×</button>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>Software / Tools</label>
                  <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                    <input className="input" style={{ flex: 1 }} placeholder="Add software / tool" value={toolInput} onChange={(e) => setToolInput(e.target.value)} />
                    <button type="button" className="btn btn-outline" onClick={() => addTag(toolInput, tools, setTools, () => setToolInput(''))}>Add</button>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {tools.map((t) => (
                      <button key={t} type="button" className="badge" onClick={() => setTools(tools.filter((x) => x !== t))}>{t} ×</button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Languages Known</label>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  {['English', 'Malayalam', 'Hindi', 'Tamil', 'Kannada'].map((lang) => (
                    <label key={lang} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={languages.includes(lang)}
                        onChange={(e) =>
                          setLanguages(e.target.checked ? [...languages, lang] : languages.filter((l) => l !== lang))
                        }
                      />
                      {lang}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Certifications</label>
                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                  <input className="input" style={{ flex: 1 }} placeholder="e.g. Google UX Certificate, AWS Cloud" value={certInput} onChange={(e) => setCertInput(e.target.value)} />
                  <button type="button" className="btn btn-outline" onClick={() => addTag(certInput, certifications, setCertifications, () => setCertInput(''))}>Add</button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  {certifications.map((c) => (
                    <button key={c} type="button" className="badge" onClick={() => setCertifications(certifications.filter((x) => x !== c))}>{c} ×</button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <h2 style={{ margin: 0, fontSize: 20 }}>Projects &amp; Achievements</h2>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                  <input type="checkbox" checked={skipProjects} onChange={(e) => setSkipProjects(e.target.checked)} />
                  Skip projects for now
                </label>
              </div>
              {!skipProjects && (
                <>
                  {projects.map((p, idx) => (
                    <div key={idx} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, display: 'grid', gap: 10 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <input
                          className="input"
                          placeholder="Project / Activity Title"
                          value={p.title}
                          onChange={(e) => {
                            const copy = [...projects];
                            copy[idx].title = e.target.value;
                            setProjects(copy);
                          }}
                        />
                        <input
                          className="input"
                          placeholder="Your Role"
                          value={p.role}
                          onChange={(e) => {
                            const copy = [...projects];
                            copy[idx].role = e.target.value;
                            setProjects(copy);
                          }}
                        />
                      </div>
                      <textarea
                        className="textarea"
                        rows={2}
                        placeholder="Project description & measurable outcome..."
                        value={p.description}
                        onChange={(e) => {
                          const copy = [...projects];
                          copy[idx].description = e.target.value;
                          setProjects(copy);
                        }}
                      />
                      <input
                        className="input"
                        placeholder="Achievements / Awards (optional)"
                        value={p.awards}
                        onChange={(e) => {
                          const copy = [...projects];
                          copy[idx].awards = e.target.value;
                          setProjects(copy);
                        }}
                      />
                    </div>
                  ))}
                  <div>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setProjects([...projects, { title: '', role: '', description: '', awards: '' }])}
                    >
                      <Plus size={14} /> Add Another Project
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {step === 6 && (
            <div style={{ display: 'grid', gap: 14 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Career Preferences &amp; Privacy</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <input className="input" placeholder="Preferred Job Role" value={preferredRole} onChange={(e) => setPreferredRole(e.target.value)} />
                <input className="input" placeholder="Preferred Industry" value={preferredIndustry} onChange={(e) => setPreferredIndustry(e.target.value)} />
                <input className="input" type="number" placeholder="Expected Annual Salary (₹)" value={expectedSalary} onChange={(e) => setExpectedSalary(e.target.value)} />
                <input className="input" placeholder="Preferred Job Location" value={preferredLocation} onChange={(e) => setPreferredLocation(e.target.value)} />
                <select className="select" value={employmentType} onChange={(e) => setEmploymentType(e.target.value)}>
                  <option value="full_time">Full-time</option>
                  <option value="part_time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="internship">Internship</option>
                  <option value="remote">Remote</option>
                </select>
                <select className="select" value={joiningAvailability} onChange={(e) => setJoiningAvailability(e.target.value)}>
                  <option value="Immediate">Immediate Joining</option>
                  <option value="15 Days">Within 15 Days</option>
                  <option value="30 Days">Within 30 Days</option>
                  <option value="60 Days">Within 60 Days</option>
                </select>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--muted)', cursor: 'pointer', background: 'var(--surface-muted)', padding: '10px 12px', borderRadius: 10 }}>
                <input
                  type="checkbox"
                  checked={includePreferencesInExport}
                  onChange={(e) => setIncludePreferencesInExport(e.target.checked)}
                />
                <span>
                  Include career preferences inside exported CV (unchecked by default so salary &amp; matching preferences stay private for SABKA AI recommendations only)
                </span>
              </label>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <button
              type="button"
              className="btn btn-outline"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              <ArrowLeft size={15} /> Back
            </button>
            {step < 6 ? (
              <button type="button" className="btn btn-primary" onClick={() => setStep((s) => Math.min(6, s + 1))}>
                Next Step <ArrowRight size={15} />
              </button>
            ) : (
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => runGenerateCv('preview')}>
                <Sparkles size={15} /> {busy ? 'Generating...' : 'Generate My CV'}
              </button>
            )}
          </div>
        </section>
      )}

      {/* MODE 3: TEMPLATE SELECTION, PREVIEW & DOWNLOAD PDF (Page 20) */}
      {mode === 'preview' && generatedDoc && (
        <section style={{ display: 'grid', gap: 18 }}>
          <div className="no-print card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  className={`btn ${templateKey === tpl.key ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setTemplateKey(tpl.key)}
                  title={tpl.desc}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-outline" onClick={() => setMode('builder')}>
                Edit Sections
              </button>
              <button type="button" className="btn btn-outline" onClick={saveCvToProfile} disabled={busy}>
                <Save size={15} /> {busy ? 'Saving...' : 'Save to Profile'}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Download size={15} /> Download / Print PDF
              </button>
            </div>
          </div>

          <article className={`cv-sheet tpl-${templateKey}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 26 }}>{generatedDoc.header?.fullName || 'Candidate'}</h2>
                <div style={{ color: '#632e75', fontWeight: 700, fontSize: 15, marginTop: 4 }}>
                  {generatedDoc.header?.title || 'Professional'}
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 13.5, color: 'var(--muted)' }}>
                <div>{generatedDoc.header?.location || 'India'}</div>
                {sessionUser?.mobile && <div>+91 {sessionUser.mobile}</div>}
                {sessionUser?.email && <div>{sessionUser.email}</div>}
              </div>
            </div>

            {generatedDoc.professionalSummary && (
              <div style={{ marginTop: 18 }}>
                <h4 style={{ margin: '0 0 6px', textTransform: 'uppercase', fontSize: 12, color: 'var(--muted)' }}>
                  Professional Summary
                </h4>
                <p style={{ margin: 0, lineHeight: 1.65, fontSize: 14.5 }}>{generatedDoc.professionalSummary}</p>
              </div>
            )}

            {(generatedDoc.workExperience || []).length > 0 && (
              <div style={{ marginTop: 18 }}>
                <h4 style={{ margin: '0 0 8px', textTransform: 'uppercase', fontSize: 12, color: 'var(--muted)' }}>
                  Work Experience
                </h4>
                <div style={{ display: 'grid', gap: 10 }}>
                  {generatedDoc.workExperience.map((ex: any, idx: number) => (
                    <div key={idx}>
                      <strong>{ex.designation || 'Role'}</strong> · {ex.employer || 'Organization'}{' '}
                      {ex.dates && <span style={{ color: 'var(--muted)', fontSize: 13 }}>({ex.dates})</span>}
                      {ex.achievements && <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#334155' }}>{ex.achievements}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(generatedDoc.education || []).length > 0 && (
              <div style={{ marginTop: 18 }}>
                <h4 style={{ margin: '0 0 8px', textTransform: 'uppercase', fontSize: 12, color: 'var(--muted)' }}>
                  Education
                </h4>
                <div style={{ display: 'grid', gap: 8 }}>
                  {generatedDoc.education.map((ed: any, idx: number) => (
                    <div key={idx} style={{ fontSize: 14 }}>
                      <strong>{ed.degree || ed.qualification}</strong> — {ed.institution}{' '}
                      <span style={{ color: 'var(--muted)' }}>
                        {[ed.completionYear, ed.grade].filter(Boolean).join(' · ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ marginTop: 18 }}>
              <h4 style={{ margin: '0 0 8px', textTransform: 'uppercase', fontSize: 12, color: 'var(--muted)' }}>
                Skills &amp; Languages
              </h4>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {[...(generatedDoc.skills?.technical || []), ...(generatedDoc.skills?.tools || []), ...(generatedDoc.skills?.soft || [])].map((s: string) => (
                  <span key={s} className="badge">{s}</span>
                ))}
                {(generatedDoc.skills?.languages || []).map((l: string) => (
                  <span key={l} className="badge" style={{ background: 'var(--teal-soft)', color: '#0f766e' }}>
                    {l}
                  </span>
                ))}
              </div>
            </div>

            {(generatedDoc.projects || []).length > 0 && (
              <div style={{ marginTop: 18 }}>
                <h4 style={{ margin: '0 0 8px', textTransform: 'uppercase', fontSize: 12, color: 'var(--muted)' }}>
                  Projects &amp; Achievements
                </h4>
                <div style={{ display: 'grid', gap: 8 }}>
                  {generatedDoc.projects.map((p: any, idx: number) => (
                    <div key={idx}>
                      <strong>{p.title}</strong> {p.role && <span>({p.role})</span>}
                      {p.description && <p style={{ margin: '3px 0 0', fontSize: 13.5, color: '#334155' }}>{p.description}</p>}
                      {p.awards && <div style={{ fontSize: 12.5, color: '#632e75', fontWeight: 600 }}>Award: {p.awards}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {generatedDoc.careerPreferences && (
              <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: 13, color: 'var(--muted)' }}>
                <CheckCircle2 size={13} /> Career Preferences: {generatedDoc.careerPreferences.preferredRole || 'Open'} ·{' '}
                {generatedDoc.careerPreferences.preferredLocation || 'Flexible'} · {generatedDoc.careerPreferences.employmentType}
              </div>
            )}
          </article>
        </section>
      )}
    </main>
  );
}
