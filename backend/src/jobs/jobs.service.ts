import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

export interface JobSearchQuery {
  q?: string;
  location?: string;
  jobType?: string;
  industryId?: number;
  educationId?: number;
  experienceId?: number;
  skillId?: number;
  minSalary?: number;
  verified?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class JobsService {
  constructor(private readonly db: DatabaseService) {}

  async getPublicStats() {
    const [jobsRow, empRow, candRow, appsRow, ruleRow] = await Promise.all([
      this.db.queryOne<{ cnt: number }>(
        "SELECT COUNT(*) AS cnt FROM jobs WHERE status = 'active' AND (hide_job IS NULL OR hide_job = 1)",
      ),
      this.db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM employers WHERE status = 'active'"),
      this.db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM candidate WHERE status = 'active'"),
      this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM job_applied_candidates'),
      this.db
        .queryOne<any>('SELECT * FROM matching_rule_versions WHERE is_active = 1 ORDER BY id DESC LIMIT 1')
        .catch(() => null),
    ]);

    return {
      activeJobs: Number(jobsRow?.cnt ?? 0),
      verifiedEmployers: Number(empRow?.cnt ?? 0),
      activeCandidates: Number(candRow?.cnt ?? 0),
      totalApplications: Number(appsRow?.cnt ?? 0),
      activeRuleVersion: ruleRow?.version_name || 'v1.0-default',
      weights: {
        skills: Number(ruleRow?.weight_skills ?? 35),
        experience: Number(ruleRow?.weight_experience ?? 20),
        qualifications: Number(ruleRow?.weight_qualifications ?? 15),
        location: Number(ruleRow?.weight_location ?? 10),
        salary: Number(ruleRow?.weight_salary ?? 10),
        preferences: Number(ruleRow?.weight_preferences ?? 10),
      },
    };
  }

  async searchPublicJobs(filters: JobSearchQuery) {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(filters.limit) || 12));
    const offset = (page - 1) * limit;

    // Enforce active jobs and active KYC-verified employers
    const where: string[] = [
      "j.status = 'active'",
      '(j.hide_job IS NULL OR j.hide_job = 1)',
      "e.status = 'active'",
    ];
    const params: any[] = [];

    if (filters.verified) {
      where.push('c.is_empaneled = 1');
    }

    if (filters.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      where.push('(j.job_role LIKE ? OR j.job_description LIKE ? OR c.name LIKE ?)');
      params.push(term, term, term);
    }
    if (filters.location?.trim()) {
      const loc = `%${filters.location.trim()}%`;
      where.push('(j.vacancy_location_name LIKE ? OR c.district LIKE ? OR c.state LIKE ?)');
      params.push(loc, loc, loc);
    }
    if (filters.jobType?.trim()) {
      where.push('j.job_type LIKE ?');
      params.push(`%${filters.jobType.trim()}%`);
    }
    if (filters.industryId) {
      where.push('c.industry_id = ?');
      params.push(Number(filters.industryId));
    }
    if (filters.educationId) {
      where.push('j.education_id = ?');
      params.push(Number(filters.educationId));
    }
    if (filters.experienceId) {
      where.push('EXISTS (SELECT 1 FROM job_required_experiences jre WHERE jre.job_id = j.id AND jre.experience_id = ?)');
      params.push(Number(filters.experienceId));
    }
    if (filters.skillId) {
      where.push('EXISTS (SELECT 1 FROM job_required_skills jrs WHERE jrs.job_id = j.id AND jrs.skill_id = ?)');
      params.push(Number(filters.skillId));
    }
    if (filters.minSalary) {
      where.push('j.annual_salary >= ?');
      params.push(Number(filters.minSalary));
    }

    const whereSql = where.join(' AND ');

