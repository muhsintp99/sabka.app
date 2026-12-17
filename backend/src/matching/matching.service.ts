import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { DatabaseService } from '../database/database.service';

export interface HardRulesConfig {
  enforce_mandatory_skills: boolean;
  enforce_licenses: boolean;
  enforce_salary_cap: boolean;
  min_match_threshold: number;
  auto_reject_below_threshold: boolean;
}

export interface ScoringWeightsConfig {
  version: string;
  skills: number;
  experience: number;
  qualifications: number;
  location: number;
  salary: number;
  preferences: number;
}

export const DEFAULT_HARD_RULES: HardRulesConfig = {
  enforce_mandatory_skills: true,
  enforce_licenses: true,
  enforce_salary_cap: false,
  min_match_threshold: 0,
  auto_reject_below_threshold: false,
};

export function normalizeHardRules(raw: any): HardRulesConfig {
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = {};
    }
  }
  const obj = parsed && typeof parsed === 'object' ? parsed : {};
  return {
    enforce_mandatory_skills:
      obj.enforce_mandatory_skills ?? obj.enforceMandatorySkills ?? DEFAULT_HARD_RULES.enforce_mandatory_skills,
    enforce_licenses: obj.enforce_licenses ?? obj.enforceLicenses ?? DEFAULT_HARD_RULES.enforce_licenses,
    enforce_salary_cap: obj.enforce_salary_cap ?? obj.enforceSalaryCap ?? DEFAULT_HARD_RULES.enforce_salary_cap,
    min_match_threshold: Math.max(
      0,
      Math.min(100, Number(obj.min_match_threshold ?? obj.minMatchThreshold ?? 0) || 0),
    ),
    auto_reject_below_threshold:
      obj.auto_reject_below_threshold ??
      obj.autoRejectBelowThreshold ??
      DEFAULT_HARD_RULES.auto_reject_below_threshold,
  };
}

