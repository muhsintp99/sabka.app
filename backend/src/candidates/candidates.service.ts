import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { DatabaseService } from '../database/database.service';
import { DEFAULT_HARD_RULES, normalizeHardRules } from '../matching/matching.service';

@Injectable()
export class CandidatesService {
  private supportColsEnsured = false;

  constructor(
    private readonly db: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  private get aiBaseUrl(): string {
    return this.config.get<string>('AI_SERVICE_URL', 'http://127.0.0.1:4041');
  }

  private async ensureCvExtensionTables() {
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS \`generated_cvs\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`candidate_id\` BIGINT UNSIGNED NOT NULL,
        \`version\` INT UNSIGNED NOT NULL DEFAULT 1,
        \`template_key\` VARCHAR(64) NOT NULL DEFAULT 'modern_pro',
        \`title\` VARCHAR(191) NULL,
        \`summary_text\` TEXT NULL,
        \`cv_payload_json\` JSON NOT NULL,
        \`pdf_storage_path\` VARCHAR(512) NULL,
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        KEY \`idx_gen_cv_candidate\` (\`candidate_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS \`candidate_career_preferences\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`candidate_id\` BIGINT UNSIGNED NOT NULL,
        \`preferred_role\` VARCHAR(191) NULL,
        \`preferred_industry\` VARCHAR(191) NULL,
        \`expected_salary_min\` DECIMAL(12,2) NULL,
        \`expected_salary_max\` DECIMAL(12,2) NULL,
        \`preferred_location\` VARCHAR(255) NULL,
        \`employment_type\` VARCHAR(64) NULL,
        \`joining_availability\` VARCHAR(64) NULL,
        \`include_in_cv_export\` TINYINT(1) NOT NULL DEFAULT 0,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uniq_cand_pref_candidate\` (\`candidate_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  private computeCompleteness(user: any, profile: any, skillsCount: number, cvCount: number): number {
    const checks = [
      Boolean(user?.name),
      Boolean(user?.mobile),
      Boolean(user?.email || profile?.email),
      Boolean(profile?.location_name),
      Boolean(profile?.education_id),
      Boolean(profile?.experience_id),
      Boolean(profile?.expected_salary),
      Boolean(profile?.job_type),
      skillsCount > 0,
      cvCount > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }

  async getCandidateProfile(userId: number) {
    const user = await this.db.queryOne<any>(
      'SELECT id, name, mobile, email, role_id, status FROM users WHERE id = ? LIMIT 1',
      [userId],
    );

    const profile = await this.db.queryOne<any>(
      `SELECT c.*, u.name, u.mobile, COALESCE(c.email, u.email) AS email,
              edu.name AS education_name, edu.weightage AS edu_weightage,
              exp.name AS experience_name, exp.weightage AS exp_weightage,
              g.name AS gender_name, jr.name AS preferred_role_name
       FROM candidate c
       JOIN users u ON u.id = c.user_id
       LEFT JOIN educations edu ON edu.id = c.education_id
       LEFT JOIN experiences exp ON exp.id = c.experience_id
       LEFT JOIN genders g ON g.id = c.gender_id
       LEFT JOIN job_roles jr ON jr.id = c.preferred_job_role_id
       WHERE c.user_id = ? LIMIT 1`,
      [userId],
    );

    if (!profile) {
      return {
        user,
        profile: null,
        skills: [],
        languages: [],
        applications: [],
        generatedCvs: [],
        careerPreferences: null,
        applicationsCount: 0,
        profileCompleteness: this.computeCompleteness(user, null, 0, 0),
      };
    }

    const [skills, languages, applications, generatedCvs, careerPreferences] = await Promise.all([
      this.db.query<{ id: number; name: string }>(
        `SELECT s.id, s.name FROM candidate_skills cs
         JOIN skills s ON s.id = cs.skill_id WHERE cs.candidate_id = ?`,
        [profile.id],
      ),
      this.db.query<{ id: number; name: string }>(
        `SELECT l.id, l.name FROM candidate_known_languages ckl
         JOIN languages l ON l.id = ckl.language_id WHERE ckl.candidate_id = ?`,
        [profile.id],
      ),
      this.db.query<any>(
        `SELECT jac.id, jac.job_id, jac.created_at AS applied_at,
                j.job_role, j.job_type, j.annual_salary, j.vacancy_location_name,
                c.name AS company_name,
                CASE
                  WHEN EXISTS (SELECT 1 FROM job_selected_candidates jsc WHERE jsc.job_id = jac.job_id AND jsc.candidate_id = jac.candidate_id) THEN 'Selected / Offer Issued'
                  WHEN EXISTS (SELECT 1 FROM job_shortlisted_candidates jsh WHERE jsh.job_id = jac.job_id AND jsh.candidate_id = jac.candidate_id) THEN 'Shortlisted'
                  ELSE 'Applied'
                END AS application_stage
         FROM job_applied_candidates jac
         JOIN jobs j ON j.id = jac.job_id
         LEFT JOIN companies c ON c.id = j.companies_id
         WHERE jac.candidate_id = ?
         ORDER BY jac.id DESC
         LIMIT 50`,
        [profile.id],
      ),
      this.db
        .query<any>(
          'SELECT id, version, template_key, title, summary_text, cv_payload_json, is_active, created_at FROM generated_cvs WHERE candidate_id = ? ORDER BY id DESC LIMIT 10',
          [profile.id],
        )
        .catch(() => []),
      this.db
        .queryOne<any>('SELECT * FROM candidate_career_preferences WHERE candidate_id = ? LIMIT 1', [profile.id])
        .catch(() => null),
    ]);

    return {
      user,
      profile,
      skills,
      languages,
      applications,
      generatedCvs: generatedCvs.map((cv) => ({
        ...cv,
        cv_payload_json: typeof cv.cv_payload_json === 'string' ? JSON.parse(cv.cv_payload_json) : cv.cv_payload_json,
      })),
      careerPreferences,
      applicationsCount: applications.length,
      profileCompleteness: this.computeCompleteness(user, profile, skills.length, generatedCvs.length),
    };
  }

  async upsertCandidateProfile(
    userId: number,
    body: {
      name?: string;
      email?: string;
      dob?: string;
      genderId?: number;
      locationName?: string;
      educationId?: number;
      experienceId?: number;
      expectedSalary?: number;
      jobType?: string;
      skillIds?: number[];
    },
  ) {
    const cleanName = body.name?.trim();
    const cleanEmail = body.email?.trim() || null;
    const cleanLocation = body.locationName?.trim() || 'India';

    if (cleanName) {
      await this.db.execute('UPDATE users SET name = ?, email = COALESCE(?, email), updated_at = NOW() WHERE id = ?', [
        cleanName,
        cleanEmail,
        userId,
      ]);
    } else if (cleanEmail) {
      await this.db.execute('UPDATE users SET email = ?, updated_at = NOW() WHERE id = ?', [cleanEmail, userId]);
    }

    let existing = await this.db.queryOne<any>('SELECT id FROM candidate WHERE user_id = ? LIMIT 1', [userId]);

    if (!existing) {
      let genderId = body.genderId ? Number(body.genderId) : 0;
      if (!genderId) {
        const gRow = await this.db.queryOne<{ id: number }>('SELECT id FROM genders ORDER BY id ASC LIMIT 1');
        genderId = Number(gRow?.id || 1);
      }
      const uid = `CASABW${String(Date.now()).slice(-6)}`;
      const res = await this.db.execute(
        `INSERT INTO candidate
         (unique_id, user_id, gender_id, dob, education_id, experience_id, location_name, location_info,
          location_latitude, location_longitude, job_type, expected_salary, email, status, hide_profile, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, '0', '0', ?, ?, ?, 'active', 0, NOW(), NOW())`,
        [
          uid,
          userId,
          genderId,
          body.dob || null,
          body.educationId ? Number(body.educationId) : null,
          body.experienceId ? Number(body.experienceId) : null,
          cleanLocation,
          cleanLocation,
          body.jobType?.trim() || 'Full-time',
          body.expectedSalary ? Number(body.expectedSalary) : null,
          cleanEmail,
        ],
      );
      existing = { id: res.insertId };
    } else {
      await this.db.execute(
        `UPDATE candidate
         SET dob = COALESCE(?, dob),
             gender_id = COALESCE(?, gender_id),
             education_id = COALESCE(?, education_id),
             experience_id = COALESCE(?, experience_id),
             location_name = ?,
             location_info = ?,
             job_type = COALESCE(?, job_type),
             expected_salary = COALESCE(?, expected_salary),
             email = COALESCE(?, email),
             updated_at = NOW()
         WHERE id = ?`,
        [
          body.dob || null,
          body.genderId ? Number(body.genderId) : null,
          body.educationId ? Number(body.educationId) : null,
          body.experienceId ? Number(body.experienceId) : null,
          cleanLocation,
          cleanLocation,
          body.jobType?.trim() || null,
          body.expectedSalary ? Number(body.expectedSalary) : null,
          cleanEmail,
          existing.id,
        ],
      );
    }

    if (Array.isArray(body.skillIds)) {
      await this.db.execute('DELETE FROM candidate_skills WHERE candidate_id = ?', [existing.id]);
      const uniq = Array.from(new Set(body.skillIds.map(Number).filter((n) => n > 0)));
      for (const sid of uniq) {
        await this.db.execute(
          'INSERT INTO candidate_skills (candidate_id, skill_id, created_at, updated_at) VALUES (?, ?, NOW(), NOW())',
          [existing.id, sid],
        );
      }
    }

    return this.getCandidateProfile(userId);
  }

  async saveGeneratedCv(
    userId: number,
    body: {
      templateKey?: string;
      title?: string;
      summaryText?: string;
      cvPayload: Record<string, any>;
      careerPreferences?: Record<string, any>;
      includePreferencesInExport?: boolean;
    },
  ) {
    if (!body?.cvPayload) throw new BadRequestException('CV payload is required');
    let candidate = await this.db.queryOne<{ id: number }>('SELECT id FROM candidate WHERE user_id = ? LIMIT 1', [
      userId,
    ]);
    if (!candidate) {
      await this.upsertCandidateProfile(userId, {
        name: body.cvPayload?.header?.fullName,
        locationName: body.cvPayload?.header?.location,
      });
      candidate = await this.db.queryOne<{ id: number }>('SELECT id FROM candidate WHERE user_id = ? LIMIT 1', [userId]);
    }
    if (!candidate) throw new BadRequestException('Candidate profile could not be created');

    await this.ensureCvExtensionTables();

    const verRow = await this.db.queryOne<{ maxV: number }>(
      'SELECT COALESCE(MAX(version), 0) AS maxV FROM generated_cvs WHERE candidate_id = ?',
      [candidate.id],
    );
    const nextVersion = Number(verRow?.maxV || 0) + 1;

    await this.db.execute('UPDATE generated_cvs SET is_active = 0 WHERE candidate_id = ?', [candidate.id]);
    const res = await this.db.execute(
      `INSERT INTO generated_cvs
       (candidate_id, version, template_key, title, summary_text, cv_payload_json, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, NOW())`,
      [
        candidate.id,
        nextVersion,
        body.templateKey || 'modern_pro',
        body.title || `AI CV v${nextVersion}`,
        body.summaryText || body.cvPayload?.professionalSummary || '',
        JSON.stringify(body.cvPayload),
      ],
    );

    if (body.careerPreferences) {
      const pref = body.careerPreferences;
      await this.db.execute(
        `INSERT INTO candidate_career_preferences
         (candidate_id, preferred_role, preferred_industry, expected_salary_min, preferred_location, employment_type, joining_availability, include_in_cv_export, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE
           preferred_role = VALUES(preferred_role),
           preferred_industry = VALUES(preferred_industry),
           expected_salary_min = VALUES(expected_salary_min),
           preferred_location = VALUES(preferred_location),
           employment_type = VALUES(employment_type),
           joining_availability = VALUES(joining_availability),
           include_in_cv_export = VALUES(include_in_cv_export),
           updated_at = NOW()`,
        [
          candidate.id,
          pref.preferredRole || null,
          pref.preferredIndustry || null,
          pref.expectedSalary ? Number(pref.expectedSalary) : null,
          pref.preferredLocation || null,
          pref.employmentType || null,
          pref.joiningAvailability || null,
          body.includePreferencesInExport ? 1 : 0,
        ],
      );
    }

    return {
      id: res.insertId,
      candidateId: candidate.id,
      version: nextVersion,
      templateKey: body.templateKey || 'modern_pro',
    };
  }

  async getRecommendedJobs(userId: number, limit = 8) {
    const data = await this.getCandidateProfile(userId);
    const cand = data.profile;
    if (!cand) {
      return { profileComplete: false, recommendations: [] };
    }

    const [activeRule, recentJobs, candLicenses] = await Promise.all([
      this.db
        .queryOne<any>('SELECT * FROM matching_rule_versions WHERE is_active = 1 ORDER BY id DESC LIMIT 1')
        .catch(() => null),
      this.db.query<any>(
        `SELECT j.id, j.job_role, j.job_type, j.annual_salary, j.vacancy_location_name, j.no_of_vacancy,
                c.name AS company_name, edu.weightage AS edu_weightage, edu.name AS education_name
         FROM jobs j
         LEFT JOIN companies c ON c.id = j.companies_id
         LEFT JOIN educations edu ON edu.id = j.education_id
         WHERE j.status = 'active' AND (j.hide_job IS NULL OR j.hide_job = 1)
         ORDER BY j.id DESC
         LIMIT 25`,
      ),
      this.db
        .query<{ name: string }>(
          'SELECT dl.name FROM candidate_driving_licenses cdl JOIN driving_licenses dl ON dl.id = cdl.driving_license_id WHERE cdl.candidate_id = ?',
          [cand.id],
        )
        .catch(() => []),
    ]);

    const jobIds = recentJobs.map((j) => j.id);
    const jobSkillsMap = new Map<number, string[]>();
    const jobLicensesMap = new Map<number, string[]>();
    const jobCompanyMap = new Map<number, any>(recentJobs.map((j) => [j.id, j]));

    if (jobIds.length > 0) {
      const [jSkills, jLics] = await Promise.all([
        this.db.query<{ job_id: number; name: string }>(
          `SELECT jrs.job_id, s.name FROM job_required_skills jrs JOIN skills s ON s.id = jrs.skill_id WHERE jrs.job_id IN (${jobIds.map(() => '?').join(',')})`,
          jobIds,
        ),
        this.db
          .query<{ job_id: number; name: string }>(
            `SELECT jrd.job_id, dl.name FROM job_required_driving_licenses jrd JOIN driving_licenses dl ON dl.id = jrd.driving_license_id WHERE jrd.job_id IN (${jobIds.map(() => '?').join(',')})`,
            jobIds,
          )
          .catch(() => []),
      ]);
      for (const s of jSkills) {
        const arr = jobSkillsMap.get(s.job_id) || [];
        arr.push(s.name);
        jobSkillsMap.set(s.job_id, arr);
      }
      for (const l of jLics) {
        const arr = jobLicensesMap.get(l.job_id) || [];
        arr.push(l.name);
        jobLicensesMap.set(l.job_id, arr);
      }
    }

    const weights = activeRule
      ? {
          version: activeRule.version_name,
          skills: Number(activeRule.weight_skills),
          experience: Number(activeRule.weight_experience),
          qualifications: Number(activeRule.weight_qualifications),
          location: Number(activeRule.weight_location),
          salary: Number(activeRule.weight_salary),
          preferences: Number(activeRule.weight_preferences),
        }
      : {
          version: 'v1.0-default',
          skills: 35,
          experience: 20,
          qualifications: 15,
          location: 10,
          salary: 10,
          preferences: 10,
        };

    const hardRules = activeRule ? normalizeHardRules(activeRule.hard_rules_json) : { ...DEFAULT_HARD_RULES };

    try {
      const res = await axios.post(
        `${this.aiBaseUrl}/ai/match/recommend-jobs`,
        {
          weights,
          hardRules,
          candidate: {
            id: cand.id,
            name: cand.name || 'Candidate',
            skills: (data.skills || []).map((s: any) => s.name),
            licenses: candLicenses.map((l) => l.name),
            languages: (data.languages || []).map((l: any) => l.name),
            experienceWeight: Number(cand.exp_weightage ?? 0),
            educationWeight: Number(cand.edu_weightage ?? 0),
            location: cand.location_name || '',
            workMode: cand.job_type || '',
            expectedSalary: Number(cand.expected_salary ?? 0),
            preferredRole: cand.preferred_role_name || data.careerPreferences?.preferred_role || '',
          },
          jobs: recentJobs.map((j) => ({
            id: j.id,
            title: j.job_role,
            skills: jobSkillsMap.get(j.id) || [],
            requiredLicenses: jobLicensesMap.get(j.id) || [],
            minExperienceWeight: 0,
            minEducationWeight: Number(j.edu_weightage ?? 0),
            location: j.vacancy_location_name || '',
            workMode: j.job_type || '',
            salaryMax: Number(j.annual_salary ?? 0),
          })),
        },
        { timeout: 15000 },
      );

      const recommendations = (res.data?.recommendations || []).slice(0, limit).map((r: any) => {
        const meta = jobCompanyMap.get(r.jobId);
        return {
          ...r,
          companyName: meta?.company_name || 'Verified Employer',
          educationName: meta?.education_name || 'Any',
          vacancies: meta?.no_of_vacancy || 1,
        };
      });

      return {
        profileComplete: true,
        ruleVersion: weights.version,
        recommendations,
      };
    } catch (err: any) {
      throw new ServiceUnavailableException(`AI Recommendation service unavailable: ${err?.message}`);
    }
  }

  async parseCvText(payload: { filename?: string; mimeType?: string; rawText?: string; fileBase64?: string }) {
    try {
      const res = await axios.post(
        `${this.aiBaseUrl}/ai/cv/parse`,
        {
          filename: payload?.filename,
          mimeType: payload?.mimeType,
          rawText: payload?.rawText || '',
          fileBase64: payload?.fileBase64,
        },
        { timeout: 20000, maxBodyLength: Infinity },
      );
      return res.data;
    } catch (err: any) {
      throw new ServiceUnavailableException(`AI CV Parser unavailable: ${err?.message}`);
    }
  }

  async generateAiCv(payload: Record<string, any>) {
    try {
      const res = await axios.post(`${this.aiBaseUrl}/ai/cv/generate`, payload, { timeout: 20000 });
      return res.data;
    } catch (err: any) {
      throw new ServiceUnavailableException(`AI CV Builder unavailable: ${err?.message}`);
    }
  }

  async getUserNotifications(userId: number) {
    const items = await this.db
      .query<any>(
        `SELECT id, related_id, table_name, type, title, description, is_viewed, created_at
         FROM notifications
         WHERE user_id = ?
         ORDER BY id DESC
         LIMIT 30`,
        [userId],
      )
      .catch(() => []);

    const unreadCount = items.filter((n) => !Number(n.is_viewed)).length;
    return { items, unreadCount };
  }

  async markNotificationRead(userId: number, notificationId: number) {
    await this.db.execute(
      'UPDATE notifications SET is_viewed = 1, updated_at = NOW() WHERE id = ? AND user_id = ?',
      [notificationId, userId],
    );
    return { id: notificationId, isViewed: true };
  }

  async markAllNotificationsRead(userId: number) {
    await this.db.execute(
      'UPDATE notifications SET is_viewed = 1, updated_at = NOW() WHERE user_id = ? AND is_viewed = 0',
      [userId],
    );
    return { cleared: true };
  }

  async getUserSupportTickets(userId: number) {
    const tickets = await this.db
      .query<any>(
        `SELECT id, type, topic, query, COALESCE(status, 'open') AS status, created_at, updated_at
         FROM complaints_grievance
         WHERE user_id = ?
         ORDER BY id DESC
         LIMIT 25`,
        [userId],
      )
      .catch(() => []);
    return { items: tickets };
  }

  private async ensureSupportContactColumns() {
    if (this.supportColsEnsured) return;
    try {
      const existing = await this.db.query<{ COLUMN_NAME: string }>(
        `SELECT COLUMN_NAME
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints_grievance'
           AND COLUMN_NAME IN ('contact_name', 'contact_mobile', 'contact_email')`,
      );
      const present = new Set(existing.map((r) => r.COLUMN_NAME));
      if (!present.has('contact_name')) {
        await this.db.execute('ALTER TABLE complaints_grievance ADD COLUMN contact_name VARCHAR(120) NULL');
      }
      if (!present.has('contact_mobile')) {
        await this.db.execute('ALTER TABLE complaints_grievance ADD COLUMN contact_mobile VARCHAR(40) NULL');
      }
      if (!present.has('contact_email')) {
        await this.db.execute('ALTER TABLE complaints_grievance ADD COLUMN contact_email VARCHAR(160) NULL');
      }
      this.supportColsEnsured = true;
    } catch {
      // Fall back gracefully if schema modifications are restricted
    }
  }

  async createSupportTicket(
    userId: number | null,
    body: { topic?: string; query?: string; name?: string; mobile?: string; email?: string; source?: string },
  ) {
    await this.ensureSupportContactColumns();
    const topic = String(body?.topic || '').trim().slice(0, 100);
    const query = String(body?.query || '').trim();
    const contactName = String(body?.name || '').trim().slice(0, 120) || null;
    const contactMobile = String(body?.mobile || '').trim().slice(0, 40) || null;
    const contactEmail = String(body?.email || '').trim().slice(0, 160) || null;
    const ticketType = body?.source === 'contact' ? 'contact' : body?.source === 'support' ? 'support' : 'web';

    if (!topic) throw new BadRequestException('Support topic is required');
    if (!query || query.length < 5) throw new BadRequestException('Please describe your issue (at least 5 characters)');
    if (!userId && !contactMobile && !contactEmail) {
      throw new BadRequestException('Please provide your contact number or email address');
    }

    const res = await this.db.execute(
      `INSERT INTO complaints_grievance
       (type, user_id, contact_name, contact_mobile, contact_email, topic, query, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NOW(), NOW())`,
      [ticketType, userId, contactName, contactMobile, contactEmail, topic, query],
    );

    return {
      id: res.insertId,
      type: ticketType,
      topic,
      query,
      contactName,
      contactMobile,
      contactEmail,
      status: 'open',
    };
  }

  async getCandidateActivity(userId: number) {
    const [candidate, employer] = await Promise.all([
      this.db.queryOne<{ id: number }>('SELECT id FROM candidate WHERE user_id = ? LIMIT 1', [userId]),
      this.db.queryOne<{ id: number }>('SELECT id FROM employers WHERE user_id = ? LIMIT 1', [userId]),
    ]);

    const savedJobs = await this.db
      .query<any>(
        `SELECT fj.id AS bookmark_id, fj.job_id, fj.created_at AS saved_at,
                j.job_role, j.job_type, j.annual_salary, j.vacancy_location_name, j.expire_on, j.status,
                c.name AS company_name, c.logo AS company_logo, c.is_empaneled,
                edu.name AS education_name
         FROM favorite_jobs fj
         JOIN jobs j ON j.id = fj.job_id
         LEFT JOIN companies c ON c.id = j.companies_id
         LEFT JOIN educations edu ON edu.id = j.education_id
         WHERE fj.user_id = ?
         ORDER BY fj.id DESC
         LIMIT 50`,
        [userId],
      )
      .catch(() => []);

    let appliedJobs: any[] = [];
    let shortlistedItems: any[] = [];
    let interviews: any[] = [];

    if (candidate) {
      const [applied, shortlisted, selected] = await Promise.all([
        this.db
          .query<any>(
            `SELECT jac.id, jac.job_id, jac.created_at AS applied_at,
                    j.job_role, j.job_type, j.annual_salary, j.vacancy_location_name, j.expire_on,
                    c.name AS company_name, c.logo AS company_logo,
                    edu.name AS education_name,
                    CASE
                      WHEN EXISTS (SELECT 1 FROM job_selected_candidates jsel WHERE jsel.job_id = jac.job_id AND jsel.candidate_id = jac.candidate_id) THEN 'Selected / Interview'
                      WHEN EXISTS (SELECT 1 FROM job_shortlisted_candidates jsh WHERE jsh.job_id = jac.job_id AND jsh.candidate_id = jac.candidate_id) THEN 'Shortlisted'
                      ELSE 'Applied'
                    END AS application_stage
             FROM job_applied_candidates jac
             JOIN jobs j ON j.id = jac.job_id
             LEFT JOIN companies c ON c.id = j.companies_id
             LEFT JOIN educations edu ON edu.id = j.education_id
             WHERE jac.candidate_id = ?
             ORDER BY jac.id DESC
             LIMIT 50`,
            [candidate.id],
          )
          .catch(() => []),
        this.db
          .query<any>(
            `SELECT jsh.id, jsh.job_id, jsh.created_at AS shortlisted_at,
                    j.job_role, j.job_type, j.annual_salary, j.vacancy_location_name, j.expire_on,
                    c.name AS company_name, c.logo AS company_logo,
                    edu.name AS education_name
             FROM job_shortlisted_candidates jsh
             JOIN jobs j ON j.id = jsh.job_id
             LEFT JOIN companies c ON c.id = j.companies_id
             LEFT JOIN educations edu ON edu.id = j.education_id
             WHERE jsh.candidate_id = ?
             ORDER BY jsh.id DESC
             LIMIT 50`,
            [candidate.id],
          )
          .catch(() => []),
        this.db
          .query<any>(
            `SELECT jsel.id, jsel.job_id, jsel.created_at AS updated_at,
                    j.job_role, j.job_type, j.annual_salary, j.vacancy_location_name, j.expire_on,
                    c.name AS company_name, c.logo AS company_logo, c.email AS company_email,
                    'Selected / Interview Ready' AS interview_stage
             FROM job_selected_candidates jsel
             JOIN jobs j ON j.id = jsel.job_id
             LEFT JOIN companies c ON c.id = j.companies_id
             WHERE jsel.candidate_id = ?
             ORDER BY jsel.id DESC
             LIMIT 50`,
            [candidate.id],
          )
          .catch(() => []),
      ]);

      appliedJobs = applied;
      shortlistedItems = shortlisted;
      interviews = selected;
    } else if (employer) {
      const [shortlistedEmp, selectedEmp, appliedEmp] = await Promise.all([
        this.db
          .query<any>(
            `SELECT jsh.id, jsh.job_id, jsh.candidate_id, jsh.created_at AS shortlisted_at,
                    j.job_role, j.vacancy_location_name,
                    u.name AS candidate_name, cand.location_name AS candidate_location
             FROM job_shortlisted_candidates jsh
             JOIN jobs j ON j.id = jsh.job_id
             JOIN candidate cand ON cand.id = jsh.candidate_id
             JOIN users u ON u.id = cand.user_id
             WHERE j.employer_id = ?
             ORDER BY jsh.id DESC
             LIMIT 50`,
            [employer.id],
          )
          .catch(() => []),
        this.db
          .query<any>(
            `SELECT jsel.id, jsel.job_id, jsel.candidate_id, jsel.created_at AS updated_at,
                    j.job_role, j.vacancy_location_name,
                    u.name AS candidate_name, cand.location_name AS candidate_location,
                    'Interview / Selected' AS interview_stage
             FROM job_selected_candidates jsel
             JOIN jobs j ON j.id = jsel.job_id
             JOIN candidate cand ON cand.id = jsel.candidate_id
             JOIN users u ON u.id = cand.user_id
             WHERE j.employer_id = ?
             ORDER BY jsel.id DESC
             LIMIT 50`,
            [employer.id],
          )
          .catch(() => []),
        this.db
          .query<any>(
            `SELECT jac.id, jac.job_id, jac.candidate_id, jac.created_at AS applied_at,
                    j.job_role, j.vacancy_location_name,
                    u.name AS candidate_name, cand.location_name AS candidate_location,
                    'Applicant' AS application_stage
             FROM job_applied_candidates jac
             JOIN jobs j ON j.id = jac.job_id
             JOIN candidate cand ON cand.id = jac.candidate_id
             JOIN users u ON u.id = cand.user_id
             WHERE j.employer_id = ?
             ORDER BY jac.id DESC
             LIMIT 50`,
            [employer.id],
          )
          .catch(() => []),
      ]);
      shortlistedItems = shortlistedEmp;
      interviews = selectedEmp;
      appliedJobs = appliedEmp;
    }

    return {
      roleMode: candidate ? 'candidate' : employer ? 'employer' : 'guest',
      interviews,
      shortlisted: shortlistedItems,
      appliedJobs,
      savedJobs,
      counts: {
        interviews: interviews.length,
        shortlisted: shortlistedItems.length,
        applied: appliedJobs.length,
        saved: savedJobs.length,
      },
    };
  }
}
