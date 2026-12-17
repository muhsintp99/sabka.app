import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Briefcase,
  CheckCircle2,
  Copy,
  Cpu,
  ExternalLink,
  Eye,
  Layers,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../api';
import { ConfirmActionModal, ConfirmState } from './ConfirmActionModal';

export interface HardRulesForm {
  enforce_mandatory_skills: boolean;
  enforce_licenses: boolean;
  enforce_salary_cap: boolean;
  min_match_threshold: number;
  auto_reject_below_threshold: boolean;
}

export interface MatchingRuleForm {
  versionName: string;
  skills: number;
  experience: number;
  qualifications: number;
  location: number;
  salary: number;
  preferences: number;
  hardRules: HardRulesForm;
}

interface MatchingPageProps {
  matchingRules: {
    extensionTableReady?: boolean;
    versions?: any[];
    aiService?: {
      connected?: boolean;
      url?: string;
      latencyMs?: number;
      status?: string;
      service?: string;
      version?: string;
      endpoints?: string[];
      factors?: string[];
      supportsHardRules?: boolean;
      error?: string;
    };
    sampleJobs?: {
      id: number;
      job_role: string;
      vacancy_location_name?: string;
      annual_salary?: number;
      company_name?: string;
    }[];
    poolStats?: {
      activeCandidates?: number;
      activeJobs?: number;
    };
  };
  ruleForm: MatchingRuleForm;
  onChangeForm: (next: MatchingRuleForm) => void;
  onSaveRule: (form: MatchingRuleForm) => Promise<void>;
  onActivateRule: (id: number, versionName: string) => Promise<void>;
  onDeleteRule: (id: number, versionName: string) => Promise<void>;
}

const DEFAULT_HARD_RULES: HardRulesForm = {
  enforce_mandatory_skills: true,
  enforce_licenses: true,
  enforce_salary_cap: false,
  min_match_threshold: 0,
  auto_reject_below_threshold: false,
};

const WEIGHT_PRESETS: { label: string; weights: Omit<MatchingRuleForm, 'versionName' | 'hardRules'> }[] = [
  {
    label: 'Balanced Default',
    weights: { skills: 35, experience: 20, qualifications: 15, location: 10, salary: 10, preferences: 10 },
  },
  {
    label: 'Skills Priority',
    weights: { skills: 50, experience: 20, qualifications: 10, location: 8, salary: 7, preferences: 5 },
  },
  {
    label: 'Fresher & Qual',
    weights: { skills: 25, experience: 10, qualifications: 25, location: 15, salary: 10, preferences: 15 },
  },
  {
    label: 'Local Logistics',
    weights: { skills: 25, experience: 15, qualifications: 10, location: 30, salary: 12, preferences: 8 },
  },
];