    const countRow = await this.db.queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total
       FROM jobs j
       LEFT JOIN employers e ON e.id = j.employer_id
       LEFT JOIN companies c ON c.id = j.companies_id
       WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRow?.total ?? 0);

    let rows: any[] = [];
    if (filters.sort === 'random' && total > 0) {
      const sampleSize = Math.min(120, Math.max(limit * 8, 40));
      const maxOffset = Math.max(0, total - sampleSize);
      const randOffset = maxOffset > 0 ? Math.floor(Math.random() * maxOffset) : 0;
      const pool = await this.db.query<any>(
        `SELECT j.id, j.unique_id, j.job_role, j.job_type, j.annual_salary, j.salary_options,
                j.preferred_age_from, j.preferred_age_to, j.no_of_vacancy,
                j.vacancy_location_name, j.vacancy_location_info, j.job_description,
                j.expire_on, j.status, j.is_paid_job, j.created_at,
                c.id AS company_id, c.name AS company_name, c.logo AS company_logo,
                c.district AS company_district, c.state AS company_state, c.is_empaneled,
                ind.name AS industry_name,
                edu.name AS education_name
         FROM jobs j
         LEFT JOIN employers e ON e.id = j.employer_id
         LEFT JOIN companies c ON c.id = j.companies_id
         LEFT JOIN industries ind ON ind.id = c.industry_id
         LEFT JOIN educations edu ON edu.id = j.education_id
         WHERE ${whereSql}
         ORDER BY j.id DESC
         LIMIT ? OFFSET ?`,
        [...params, sampleSize, randOffset],
      );
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const seenRoles = new Set<string>();
      for (const item of pool) {
        const roleKey = String(item.job_role || '').trim().toLowerCase();
        if (!roleKey || seenRoles.has(roleKey)) continue;
        seenRoles.add(roleKey);
        rows.push(item);
        if (rows.length >= limit) break;
      }
      if (rows.length < limit) {
        const usedIds = new Set(rows.map((r) => r.id));
        for (const item of pool) {
          if (!usedIds.has(item.id)) {
            rows.push(item);
            if (rows.length >= limit) break;
          }
        }
      }
    } else {
      rows = await this.db.query<any>(
        `SELECT j.id, j.unique_id, j.job_role, j.job_type, j.annual_salary, j.salary_options,
                j.preferred_age_from, j.preferred_age_to, j.no_of_vacancy,
                j.vacancy_location_name, j.vacancy_location_info, j.job_description,
                j.expire_on, j.status, j.is_paid_job, j.created_at,
                c.id AS company_id, c.name AS company_name, c.logo AS company_logo,
                c.district AS company_district, c.state AS company_state, c.is_empaneled,
                ind.name AS industry_name,
                edu.name AS education_name
         FROM jobs j
         LEFT JOIN employers e ON e.id = j.employer_id
         LEFT JOIN companies c ON c.id = j.companies_id
         LEFT JOIN industries ind ON ind.id = c.industry_id
         LEFT JOIN educations edu ON edu.id = j.education_id
         WHERE ${whereSql}
         ORDER BY j.id DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      );
    }

    return {
      items: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getHomeVerifiedHighlights() {
    const [candCountRow, vacRes] = await Promise.all([
      this.db.queryOne<{ cnt: number }>(
        "SELECT COUNT(*) AS cnt FROM candidate c JOIN users u ON u.id = c.user_id WHERE c.status = 'active' AND u.status = 'active' AND (c.hide_profile IS NULL OR c.hide_profile = 1) AND TRIM(COALESCE(u.name, '')) != ''",
      ),
      this.searchPublicJobs({ verified: true, sort: 'random', limit: 6, page: 1 }),
    ]);

    const candTotal = Number(candCountRow?.cnt ?? 0);
    const candPoolSize = Math.min(36, Math.max(12, candTotal));
    const candMaxOffset = Math.max(0, candTotal - candPoolSize);
    const candOffset = candMaxOffset > 0 ? Math.floor(Math.random() * candMaxOffset) : 0;

    const candPool = candTotal
      ? await this.db.query<any>(
          `SELECT c.id, u.name, c.image, c.age, c.dob, c.location_name, c.job_type, c.is_pro,
                  ed.name AS education_name, ex.name AS experience_name,
                  pres.name AS present_job_role, pref.name AS preferred_job_role
           FROM candidate c
           JOIN users u ON u.id = c.user_id
           LEFT JOIN educations ed ON ed.id = c.education_id
           LEFT JOIN experiences ex ON ex.id = c.experience_id
           LEFT JOIN job_roles pres ON pres.id = c.present_job_role_id
           LEFT JOIN job_roles pref ON pref.id = c.preferred_job_role_id
           WHERE c.status = 'active' AND u.status = 'active' AND (c.hide_profile IS NULL OR c.hide_profile = 1) AND TRIM(COALESCE(u.name, '')) != ''
           ORDER BY c.id DESC
           LIMIT ? OFFSET ?`,
          [candPoolSize, candOffset],
        )
      : [];

    for (let i = candPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candPool[i], candPool[j]] = [candPool[j], candPool[i]];
    }

    return {
      candidates: candPool.slice(0, 6),
      vacancies: vacRes.items.slice(0, 6),
    };
  }

  async getPublicReels() {
    const rows = await this.db
      .query<any>(
        `SELECT id, title, description, url, image, video_id, location_name, target, type
         FROM advertisements
         WHERE status = 'active'
         ORDER BY CASE
           WHEN type = 'reel' THEN 0
           WHEN video_id IS NOT NULL AND video_id != '' THEN 1
           ELSE 2
         END, id DESC
         LIMIT 12`,
      )
      .catch(() => []);
    return { items: rows };
  }

  async getFilterOptions() {
    const [industries, educations, experiences, topSkills, jobTypes, genders, categories] = await Promise.all([
      this.db.query("SELECT id, name FROM industries WHERE COALESCE(status, 'active') = 'active' ORDER BY name ASC"),
      this.db.query('SELECT id, name, weightage FROM educations ORDER BY weightage ASC, id ASC'),
      this.db.query('SELECT id, name, weightage FROM experiences ORDER BY weightage ASC, id ASC'),
      this.db.query("SELECT id, name FROM skills WHERE COALESCE(status, 'active') = 'active' ORDER BY name ASC LIMIT 120"),
      this.db
        .query<{ name: string }>(
          "SELECT DISTINCT job_type AS name FROM jobs WHERE status = 'active' AND job_type IS NOT NULL AND job_type != '' ORDER BY job_type ASC LIMIT 20",
        )
        .catch(() => []),
      this.db.query('SELECT id, name FROM genders ORDER BY id ASC').catch(() => []),
      this.db
        .query(
          `SELECT d.id, d.name, COUNT(djr.id) AS role_count
           FROM departments d
           LEFT JOIN department_job_roles djr ON djr.department_id = d.id
           WHERE COALESCE(d.status, 'active') = 'active'
           GROUP BY d.id, d.name
           ORDER BY d.name ASC`,
        )
        .catch(() => this.db.query('SELECT id, name, 0 AS role_count FROM departments ORDER BY name ASC').catch(() => [])),
    ]);
    return {
      industries,
      educations,
      experiences,
      skills: topSkills,
      jobTypes: jobTypes.map((j) => j.name),
      genders,
      categories,
    };
  }

  async getJobById(id: number) {
    const job = await this.db.queryOne<any>(
      `SELECT j.*, c.name AS company_name, c.logo AS company_logo, c.location_name AS company_location,
              c.district AS company_district, c.state AS company_state, c.is_empaneled,
              e.status AS employer_status,
              ind.name AS industry_name, edu.name AS education_name
       FROM jobs j
       LEFT JOIN employers e ON e.id = j.employer_id
       LEFT JOIN companies c ON c.id = j.companies_id
       LEFT JOIN industries ind ON ind.id = c.industry_id
       LEFT JOIN educations edu ON edu.id = j.education_id
       WHERE j.id = ? LIMIT 1`,
      [id],
    );
    if (!job) {
      throw new NotFoundException('Job not found');
    }

    const [skills, languages, experiences, requiredLicenses] = await Promise.all([
      this.db.query(
        `SELECT s.id, s.name FROM job_required_skills jrs
         JOIN skills s ON s.id = jrs.skill_id WHERE jrs.job_id = ?`,
        [id],
      ),
      this.db.query(
        `SELECT l.id, l.name FROM job_required_languages jrl
         JOIN languages l ON l.id = jrl.language_id WHERE jrl.job_id = ?`,
        [id],
      ),
      this.db.query(
        `SELECT e.id, e.name FROM job_required_experiences jre
         JOIN experiences e ON e.id = jre.experience_id WHERE jre.job_id = ?`,
        [id],
      ),
      this.db
        .query(
          `SELECT dl.id, dl.name FROM job_required_driving_licenses jrd
           JOIN driving_licenses dl ON dl.id = jrd.driving_license_id WHERE jrd.job_id = ?`,
          [id],
        )
        .catch(() => []),
    ]);

    return { ...job, skills, languages, experiences, requiredLicenses };
  }

  async getMyJobStatus(jobId: number, userId: number) {
    const [candidate, savedRow] = await Promise.all([
      this.db.queryOne<{ id: number }>(
        'SELECT id FROM candidate WHERE user_id = ? LIMIT 1',
        [userId],
      ),
      this.db.queryOne<{ id: number }>(
        'SELECT id FROM favorite_jobs WHERE user_id = ? AND job_id = ? LIMIT 1',
        [userId, jobId],
      ),
    ]);

    if (!candidate) {
      return {
        isCandidate: false,
        hasApplied: false,
        isSaved: Boolean(savedRow),
        applicationStage: null,
        appliedAt: null,
      };
    }

    const [applied, shortlisted, selected] = await Promise.all([
      this.db.queryOne<{ id: number; created_at: string }>(
        'SELECT id, created_at FROM job_applied_candidates WHERE candidate_id = ? AND job_id = ? LIMIT 1',
        [candidate.id, jobId],
      ),
      this.db.queryOne<{ id: number }>(
        'SELECT id FROM job_shortlisted_candidates WHERE candidate_id = ? AND job_id = ? LIMIT 1',
        [candidate.id, jobId],
      ),
      this.db.queryOne<{ id: number }>(
        'SELECT id FROM job_selected_candidates WHERE candidate_id = ? AND job_id = ? LIMIT 1',
        [candidate.id, jobId],
      ),
    ]);

    const applicationStage = selected
      ? 'Selected / Offer Issued'
      : shortlisted
        ? 'Shortlisted'
        : applied
          ? 'Applied'
          : null;

    return {
      isCandidate: true,
      hasApplied: Boolean(applied),
      isSaved: Boolean(savedRow),
      applicationStage,
      appliedAt: applied?.created_at || null,
    };
  }

  async toggleSaveJob(jobId: number, userId: number) {
    const job = await this.db.queryOne<any>('SELECT id FROM jobs WHERE id = ? LIMIT 1', [jobId]);
    if (!job) {
      throw new NotFoundException('Job not found');
    }

    const existing = await this.db.queryOne<{ id: number }>(
      'SELECT id FROM favorite_jobs WHERE user_id = ? AND job_id = ? LIMIT 1',
      [userId, jobId],
    );

    if (existing) {
      await this.db.execute('DELETE FROM favorite_jobs WHERE user_id = ? AND job_id = ?', [userId, jobId]);
      return { jobId, saved: false };
    }

    await this.db.execute(
      'INSERT INTO favorite_jobs (user_id, job_id, created_at, updated_at) VALUES (?, ?, NOW(), NOW())',
      [userId, jobId],
    );
    return { jobId, saved: true };
  }

  async applyToJob(jobId: number, userId: number) {
    const candidate = await this.db.queryOne<any>(
      'SELECT id FROM candidate WHERE user_id = ? LIMIT 1',
      [userId],
    );
    if (!candidate) {
      throw new BadRequestException('Please complete your candidate profile before applying');
    }

    const job = await this.db.queryOne<any>('SELECT id, status FROM jobs WHERE id = ? LIMIT 1', [jobId]);
    if (!job || job.status !== 'active') {
      throw new NotFoundException('Active job not found');
    }

    const existing = await this.db.queryOne<any>(
      'SELECT id FROM job_applied_candidates WHERE candidate_id = ? AND job_id = ? LIMIT 1',
      [candidate.id, jobId],
    );
    if (existing) {
      throw new BadRequestException('You have already applied to this job');
    }

    const result = await this.db.execute(
      'INSERT INTO job_applied_candidates (candidate_id, job_id, created_at, updated_at) VALUES (?, ?, NOW(), NOW())',
      [candidate.id, jobId],
    );

    return {
      applicationId: result.insertId,
      jobId,
      candidateId: candidate.id,
      status: 'applied',
    };
  }

  async getEmployerOverview(userId: number) {
    const user = await this.db.queryOne<any>(
      'SELECT id, name, email, mobile, role_id, status FROM users WHERE id = ? LIMIT 1',
      [userId],
    );
    const employer = await this.db.queryOne<any>(
      `SELECT e.*, c.name AS company_name, c.email AS company_email, c.location_name,
              c.district, c.state, c.industry_id, c.is_empaneled,
              ind.name AS industry_name
       FROM employers e
       JOIN companies c ON c.id = e.companies_id
       LEFT JOIN industries ind ON ind.id = c.industry_id
       WHERE e.user_id = ?
       ORDER BY e.id DESC LIMIT 1`,
      [userId],
    );

    if (!employer) {
      return { user, employer: null, jobs: [] };
    }

    const jobs = await this.db.query<any>(
      `SELECT j.id, j.unique_id, j.job_role, j.job_type, j.annual_salary, j.no_of_vacancy,
              j.vacancy_location_name, j.expire_on, j.status, j.created_at,
              (SELECT COUNT(*) FROM job_applied_candidates jac WHERE jac.job_id = j.id) AS applicant_count,
              (SELECT COUNT(*) FROM job_shortlisted_candidates jsc WHERE jsc.job_id = j.id) AS shortlisted_count,
              (SELECT COUNT(*) FROM job_selected_candidates jsel WHERE jsel.job_id = j.id) AS selected_count
       FROM jobs j
       WHERE j.employer_id = ?
       ORDER BY j.id DESC
       LIMIT 30`,
      [employer.id],
    );

    return { user, employer, jobs };
  }

  async saveEmployerCompany(
    userId: number,
    body: {
      companyName: string;
      companyEmail?: string;
      locationName: string;
      district?: string;
      state?: string;
      industryId?: number;
      contactName?: string;
    },
  ) {
    const cleanName = body.companyName?.trim();
    const cleanLoc = body.locationName?.trim();
    if (!cleanName) throw new BadRequestException('Company name is required');
    if (!cleanLoc) throw new BadRequestException('Company location is required');

    if (body.contactName?.trim()) {
      await this.db.execute('UPDATE users SET name = ?, updated_at = NOW() WHERE id = ?', [
        body.contactName.trim(),
        userId,
      ]);
    }

    const existing = await this.db.queryOne<any>(
      'SELECT id, companies_id, status FROM employers WHERE user_id = ? LIMIT 1',
      [userId],
    );

    if (existing) {
      await this.db.execute(
        `UPDATE companies
         SET name = ?, email = ?, location_name = ?, location_info = ?, district = ?, state = ?, industry_id = ?, updated_at = NOW()
         WHERE id = ?`,
        [
          cleanName,
          body.companyEmail?.trim() || null,
          cleanLoc,
          cleanLoc,
          body.district?.trim() || null,
          body.state?.trim() || null,
          body.industryId ? Number(body.industryId) : null,
          existing.companies_id,
        ],
      );
      return this.getEmployerOverview(userId);
    }

    const uidSuffix = String(Date.now()).slice(-6);
    const compRes = await this.db.execute(
      `INSERT INTO companies
       (unique_id, name, email, location_name, location_info, location_latitude, location_longitude, district, state, industry_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, '0', '0', ?, ?, ?, NOW(), NOW())`,
      [
        `COSABW${uidSuffix}`,
        cleanName,
        body.companyEmail?.trim() || null,
        cleanLoc,
        cleanLoc,
        body.district?.trim() || null,
        body.state?.trim() || null,
        body.industryId ? Number(body.industryId) : null,
      ],
    );

    await this.db.execute(
      `INSERT INTO employers
       (unique_id, user_id, companies_id, status, hide_profile, created_at, updated_at)
       VALUES (?, ?, ?, 'verification_pending', 0, NOW(), NOW())`,
      [`EMSABW${uidSuffix}`, userId, compRes.insertId],
    );

    return this.getEmployerOverview(userId);
  }

  async createEmployerJob(
    userId: number,
    body: {
      jobRole: string;
      jobType?: string;
      annualSalary?: number;
      noOfVacancy?: number;
      locationName: string;
      educationId?: number;
      description?: string;
      expireOn?: string;
    },
  ) {
    const employer = await this.db.queryOne<any>(
      'SELECT id, companies_id, status FROM employers WHERE user_id = ? LIMIT 1',
      [userId],
    );
    if (!employer) {
      throw new BadRequestException('Please complete your company profile first before posting a job');
    }

    const jobRole = body.jobRole?.trim();
    const locationName = body.locationName?.trim();
    if (!jobRole) throw new BadRequestException('Job title / role is required');
    if (!locationName) throw new BadRequestException('Job location is required');

    let eduId = body.educationId ? Number(body.educationId) : 0;
    if (!eduId) {
      const firstEdu = await this.db.queryOne<{ id: number }>('SELECT id FROM educations ORDER BY id ASC LIMIT 1');
      eduId = Number(firstEdu?.id || 1);
    }

    const uid = `JBSAB${String(Date.now()).slice(-7)}`;
    const initialStatus = employer.status === 'active' ? 'verification_pending' : 'employer_not_verified';
    const res = await this.db.execute(
      `INSERT INTO jobs
       (hide_job, unique_id, employer_id, companies_id, job_role, job_type, education_id,
        annual_salary, no_of_vacancy, vacancy_location_name, vacancy_location_info,
        vacancy_location_latitude, vacancy_location_longitude, preferred_age_from, preferred_age_to,
        job_description, expire_on, status, created_at, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '0', '0', 18, 60, ?, ?, ?, NOW(), NOW())`,
      [
        uid,
        employer.id,
        employer.companies_id,
        jobRole.slice(0, 100),
        (body.jobType || 'Full-time').trim(),
        eduId,
        body.annualSalary ? Number(body.annualSalary) : null,
        Math.max(1, Number(body.noOfVacancy || 1)),
        locationName,
        locationName,
        body.description?.trim() || null,
        body.expireOn || null,
        initialStatus,
      ],
    );

    return {
      id: res.insertId,
      uniqueId: uid,
      jobRole,
      status: initialStatus,
    };
  }
}