@Injectable()
export class MatchingService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  private get aiBaseUrl(): string {
    return this.config.get<string>('AI_SERVICE_URL', 'http://127.0.0.1:4041');
  }

  async getAiServiceStatus() {
    const start = Date.now();
    try {
      const res = await axios.get(`${this.aiBaseUrl}/health`, { timeout: 2500 });
      return {
        connected: true,
        url: this.aiBaseUrl,
        latencyMs: Date.now() - start,
        status: res.data?.status || 'ok',
        service: res.data?.service || 'sabka-ai-service',
        version: res.data?.version || '1.0.0',
        endpoints: Array.isArray(res.data?.endpoints) ? res.data.endpoints : ['/health', '/ai/match/score'],
        factors: Array.isArray(res.data?.factors)
          ? res.data.factors
          : ['skills', 'experience', 'qualifications', 'location', 'salary', 'preferences'],
        supportsHardRules: Boolean(res.data?.supportsHardRules),
      };
    } catch (err: any) {
      return {
        connected: false,
        url: this.aiBaseUrl,
        latencyMs: Date.now() - start,
        status: 'offline',
        error: err?.message || 'AI service unreachable',
        endpoints: [],
        factors: ['skills', 'experience', 'qualifications', 'location', 'salary', 'preferences'],
        supportsHardRules: false,
      };
    }
  }

  private async getActiveRule(): Promise<{ weights: ScoringWeightsConfig; hardRules: HardRulesConfig }> {
    try {
      const row = await this.db.queryOne<any>(
        'SELECT * FROM matching_rule_versions WHERE is_active = 1 ORDER BY id DESC LIMIT 1',
      );
      if (row) {
        return {
          weights: {
            version: row.version_name,
            skills: Number(row.weight_skills),
            experience: Number(row.weight_experience),
            qualifications: Number(row.weight_qualifications),
            location: Number(row.weight_location),
            salary: Number(row.weight_salary),
            preferences: Number(row.weight_preferences),
          },
          hardRules: normalizeHardRules(row.hard_rules_json),
        };
      }
    } catch {
      // Fallback if table not created yet
    }
    return {
      weights: {
        version: 'v1.0-default',
        skills: 35,
        experience: 20,
        qualifications: 15,
        location: 10,
        salary: 10,
        preferences: 10,
      },
      hardRules: { ...DEFAULT_HARD_RULES },
    };
  }

  private async mapByCandidate(sql: string, candIds: number[]) {
    const map = new Map<number, string[]>();
    if (candIds.length === 0) return map;
    try {
      const rows = await this.db.query<{ candidate_id: number; name: string }>(
        `${sql} WHERE candidate_id IN (${candIds.map(() => '?').join(',')})`,
        candIds,
      );
      for (const r of rows) {
        const arr = map.get(r.candidate_id) || [];
        arr.push(r.name);
        map.set(r.candidate_id, arr);
      }
    } catch {
      // Ignore optional relation read errors gracefully
    }
    return map;
  }

  async rankCandidatesForJob(
    jobId: number,
    limit = 20,
    override?: { weights?: Partial<ScoringWeightsConfig>; hardRules?: any },
  ) {
    const job = await this.db.queryOne<any>(
      `SELECT j.id, j.job_role, j.job_type, j.annual_salary, j.vacancy_location_name,
              j.education_id, edu.weightage AS edu_weightage, edu.name AS education_name,
              c.name AS company_name, c.industry_id
       FROM jobs j
       LEFT JOIN companies c ON c.id = j.companies_id
       LEFT JOIN educations edu ON edu.id = j.education_id
       WHERE j.id = ? LIMIT 1`,
      [jobId],
    );
    if (!job) throw new NotFoundException(`Job #${jobId} not found`);

    const [jobSkills, jobExps, jobLicenses, jobLanguages, candidates, activeRule] = await Promise.all([
      this.db.query<{ name: string }>(
        'SELECT s.name FROM job_required_skills jrs JOIN skills s ON s.id = jrs.skill_id WHERE jrs.job_id = ?',
        [jobId],
      ),
      this.db.query<{ weightage: number }>(
        'SELECT e.weightage FROM job_required_experiences jre JOIN experiences e ON e.id = jre.experience_id WHERE jre.job_id = ?',
        [jobId],
      ),
      this.db
        .query<{ name: string }>(
          'SELECT dl.name FROM job_required_driving_licenses jrd JOIN driving_licenses dl ON dl.id = jrd.driving_license_id WHERE jrd.job_id = ?',
          [jobId],
        )
        .catch(() => []),
      this.db
        .query<{ name: string }>(
          'SELECT l.name FROM job_required_languages jrl JOIN languages l ON l.id = jrl.language_id WHERE jrl.job_id = ?',
          [jobId],
        )
        .catch(() => []),
      this.db.query<any>(
        `SELECT cand.id, cand.user_id, u.name, cand.location_name, cand.expected_salary,
                cand.job_type, cand.education_id, edu.weightage AS edu_weightage,
                cand.experience_id, exp.weightage AS exp_weightage,
                jr.name AS preferred_role_name
         FROM candidate cand
         JOIN users u ON u.id = cand.user_id
         LEFT JOIN educations edu ON edu.id = cand.education_id
         LEFT JOIN experiences exp ON exp.id = cand.experience_id
         LEFT JOIN job_roles jr ON jr.id = cand.preferred_job_role_id
         WHERE cand.status = 'active'
         ORDER BY cand.id DESC
         LIMIT ?`,
        [Math.min(120, Math.max(15, limit * 4))],
      ),
      this.getActiveRule(),
    ]);

    const weights: ScoringWeightsConfig = override?.weights
      ? {
          version: override.weights.version || `${activeRule.weights.version} (Draft)`,
          skills: Number(override.weights.skills ?? activeRule.weights.skills),
          experience: Number(override.weights.experience ?? activeRule.weights.experience),
          qualifications: Number(override.weights.qualifications ?? activeRule.weights.qualifications),
          location: Number(override.weights.location ?? activeRule.weights.location),
          salary: Number(override.weights.salary ?? activeRule.weights.salary),
          preferences: Number(override.weights.preferences ?? activeRule.weights.preferences),
        }
      : activeRule.weights;

    const hardRules: HardRulesConfig = override?.hardRules
      ? normalizeHardRules(override.hardRules)
      : activeRule.hardRules;

    const candIds = candidates.map((c) => c.id);
    const [candSkillsMap, candLicensesMap, candLangsMap] = await Promise.all([
      this.mapByCandidate(
        'SELECT cs.candidate_id, s.name FROM candidate_skills cs JOIN skills s ON s.id = cs.skill_id',
        candIds,
      ),
      this.mapByCandidate(
        'SELECT cdl.candidate_id, dl.name FROM candidate_driving_licenses cdl JOIN driving_licenses dl ON dl.id = cdl.driving_license_id',
        candIds,
      ),
      this.mapByCandidate(
        'SELECT ckl.candidate_id, l.name FROM candidate_known_languages ckl JOIN languages l ON l.id = ckl.language_id',
        candIds,
      ),
    ]);

    const startedAt = Date.now();
    try {
      const res = await axios.post(
        `${this.aiBaseUrl}/ai/match/score`,
        {
          weights,
          hardRules,
          job: {
            id: job.id,
            title: job.job_role,
            skills: jobSkills.map((s) => s.name),
            requiredLicenses: jobLicenses.map((l) => l.name),
            requiredLanguages: jobLanguages.map((l) => l.name),
            minExperienceWeight: jobExps[0]?.weightage ?? 0,
            minEducationWeight: Number(job.edu_weightage ?? 0),
            location: job.vacancy_location_name || '',
            workMode: job.job_type || '',
            salaryMax: Number(job.annual_salary ?? 0),
          },
          candidates: candidates.map((c) => ({
            id: c.id,
            name: c.name,
            skills: candSkillsMap.get(c.id) || [],
            licenses: candLicensesMap.get(c.id) || [],
            languages: candLangsMap.get(c.id) || [],
            experienceWeight: Number(c.exp_weightage ?? 0),
            educationWeight: Number(c.edu_weightage ?? 0),
            location: c.location_name || '',
            workMode: c.job_type || '',
            expectedSalary: Number(c.expected_salary ?? 0),
            preferredRole: c.preferred_role_name || '',
          })),
        },
        { timeout: 15000 },
      );

      return {
        jobId,
        jobRole: job.job_role,
        companyName: job.company_name || null,
        location: job.vacancy_location_name || null,
        salaryMax: Number(job.annual_salary ?? 0),
        educationRequired: job.education_name || null,
        jobSkills: jobSkills.map((s) => s.name),
        requiredLicenses: jobLicenses.map((l) => l.name),
        ruleVersion: weights.version,
        weightsUsed: weights,
        hardRulesUsed: res.data?.hardRulesApplied || hardRules,
        latencyMs: Date.now() - startedAt,
        summaryStats: res.data?.summaryStats || null,
        matches: (res.data?.matches || []).slice(0, limit),
      };
    } catch (err: any) {
      throw new ServiceUnavailableException(`AI Matching service unavailable: ${err?.message}`);
    }
  }
}