function formatDate(d?: string | null) {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleString([], { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function bandBadgeCls(band?: string) {
  if (band === 'excellent' || band === 'strong') return 'badge badge-active';
  if (band === 'moderate') return 'badge badge-pending';
  return 'badge badge-danger';
}

export function MatchingPage({
  matchingRules,
  ruleForm,
  onChangeForm,
  onSaveRule,
  onActivateRule,
  onDeleteRule,
}: MatchingPageProps) {
  const navigate = useNavigate();

  const versions = matchingRules?.versions || [];
  const activeRule = versions.find((v) => v.is_active) || versions[0];
  const aiService = matchingRules?.aiService;
  const sampleJobs = matchingRules?.sampleJobs || [];
  const poolStats = matchingRules?.poolStats;

  const [simJobId, setSimJobId] = useState<string>(() => (sampleJobs[0]?.id ? String(sampleJobs[0].id) : ''));
  const [simLimit, setSimLimit] = useState<number>(8);
  const [simUseDraft, setSimUseDraft] = useState<boolean>(true);
  const [simLoading, setSimLoading] = useState<boolean>(false);
  const [simError, setSimError] = useState<string>('');
  const [simResult, setSimResult] = useState<any>(null);

  const [viewRule, setViewRule] = useState<any | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  useEffect(() => {
    if (!simJobId && sampleJobs.length > 0) {
      setSimJobId(String(sampleJobs[0].id));
    }
  }, [sampleJobs, simJobId]);

  const weightSum =
    Number(ruleForm.skills) +
    Number(ruleForm.experience) +
    Number(ruleForm.qualifications) +
    Number(ruleForm.location) +
    Number(ruleForm.salary) +
    Number(ruleForm.preferences);

  const delta = 100 - weightSum;

  const factors = [
    { key: 'skills' as const, short: 'K', label: 'Skills Match (K)', value: ruleForm.skills, color: '#632e75' },
    { key: 'experience' as const, short: 'E', label: 'Relevant Experience (E)', value: ruleForm.experience, color: '#30829b' },
    { key: 'qualifications' as const, short: 'Q', label: 'Qualifications (Q)', value: ruleForm.qualifications, color: '#8b5cf6' },
    { key: 'location' as const, short: 'L', label: 'Location & Mode (L)', value: ruleForm.location, color: '#14b8a6' },
    { key: 'salary' as const, short: 'P', label: 'Salary Compatibility (P)', value: ruleForm.salary, color: '#f59e0b' },
    { key: 'preferences' as const, short: 'R', label: 'Career Preferences (R)', value: ruleForm.preferences, color: '#ec4899' },
  ];

  function loadActiveIntoEditor() {
    if (!activeRule) return;
    onChangeForm({
      versionName: `${activeRule.version_name}-v2`.slice(0, 64),
      skills: Number(activeRule.weight_skills ?? 35),
      experience: Number(activeRule.weight_experience ?? 20),
      qualifications: Number(activeRule.weight_qualifications ?? 15),
      location: Number(activeRule.weight_location ?? 10),
      salary: Number(activeRule.weight_salary ?? 10),
      preferences: Number(activeRule.weight_preferences ?? 10),
      hardRules: {
        ...DEFAULT_HARD_RULES,
        ...(activeRule.hardRules || {}),
      },
    });
  }

  function applyPreset(preset: Omit<MatchingRuleForm, 'versionName' | 'hardRules'>) {
    onChangeForm({
      ...ruleForm,
      ...preset,
    });
  }

  function handleRequestSave(e: FormEvent) {
    e.preventDefault();
    if (weightSum !== 100 || !ruleForm.versionName.trim()) return;
    setConfirmError('');
    setConfirmState({
      badge: 'PUBLISH SCORING RULE',
      title: `Publish & Activate "${ruleForm.versionName.trim()}"?`,
      description: `This publishes the new 6-factor weights (${ruleForm.skills}K / ${ruleForm.experience}E / ${ruleForm.qualifications}Q / ${ruleForm.location}L / ${ruleForm.salary}P / ${ruleForm.preferences}R) and sets it as the live production rule used by the Python AI engine.`,
      confirmLabel: 'Publish & Activate',
      tone: 'success',
      withReason: false,
      onConfirm: async () => {
        await onSaveRule(ruleForm);
      },
    });
  }

  function askActivateVersion(v: any) {
    setConfirmError('');
    setConfirmState({
      badge: 'ACTIVATE RULE VERSION',
      title: `Switch active rule to "${v.version_name}"?`,
      description: `Live matchmaking scores across the platform will immediately switch to rule #${v.id} ("${v.version_name}").`,
      confirmLabel: 'Confirm Activate',
      tone: 'success',
      withReason: false,
      onConfirm: async () => {
        await onActivateRule(v.id, v.version_name);
      },
    });
  }

  function askDeleteVersion(v: any) {
    setConfirmError('');
    setConfirmState({
      badge: 'DELETE RULE VERSION',
      title: `Delete archived rule "${v.version_name}"?`,
      description: `Removes rule version #${v.id} ("${v.version_name}") from versioned history. Active rules cannot be deleted.`,
      confirmLabel: 'Confirm Delete',
      tone: 'danger',
      withReason: false,
      onConfirm: async () => {
        await onDeleteRule(v.id, v.version_name);
      },
    });
  }

  async function runConfirmed(reason?: string) {
    if (!confirmState) return;
    setConfirmBusy(true);
    setConfirmError('');
    try {
      await confirmState.onConfirm(reason);
      setConfirmState(null);
    } catch (err: any) {
      setConfirmError(err?.message || 'Action failed');
    } finally {
      setConfirmBusy(false);
    }
  }

  async function runSimulation(e?: FormEvent) {
    if (e) e.preventDefault();
    const numericId = Number(simJobId);
    if (!numericId || Number.isNaN(numericId)) {
      setSimError('Enter or select a valid numeric Job ID.');
      return;
    }
    setSimLoading(true);
    setSimError('');
    try {
      const data = await apiFetch('/admin/matching/simulate', {
        method: 'POST',
        body: JSON.stringify({
          jobId: numericId,
          limit: simLimit,
          useDraft: simUseDraft,
          weights: simUseDraft
            ? {
                version: `${ruleForm.versionName || 'draft'} (Simulator)`,
                skills: ruleForm.skills,
                experience: ruleForm.experience,
                qualifications: ruleForm.qualifications,
                location: ruleForm.location,
                salary: ruleForm.salary,
                preferences: ruleForm.preferences,
              }
            : undefined,
          hardRules: simUseDraft ? ruleForm.hardRules : undefined,
        }),
      });
      setSimResult(data);
    } catch (err: any) {
      setSimError(err?.message || 'AI Matchmaking simulation failed');
    } finally {
      setSimLoading(false);
    }
  }

  const activeFormulaText = activeRule
    ? `S = (${activeRule.weight_skills}K + ${activeRule.weight_experience}E + ${activeRule.weight_qualifications}Q + ${activeRule.weight_location}L + ${activeRule.weight_salary}P + ${activeRule.weight_preferences}R) / 100`
    : 'S = (35K + 20E + 15Q + 10L + 10P + 10R) / 100';

  const activeHardRulesCount = activeRule?.hardRules
    ? [
        activeRule.hardRules.enforce_mandatory_skills,
        activeRule.hardRules.enforce_licenses,
        activeRule.hardRules.enforce_salary_cap,
        Number(activeRule.hardRules.min_match_threshold || 0) > 0,
      ].filter(Boolean).length
    : 2;

  return (
    <div className="inspect-page">
      {/* Header Card */}
      <section className="page-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="stepper-icon" style={{ width: 36, height: 36 }}>
              <Sliders size={17} />
            </span>
            <h1 className="page-header-title">AI Matchmaking Governance</h1>
            <span className={aiService?.connected ? 'badge badge-active' : 'badge badge-danger'}>
              <span className="status-dot-sm" />
              {aiService?.connected
                ? `AI Service Online (${aiService.latencyMs ?? 0}ms · v${aiService.version || '1.0'})`
                : 'AI Service Offline'}
            </span>
            {activeRule && (
              <span className="badge badge-indigo">Active: {activeRule.version_name}</span>
            )}
          </div>
          <p className="page-header-sub">
            Live scoring formula: <code>{activeFormulaText}</code>
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-outline btn-sm" onClick={loadActiveIntoEditor} disabled={!activeRule}>
            <RotateCcw size={13} /> Clone Active Into Draft
          </button>
        </div>
      </section>

      {/* Summary KPI Strip */}
      <section className="inspect-kpi-grid">
        <div className="inspect-kpi-card">
          <span className="stepper-icon">
            <Cpu size={16} />
          </span>
          <div className="inspect-kpi-body">
            <div className="inspect-kpi-label">Python AI Engine</div>
            <div className="inspect-kpi-val">
              {aiService?.connected ? `Online (${aiService.latencyMs ?? 0}ms)` : 'Offline'}
            </div>
            <div className="inspect-kpi-sub">
              {aiService?.url || 'http://127.0.0.1:4041'} · v{aiService?.version || '1.0'}
            </div>
          </div>
        </div>

        <div className="inspect-kpi-card">
          <span className="stepper-icon">
            <ShieldCheck size={16} />
          </span>
          <div className="inspect-kpi-body">
            <div className="inspect-kpi-label">Active Rule Version</div>
            <div className="inspect-kpi-val">{activeRule?.version_name || 'v1.0-default'}</div>
            <div className="inspect-kpi-sub">{activeHardRulesCount} hard eligibility gates enabled</div>
          </div>
        </div>

        <div className="inspect-kpi-card">
          <span className="stepper-icon">
            <Layers size={16} />
          </span>
          <div className="inspect-kpi-body">
            <div className="inspect-kpi-label">Saved Rule Versions</div>
            <div className="inspect-kpi-val">{versions.length}</div>
            <div className="inspect-kpi-sub">
              {matchingRules.extensionTableReady ? 'MySQL rule store active' : 'Fallback mode'}
            </div>
          </div>
        </div>

        <div className="inspect-kpi-card">
          <span className="stepper-icon">
            <Users size={16} />
          </span>
          <div className="inspect-kpi-body">
            <div className="inspect-kpi-label">Live Match Pool</div>
            <div className="inspect-kpi-val">
              {Number(poolStats?.activeCandidates ?? 0).toLocaleString()} Candidates
            </div>
            <div className="inspect-kpi-sub">
              Across {Number(poolStats?.activeJobs ?? 0).toLocaleString()} active jobs
            </div>
          </div>
        </div>
      </section>

      {/* Main Governance Grid */}
      <div className="inspect-columns">
        {/* Left Column: Live Weight Distribution & AI Engine Diagnostics */}
        <div className="inspect-col-stack">
          <section className="card">
            <div className="inspect-section-head">
              <div className="inspect-section-title">
                <span className="stepper-icon" style={{ width: 32, height: 32 }}>
                  <Sparkles size={15} />
                </span>
                <h3>Draft Weight Distribution</h3>
              </div>
              <span className={`badge ${weightSum === 100 ? 'badge-active' : 'badge-danger'}`}>
                Total: {weightSum}% {delta !== 0 ? `(${delta > 0 ? `+${delta}% left` : `${delta}% over`})` : ''}
              </span>
            </div>

            <div className="weight-bar" style={{ marginBottom: 14 }}>
              {factors.map((f) => (
                <div key={f.label} style={{ width: `${Math.max(0, f.value)}%`, background: f.color }} />
              ))}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              {WEIGHT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => applyPreset(preset.weights)}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              {factors.map((f) => (
                <div key={f.key} className="inspect-kv-item" style={{ padding: '10px 12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
                      <span className="dot" style={{ background: f.color }} /> {f.label}
                    </span>
                    <strong>{f.value}%</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={f.value}
                    onChange={(e) => onChangeForm({ ...ruleForm, [f.key]: Number(e.target.value) })}
                    style={{ width: '100%', accentColor: f.color, cursor: 'pointer' }}
                  />
                </div>
              ))}
            </div>
          </section>

          {/* AI Service Engine & Capabilities */}
          <section className="card">
            <div className="inspect-section-head">
              <div className="inspect-section-title">
                <span className="stepper-icon" style={{ width: 32, height: 32 }}>
                  <Activity size={15} />
                </span>
                <h3>AI Service Runtime &amp; Capabilities</h3>
              </div>
              <span className={aiService?.connected ? 'badge badge-active' : 'badge badge-danger'}>
                {aiService?.connected ? 'Healthy' : 'Unreachable'}
              </span>
            </div>

            <div className="inspect-kv-grid">
              <div className="inspect-kv-item">
                <small>Service Endpoint</small>
                <div className="inspect-kv-value">{aiService?.url || 'http://127.0.0.1:4041'}</div>
              </div>
              <div className="inspect-kv-item">
                <small>Engine Version</small>
                <div className="inspect-kv-value">{aiService?.service || 'sabka-ai-service'} v{aiService?.version || '1.0'}</div>
              </div>
              <div className="inspect-kv-item">
                <small>Health Latency</small>
                <div className="inspect-kv-value">{aiService?.latencyMs ?? '—'} ms</div>
              </div>
              <div className="inspect-kv-item">
                <small>Hard Rule Engine</small>
                <div className="inspect-kv-value">
                  {aiService?.supportsHardRules ? 'Enabled (Skill, License, Salary, Threshold)' : 'Legacy mode'}
                </div>
              </div>
            </div>

            {aiService?.endpoints && aiService.endpoints.length > 0 && (
              <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {aiService.endpoints.map((ep) => (
                  <span key={ep} className="list-chip">
                    <code>{ep}</code>
                  </span>
                ))}
              </div>
            )}

            {!aiService?.connected && aiService?.error && (
              <div className="alert-banner alert-error" style={{ marginTop: 12 }}>
                {aiService.error}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Publish New Rule Version + Hard Eligibility Rules */}
        <div className="inspect-col-stack">
          <section className="card">
            <div className="inspect-section-head">
              <div className="inspect-section-title">
                <span className="stepper-icon" style={{ width: 32, height: 32 }}>
                  <Sliders size={15} />
                </span>
                <h3>Publish New Rule Version</h3>
              </div>
              <span className="badge badge-neutral">Must equal 100%</span>
            </div>

            <form onSubmit={handleRequestSave} style={{ display: 'grid', gap: 14 }}>
              <div className="field-group">
                <label className="field-label">Rule Version Name</label>
                <input
                  className="input"
                  value={ruleForm.versionName}
                  maxLength={64}
                  placeholder="e.g. v1.2-skill-priority"
                  onChange={(e) => onChangeForm({ ...ruleForm, versionName: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {factors.map((f) => (
                  <div key={`num-${f.key}`} className="field-group">
                    <label className="field-label">{f.label}</label>
                    <input
                      className="input"
                      type="number"
                      min={0}
                      max={100}
                      value={ruleForm[f.key]}
                      onChange={(e) =>
                        onChangeForm({ ...ruleForm, [f.key]: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="detail-item" style={{ padding: 14 }}>
                <small style={{ display: 'block', marginBottom: 10, fontWeight: 700, textTransform: 'uppercase' }}>
                  Hard Eligibility Gates (Pre-Rank Guardrails)
                </small>
                <div style={{ display: 'grid', gap: 10 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={ruleForm.hardRules.enforce_mandatory_skills}
                      onChange={(e) =>
                        onChangeForm({
                          ...ruleForm,
                          hardRules: { ...ruleForm.hardRules, enforce_mandatory_skills: e.target.checked },
                        })
                      }
                    />
                    <span>Enforce mandatory skills (flag if 0 skill overlap)</span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={ruleForm.hardRules.enforce_licenses}
                      onChange={(e) =>
                        onChangeForm({
                          ...ruleForm,
                          hardRules: { ...ruleForm.hardRules, enforce_licenses: e.target.checked },
                        })
                      }
                    />
                    <span>Enforce required licenses / driving permits</span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={ruleForm.hardRules.enforce_salary_cap}
                      onChange={(e) =>
                        onChangeForm({
                          ...ruleForm,
                          hardRules: { ...ruleForm.hardRules, enforce_salary_cap: e.target.checked },
                        })
                      }
                    />
                    <span>Flag salary expectations exceeding 150% of budget</span>
                  </label>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, alignItems: 'center' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={ruleForm.hardRules.auto_reject_below_threshold}
                        onChange={(e) =>
                          onChangeForm({
                            ...ruleForm,
                            hardRules: { ...ruleForm.hardRules, auto_reject_below_threshold: e.target.checked },
                          })
                        }
                      />
                      <span>Mark ineligible below min score threshold (%)</span>
                    </label>
                    <input
                      className="input"
                      type="number"
                      min={0}
                      max={100}
                      style={{ width: 84, padding: '6px 10px' }}
                      value={ruleForm.hardRules.min_match_threshold}
                      onChange={(e) =>
                        onChangeForm({
                          ...ruleForm,
                          hardRules: {
                            ...ruleForm.hardRules,
                            min_match_threshold: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                          },
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              <button
                className="btn btn-primary"
                type="submit"
                disabled={weightSum !== 100 || !ruleForm.versionName.trim()}
                style={{ width: '100%', justifyContent: 'center', padding: 12 }}
              >
                <CheckCircle2 size={15} /> Publish &amp; Activate Rule Version ({weightSum}%)
              </button>
            </form>
          </section>
        </div>
      </div>

      {/* Live AI Matchmaking Simulator */}
      <section className="card">
        <div className="inspect-section-head">
          <div className="inspect-section-title">
            <span className="stepper-icon" style={{ width: 32, height: 32 }}>
              <Play size={15} />
            </span>
            <div>
              <h3>Live AI Matchmaking Simulator</h3>
              <p className="page-header-sub" style={{ margin: '2px 0 0' }}>
                Test live Python FastAPI AI scoring against real jobs and active candidates using either your draft weights or the published rule.
              </p>
            </div>
          </div>
          {simResult?.jobId && (
            <button
              className="btn btn-outline btn-sm"
              onClick={() => navigate(`/jobs/${simResult.jobId}`)}
            >
              Inspect Job #{simResult.jobId} <ExternalLink size={12} />
            </button>
          )}
        </div>

        <form
          onSubmit={runSimulation}
          style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 16 }}
        >
          {sampleJobs.length > 0 && (
            <select
              className="select"
              value={sampleJobs.some((j) => String(j.id) === simJobId) ? simJobId : ''}
              onChange={(e) => setSimJobId(e.target.value)}
              style={{ minWidth: 260, flex: '1 1 260px' }}
            >
              <option value="" disabled>Select an active job...</option>
              {sampleJobs.map((j) => (
                <option key={j.id} value={String(j.id)}>
                  #{j.id} — {j.job_role} ({j.company_name || 'Company'}{j.vacancy_location_name ? `, ${j.vacancy_location_name}` : ''})
                </option>
              ))}
            </select>
          )}

          <input
            className="input"
            type="number"
            min={1}
            placeholder="Job ID"
            value={simJobId}
            onChange={(e) => setSimJobId(e.target.value)}
            style={{ width: 120 }}
          />

          <select
            className="select"
            value={simLimit}
            onChange={(e) => setSimLimit(Number(e.target.value))}
            style={{ width: 130 }}
          >
            <option value={5}>Top 5 Matches</option>
            <option value={8}>Top 8 Matches</option>
            <option value={15}>Top 15 Matches</option>
          </select>

          <label className="list-chip" style={{ cursor: 'pointer', padding: '7px 11px' }}>
            <input
              type="checkbox"
              checked={simUseDraft}
              onChange={(e) => setSimUseDraft(e.target.checked)}
            />
            <span>Use Draft Editor Weights</span>
          </label>

          <button className="btn btn-primary btn-sm" type="submit" disabled={simLoading || !aiService?.connected}>
            <Play size={13} /> {simLoading ? 'Scoring...' : 'Run AI Match Preview'}
          </button>
        </form>

        {simError && (
          <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
            {simError}
          </div>
        )}

        {!simResult ? (
          <div className="detail-item" style={{ padding: 16, textAlign: 'center', color: 'var(--muted)' }}>
            Select an active job above and click <strong>Run AI Match Preview</strong> to inspect live candidate rankings, hard-rule outcomes, and 6-factor score breakdowns from the AI engine.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="detail-item" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                  <Briefcase size={14} />
                  <strong>#{simResult.jobId} — {simResult.jobRole}</strong>
                  <span className="badge badge-indigo">Rule: {simResult.ruleVersion}</span>
                  <span className="badge badge-neutral">AI Latency: {simResult.latencyMs}ms</span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  {[
                    simResult.companyName,
                    simResult.location,
                    simResult.salaryMax ? `Budget: ₹ ${Number(simResult.salaryMax).toLocaleString()}` : null,
                    simResult.educationRequired ? `Min Edu: ${simResult.educationRequired}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
                {simResult.jobSkills?.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                    {simResult.jobSkills.map((sk: string) => (
                      <span key={sk} className="badge badge-indigo">{sk}</span>
                    ))}
                    {(simResult.requiredLicenses || []).map((lic: string) => (
                      <span key={lic} className="badge badge-active">License: {lic}</span>
                    ))}
                  </div>
                )}
              </div>

              {simResult.summaryStats && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <span className="badge badge-neutral">Evaluated: {simResult.summaryStats.evaluated}</span>
                  <span className="badge badge-active">Eligible: {simResult.summaryStats.eligible}</span>
                  <span className="badge badge-danger">Blocked: {simResult.summaryStats.ineligible}</span>
                  <span className="badge badge-indigo">Avg: {simResult.summaryStats.avgScore}%</span>
                </div>
              )}
            </div>

            {(!simResult.matches || simResult.matches.length === 0) ? (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
                No active candidates were found to score against this job.
              </p>
            ) : (
              <div className="table-wrap directory-table-wrap">
                <table className="directory-table">
                  <thead>
                    <tr>
                      <th>Rank &amp; Candidate</th>
                      <th>Score &amp; Eligibility</th>
                      <th>6-Factor Breakdown</th>
                      <th>Strengths &amp; Gaps</th>
                      <th className="actions-col">Inspect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {simResult.matches.map((m: any, idx: number) => (
                      <tr key={m.candidateId}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="badge badge-neutral">#{idx + 1}</span>
                            <div>
                              <strong>{m.name}</strong>
                              <div className="row-entity-sub">
                                #{m.candidateId}{m.location ? ` · ${m.location}` : ''}{m.preferredRole ? ` · ${m.preferredRole}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'grid', gap: 5, justifyItems: 'start' }}>
                            <span className={bandBadgeCls(m.band)}>
                              {m.totalScore}% ({m.band})
                            </span>
                            <span className={m.hardEligible ? 'badge badge-active' : 'badge badge-danger'}>
                              {m.hardEligible ? 'Hard Eligible' : 'Failed Hard Rule'}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, maxWidth: 320 }}>
                            <span className="list-chip">K: {m.factors?.skills}% (+{m.factorContributions?.skills})</span>
                            <span className="list-chip">E: {m.factors?.experience}% (+{m.factorContributions?.experience})</span>
                            <span className="list-chip">Q: {m.factors?.qualifications}% (+{m.factorContributions?.qualifications})</span>
                            <span className="list-chip">L: {m.factors?.location}% (+{m.factorContributions?.location})</span>
                            <span className="list-chip">P: {m.factors?.salary}% (+{m.factorContributions?.salary})</span>
                            <span className="list-chip">R: {m.factors?.preferences}% (+{m.factorContributions?.preferences})</span>
                          </div>
                        </td>
                        <td style={{ maxWidth: 300 }}>
                          {m.hardRuleFailures?.length > 0 && (
                            <div style={{ fontSize: 12, color: 'var(--danger)', fontWeight: 600, marginBottom: 3 }}>
                              {m.hardRuleFailures.join('; ')}
                            </div>
                          )}
                          {m.strengths?.length > 0 && (
                            <div style={{ fontSize: 12, color: 'var(--success)' }}>
                              + {m.strengths.slice(0, 2).join(' · ')}
                            </div>
                          )}
                          {m.gaps?.length > 0 && (
                            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                              - {m.gaps.slice(0, 2).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="actions-col">
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => navigate(`/candidates/${m.candidateId}`)}
                          >
                            <Eye size={13} /> Candidate
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Versioned Scoring History */}
      <section className="card">
        <div className="inspect-section-head">
          <div className="inspect-section-title">
            <span className="stepper-icon" style={{ width: 32, height: 32 }}>
              <Layers size={15} />
            </span>
            <h3>Versioned Scoring History</h3>
          </div>
          <span className="badge badge-neutral">{versions.length} versions</span>
        </div>

        <div className="table-wrap directory-table-wrap">
          <table className="directory-table">
            <thead>
              <tr>
                <th>Version</th>
                <th>Weights (K / E / Q / L / P / R)</th>
                <th>Hard Guardrails</th>
                <th>Created By</th>
                <th>Status</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {versions.map((v) => (
                <tr key={v.id}>
                  <td>
                    <strong>{v.version_name}</strong>
                    <div className="row-entity-sub">Rule #{v.id} · {formatDate(v.created_at)}</div>
                  </td>
                  <td>
                    <span className="list-chip">
                      {v.weight_skills}% / {v.weight_experience}% / {v.weight_qualifications}% / {v.weight_location}% / {v.weight_salary}% / {v.weight_preferences}%
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {v.hardRules?.enforce_mandatory_skills && <span className="badge badge-indigo">Skills</span>}
                      {v.hardRules?.enforce_licenses && <span className="badge badge-indigo">Licenses</span>}
                      {v.hardRules?.enforce_salary_cap && <span className="badge badge-pending">Salary Cap</span>}
                      {Number(v.hardRules?.min_match_threshold || 0) > 0 && (
                        <span className="badge badge-pending">Min {v.hardRules.min_match_threshold}%</span>
                      )}
                    </div>
                  </td>
                  <td>{v.created_by_name || 'System'}</td>
                  <td>
                    {v.is_active ? (
                      <span className="badge badge-active">Active</span>
                    ) : (
                      <span className="badge badge-neutral">Archived</span>
                    )}
                  </td>
                  <td className="actions-col">
                    <div className="table-actions">
                      <button className="btn btn-outline btn-sm" onClick={() => setViewRule(v)}>
                        <Eye size={13} /> View
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() =>
                          onChangeForm({
                            versionName: `${v.version_name}-copy`.slice(0, 64),
                            skills: Number(v.weight_skills ?? 35),
                            experience: Number(v.weight_experience ?? 20),
                            qualifications: Number(v.weight_qualifications ?? 15),
                            location: Number(v.weight_location ?? 10),
                            salary: Number(v.weight_salary ?? 10),
                            preferences: Number(v.weight_preferences ?? 10),
                            hardRules: { ...DEFAULT_HARD_RULES, ...(v.hardRules || {}) },
                          })
                        }
                      >
                        <Copy size={13} /> Clone
                      </button>
                      {!v.is_active && v.id > 0 && (
                        <>
                          <button className="btn btn-success btn-sm" onClick={() => askActivateVersion(v)}>
                            <CheckCircle2 size={13} /> Activate
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => askDeleteVersion(v)}>
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Rule Details Drawer */}
      {viewRule && (
        <div className="drawer-backdrop" onClick={() => setViewRule(null)}>
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label="Rule details drawer">
            <div className="drawer-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <span className="badge badge-indigo">RULE #{viewRule.id}</span>
                  {viewRule.is_active ? (
                    <span className="badge badge-active">Active</span>
                  ) : (
                    <span className="badge badge-neutral">Archived</span>
                  )}
                </div>
                <h3 style={{ margin: 0 }}>{viewRule.version_name}</h3>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setViewRule(null)}>
                <X size={15} />
              </button>
            </div>
            <div className="drawer-body">
              <div className="detail-item">
                <small>Scoring Weights</small>
                <div className="inspect-kv-grid" style={{ marginTop: 10 }}>
                  <div className="inspect-kv-item"><small>Skills (K)</small><div className="inspect-kv-value">{viewRule.weight_skills}%</div></div>
                  <div className="inspect-kv-item"><small>Experience (E)</small><div className="inspect-kv-value">{viewRule.weight_experience}%</div></div>
                  <div className="inspect-kv-item"><small>Qualifications (Q)</small><div className="inspect-kv-value">{viewRule.weight_qualifications}%</div></div>
                  <div className="inspect-kv-item"><small>Location (L)</small><div className="inspect-kv-value">{viewRule.weight_location}%</div></div>
                  <div className="inspect-kv-item"><small>Salary (P)</small><div className="inspect-kv-value">{viewRule.weight_salary}%</div></div>
                  <div className="inspect-kv-item"><small>Preferences (R)</small><div className="inspect-kv-value">{viewRule.weight_preferences}%</div></div>
                </div>
              </div>
              <div className="detail-item">
                <small>Hard Eligibility Guardrails</small>
                <pre style={{ margin: '8px 0 0', fontSize: 12, overflowX: 'auto' }}>
                  {JSON.stringify(viewRule.hardRules || DEFAULT_HARD_RULES, null, 2)}
                </pre>
              </div>
              <div className="detail-item">
                <small>Audit Metadata</small>
                <div style={{ fontSize: 13, marginTop: 6 }}>
                  Created by <strong>{viewRule.created_by_name || 'System'}</strong> on {formatDate(viewRule.created_at)}
                </div>
              </div>
            </div>
            <div className="drawer-footer">
              <button className="btn btn-outline btn-sm" onClick={() => setViewRule(null)}>Close</button>
              {!viewRule.is_active && viewRule.id > 0 && (
                <button
                  className="btn btn-success btn-sm"
                  onClick={() => {
                    const target = viewRule;
                    setViewRule(null);
                    askActivateVersion(target);
                  }}
                >
                  <CheckCircle2 size={13} /> Activate Rule
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      <ConfirmActionModal
        state={confirmState}
        busy={confirmBusy}
        error={confirmError}
        onClose={() => !confirmBusy && setConfirmState(null)}
        onRun={runConfirmed}
      />
    </div>
  );
}
