import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { DatabaseService } from '../database/database.service';
import { DEFAULT_HARD_RULES, MatchingService, normalizeHardRules } from '../matching/matching.service';

@Injectable()
export class AdminService {
  private deptStatusEnsured = false;

  constructor(
    private readonly db: DatabaseService,
    private readonly matchingService: MatchingService,
  ) {}

  private async logAudit(userId: number, action: string, changes: Record<string, any>) {
    try {
      await this.db.execute(
        'INSERT INTO user_update_audits (user_id, action, changes, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())',
        [userId, action, JSON.stringify(changes)],
      );
    } catch {
      // Keep primary workflow resilient if audit table has different constraints
    }
  }

  async getKpis() {
    await this.ensureDepartmentsStatusColumn();

    const [
      usersRow,
      candidatesRow,
      employersRow,
      pendingEmployersRow,
      activeJobsRow,
      pendingJobsRow,
      applicationsRow,
      selectedRow,
      reportedJobsRow,
      reportedCandidatesRow,
      revenueRow,
      categoriesRow,
    ] = await Promise.all([
      this.db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM users WHERE status = 'active'"),
      this.db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM candidate WHERE status = 'active'"),
      this.db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM employers WHERE status = 'active'"),
      this.db.queryOne<{ cnt: number }>(
        "SELECT COUNT(*) AS cnt FROM employers WHERE status IN ('verification_pending', 'pending')",
      ),
      this.db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM jobs WHERE status = 'active'"),
      this.db.queryOne<{ cnt: number }>(
        "SELECT COUNT(*) AS cnt FROM jobs WHERE status IN ('verification_pending', 'pending', 'employer_not_verified')",
      ),
      this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM job_applied_candidates'),
      this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM job_selected_candidates'),
      this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM report_jobs WHERE is_resolved = 0'),
      this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM report_candidates WHERE is_resolved = 0'),
      this.db.queryOne<{ total: number }>(
        'SELECT COALESCE(SUM(amount), 0) AS total FROM subscription_payments',
      ),
      this.db.queryOne<{ cnt: number }>(
        "SELECT COUNT(*) AS cnt FROM departments WHERE COALESCE(status, 'active') != 'deleted'",
      ),
    ]);

    return {
      activeUsers: Number(usersRow?.cnt ?? 0),
      activeCandidates: Number(candidatesRow?.cnt ?? 0),
      activeEmployers: Number(employersRow?.cnt ?? 0),
      pendingEmployerVerifications: Number(pendingEmployersRow?.cnt ?? 0),
      activeJobs: Number(activeJobsRow?.cnt ?? 0),
      pendingJobModerations: Number(pendingJobsRow?.cnt ?? 0),
      totalApplications: Number(applicationsRow?.cnt ?? 0),
      totalPlacements: Number(selectedRow?.cnt ?? 0),
      unresolvedJobReports: Number(reportedJobsRow?.cnt ?? 0),
      unresolvedCandidateReports: Number(reportedCandidatesRow?.cnt ?? 0),
      totalSubscriptionRevenue: Number(revenueRow?.total ?? 0),
      totalCategories: Number(categoriesRow?.cnt ?? 0),
    };
  }

  async listEmployers(status?: string, q?: string, page = 1, limit = 15) {
    const safeLimit = Math.min(100, Math.max(1, limit || 15));
    const offset = (Math.max(1, page) - 1) * safeLimit;
    const where: string[] = ['1=1'];
    const params: any[] = [];

    if (status && status !== 'all') {
      if (status === 'pending_review') {
        where.push("e.status IN ('verification_pending', 'pending')");
      } else {
        where.push('e.status = ?');
        params.push(status);
      }
    }
    if (q?.trim()) {
      const term = `%${q.trim()}%`;
      where.push('(c.name LIKE ? OR u.name LIKE ? OR u.mobile LIKE ? OR c.email LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereSql = where.join(' AND ');
    const [countRow, rows] = await Promise.all([
      this.db.queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM employers e
         LEFT JOIN companies c ON c.id = e.companies_id
         LEFT JOIN users u ON u.id = e.user_id
         WHERE ${whereSql}`,
        params,
      ),
      this.db.query(
        `SELECT e.id, e.unique_id, e.status, e.blocked_reason, e.approved_date, e.created_at,
                u.name AS contact_name, u.mobile AS contact_mobile, u.email AS contact_email,
                c.id AS company_id, c.name AS company_name, c.email AS company_email,
                c.district, c.state, c.is_empaneled,
                c.docuement_1, c.docuement_2, c.docuement_3, c.docuement_4
         FROM employers e
         LEFT JOIN companies c ON c.id = e.companies_id
         LEFT JOIN users u ON u.id = e.user_id
         WHERE ${whereSql}
         ORDER BY e.id DESC
         LIMIT ? OFFSET ?`,
        [...params, safeLimit, offset],
      ),
    ]);

    return { items: rows, total: Number(countRow?.total ?? 0), page, limit: safeLimit };
  }

  async updateEmployerStatus(employerId: number, status: string, reason: string | undefined, adminUserId: number) {
    const allowed = new Set(['active', 'suspended', 'rejected', 'blocked', 'verification_pending']);
    if (!allowed.has(status)) {
      throw new BadRequestException('Invalid employer status');
    }

    const existing = await this.db.queryOne<any>('SELECT id, status FROM employers WHERE id = ? LIMIT 1', [
      employerId,
    ]);
    if (!existing) throw new NotFoundException('Employer not found');

    await this.db.execute(
      `UPDATE employers
       SET status = ?,
           blocked_reason = ?,
           approved_by = CASE WHEN ? = 'active' THEN ? ELSE approved_by END,
           approved_date = CASE WHEN ? = 'active' THEN NOW() ELSE approved_date END,
           updated_by = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [status, reason || null, status, adminUserId, status, adminUserId, employerId],
    );

    await this.logAudit(adminUserId, 'employer_status_update', {
      employerId,
      from: existing.status,
      to: status,
      reason: reason || null,
    });

    return { id: employerId, status };
  }

  async listJobs(status?: string, q?: string, page = 1, limit = 15) {
    const safeLimit = Math.min(100, Math.max(1, limit || 15));
    const offset = (Math.max(1, page) - 1) * safeLimit;
    const where: string[] = ['1=1'];
    const params: any[] = [];

    if (status && status !== 'all') {
      if (status === 'pending_review') {
        where.push("j.status IN ('verification_pending', 'pending', 'employer_not_verified')");
      } else {
        where.push('j.status = ?');
        params.push(status);
      }
    }
    if (q?.trim()) {
      const term = `%${q.trim()}%`;
      where.push('(j.job_role LIKE ? OR c.name LIKE ? OR j.vacancy_location_name LIKE ?)');
      params.push(term, term, term);
    }

    const whereSql = where.join(' AND ');
    const [countRow, rows] = await Promise.all([
      this.db.queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM jobs j
         LEFT JOIN companies c ON c.id = j.companies_id
         WHERE ${whereSql}`,
        params,
      ),
      this.db.query(
        `SELECT j.id, j.unique_id, j.job_role, j.job_type, j.annual_salary, j.no_of_vacancy,
                j.vacancy_location_name, j.status, j.hide_job, j.created_at,
                c.name AS company_name, c.district, c.state
         FROM jobs j
         LEFT JOIN companies c ON c.id = j.companies_id
         WHERE ${whereSql}
         ORDER BY j.id DESC
         LIMIT ? OFFSET ?`,
        [...params, safeLimit, offset],
      ),
    ]);

    return { items: rows, total: Number(countRow?.total ?? 0), page, limit: safeLimit };
  }

  async updateJobStatus(jobId: number, status: string, reason: string | undefined, adminUserId: number) {
    const allowed = new Set(['active', 'suspended', 'rejected', 'blocked', 'verification_pending', 'cancelled']);
    if (!allowed.has(status)) {
      throw new BadRequestException('Invalid job status');
    }
    const existing = await this.db.queryOne<any>('SELECT id, status FROM jobs WHERE id = ? LIMIT 1', [jobId]);
    if (!existing) throw new NotFoundException('Job not found');

    await this.db.execute(
      `UPDATE jobs
       SET status = ?,
           status_updated_by = ?,
           approved_date = CASE WHEN ? = 'active' THEN NOW() ELSE approved_date END,
           updated_at = NOW()
       WHERE id = ?`,
      [status, adminUserId, status, jobId],
    );

    await this.logAudit(adminUserId, 'job_status_update', {
      jobId,
      from: existing.status,
      to: status,
      reason: reason || null,
    });

    return { id: jobId, status };
  }

  async listCandidates(status?: string, q?: string, page = 1, limit = 15) {
    const safeLimit = Math.min(100, Math.max(1, limit || 15));
    const offset = (Math.max(1, page) - 1) * safeLimit;
    const where: string[] = ['1=1'];
    const params: any[] = [];

    if (status && status !== 'all') {
      where.push('c.status = ?');
      params.push(status);
    }
    if (q?.trim()) {
      const term = `%${q.trim()}%`;
      where.push('(u.name LIKE ? OR u.mobile LIKE ? OR c.email LIKE ? OR c.location_name LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereSql = where.join(' AND ');
    const [countRow, rows] = await Promise.all([
      this.db.queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM candidate c
         JOIN users u ON u.id = c.user_id
         WHERE ${whereSql}`,
        params,
      ),
      this.db.query(
        `SELECT c.id, c.unique_id, u.name, u.mobile, COALESCE(c.email, u.email) AS email,
                c.location_name, c.expected_salary, c.status, c.is_pro, c.created_at,
                edu.name AS education_name, exp.name AS experience_name
         FROM candidate c
         JOIN users u ON u.id = c.user_id
         LEFT JOIN educations edu ON edu.id = c.education_id
         LEFT JOIN experiences exp ON exp.id = c.experience_id
         WHERE ${whereSql}
         ORDER BY c.id DESC
         LIMIT ? OFFSET ?`,
        [...params, safeLimit, offset],
      ),
    ]);

    return { items: rows, total: Number(countRow?.total ?? 0), page, limit: safeLimit };
  }

  async updateCandidateStatus(candidateId: number, status: string, reason: string | undefined, adminUserId: number) {
    const allowed = new Set(['active', 'suspended', 'blocked', 'rejected']);
    if (!allowed.has(status)) throw new BadRequestException('Invalid candidate status');

    const existing = await this.db.queryOne<any>('SELECT id, status FROM candidate WHERE id = ? LIMIT 1', [
      candidateId,
    ]);
    if (!existing) throw new NotFoundException('Candidate not found');

    await this.db.execute(
      'UPDATE candidate SET status = ?, blocked_reason = ?, updated_by = ?, updated_at = NOW() WHERE id = ?',
      [status, reason || null, adminUserId, candidateId],
    );

    await this.logAudit(adminUserId, 'candidate_status_update', {
      candidateId,
      from: existing.status,
      to: status,
      reason: reason || null,
    });
    return { id: candidateId, status };
  }

  async getEmployerDetail(employerId: number) {
    const employer = await this.db.queryOne<any>(
      `SELECT e.id, e.unique_id, e.user_id, e.companies_id, e.enable_subscription,
              e.preferred_contact_is_whatsapp, e.preferred_contact_is_call, e.preferred_contact_is_in_app_chat,
              e.dnd_enable, e.status, e.hide_profile, e.blocked_reason, e.apply_now_button,
              e.approved_by, e.approved_date, e.created_at, e.updated_at,
              u.name AS contact_name, u.country_code, u.mobile AS contact_mobile, u.email AS contact_email, u.status AS user_status,
              c.id AS company_id, c.unique_id AS company_unique_id, c.name AS company_name, c.email AS company_email,
              c.logo AS company_logo, c.location_name, c.location_info, c.land_mark, c.street, c.post,
              c.district, c.state, c.pin, c.location_latitude, c.location_longitude,
              c.is_recruitment_agency, c.is_empaneled,
              c.docuement_1, c.docuement_2, c.docuement_3, c.docuement_4,
              ind.name AS industry_name, appU.name AS approved_by_name
       FROM employers e
       LEFT JOIN companies c ON c.id = e.companies_id
       LEFT JOIN users u ON u.id = e.user_id
       LEFT JOIN industries ind ON ind.id = c.industry_id
       LEFT JOIN users appU ON appU.id = e.approved_by
       WHERE e.id = ? LIMIT 1`,
      [employerId],
    );
    if (!employer) throw new NotFoundException('Employer not found');

    const [recentJobs, jobsCountRow, documents, remarks, activePlan] = await Promise.all([
      this.db.query<any>(
        `SELECT id, unique_id, job_role, job_type, annual_salary, no_of_vacancy, vacancy_location_name, status, created_at
         FROM jobs WHERE employer_id = ? ORDER BY id DESC LIMIT 10`,
        [employerId],
      ),
      this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM jobs WHERE employer_id = ?', [employerId]),
      employer.user_id
        ? this.db.query<any>(
            'SELECT id, document, path, s3_url, created_at FROM user_documents WHERE user_id = ? ORDER BY id DESC LIMIT 20',
            [employer.user_id],
          )
        : Promise.resolve([]),
      this.db.query<any>(
        `SELECT er.id, er.remark, er.created_at, ru.name AS created_by_name
         FROM employer_remarks er LEFT JOIN users ru ON ru.id = er.created_by
         WHERE er.employer_id = ? ORDER BY er.id DESC LIMIT 10`,
        [employerId],
      ),
      employer.user_id
        ? this.db.queryOne<any>(
            `SELECT eps.id, ep.name AS plan_name, eps.subscription_date, eps.expiry_date, eps.amount, eps.plan_validity, eps.status
             FROM employer_plan_subscriptions eps
             LEFT JOIN employer_plans ep ON ep.id = eps.plan_id
             WHERE eps.user_id = ? ORDER BY eps.id DESC LIMIT 1`,
            [employer.user_id],
          )
        : Promise.resolve(null),
    ]);

    return {
      ...employer,
      totalJobs: Number(jobsCountRow?.cnt ?? 0),
      recentJobs,
      documents,
      remarks,
      activePlan,
    };
  }

  async getJobDetail(jobId: number) {
    const job = await this.db.queryOne<any>(
      `SELECT j.id, j.unique_id, j.hide_job, j.employer_id, j.companies_id, j.job_role, j.job_type,
              j.annual_salary, j.salary_options, j.monthly_incentive, j.no_of_vacancy,
              j.vacancy_location_name, j.vacancy_location_info, j.vacancy_location_latitude, j.vacancy_location_longitude,
              j.preferred_age_from, j.preferred_age_to, j.job_description, j.companies_description,
              j.featured_from, j.featured_till, j.expire_on, j.status, j.candidate_selected_status,
              j.is_paid_job, j.approved_date, j.created_at, j.updated_at,
              c.name AS company_name, c.email AS company_email, c.district, c.state, c.is_empaneled,
              ind.name AS industry_name,
              e.status AS employer_status, u.name AS contact_name, u.mobile AS contact_mobile, u.email AS contact_email,
              edu.name AS education_name, ms.name AS marital_status_name, su.name AS updated_by_name
       FROM jobs j
       LEFT JOIN employers e ON e.id = j.employer_id
       LEFT JOIN companies c ON c.id = j.companies_id
       LEFT JOIN users u ON u.id = e.user_id
       LEFT JOIN industries ind ON ind.id = c.industry_id
       LEFT JOIN educations edu ON edu.id = j.education_id
       LEFT JOIN marital_status ms ON ms.id = j.preferred_marital_status_id
       LEFT JOIN users su ON su.id = j.status_updated_by
       WHERE j.id = ? LIMIT 1`,
      [jobId],
    );
    if (!job) throw new NotFoundException('Job not found');

    const [skills, languages, licenses, appliedRow, shortlistedRow, selectedRow, appliedCandidates, remarks] =
      await Promise.all([
        this.db.query<{ name: string }>(
          `SELECT s.name FROM job_required_skills jrs JOIN skills s ON s.id = jrs.skill_id WHERE jrs.job_id = ?`,
          [jobId],
        ),
        this.db.query<{ name: string }>(
          `SELECT l.name FROM job_required_languages jrl JOIN languages l ON l.id = jrl.language_id WHERE jrl.job_id = ?`,
          [jobId],
        ),
        this.db.query<{ name: string }>(
          `SELECT dl.name FROM job_required_driving_licenses jrd JOIN driving_licenses dl ON dl.id = jrd.driving_license_id WHERE jrd.job_id = ?`,
          [jobId],
        ),
        this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM job_applied_candidates WHERE job_id = ?', [jobId]),
        this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM job_shortlisted_candidates WHERE job_id = ?', [jobId]),
        this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM job_selected_candidates WHERE job_id = ?', [jobId]),
        this.db.query<any>(
          `SELECT jac.id, jac.candidate_id, jac.created_at AS applied_at,
                  u.name, u.mobile, c.location_name, edu.name AS education_name, exp.name AS experience_name,
                  CASE
                    WHEN jsel.id IS NOT NULL THEN 'Selected'
                    WHEN jsh.id IS NOT NULL THEN 'Shortlisted'
                    ELSE 'Applied'
                  END AS application_stage
           FROM job_applied_candidates jac
           JOIN candidate c ON c.id = jac.candidate_id
           JOIN users u ON u.id = c.user_id
           LEFT JOIN educations edu ON edu.id = c.education_id
           LEFT JOIN experiences exp ON exp.id = c.experience_id
           LEFT JOIN job_shortlisted_candidates jsh ON jsh.job_id = jac.job_id AND jsh.candidate_id = jac.candidate_id
           LEFT JOIN job_selected_candidates jsel ON jsel.job_id = jac.job_id AND jsel.candidate_id = jac.candidate_id
           WHERE jac.job_id = ?
           ORDER BY jac.id DESC LIMIT 25`,
          [jobId],
        ),
        this.db.query<any>(
          `SELECT jr.id, jr.remark, jr.created_at, ru.name AS created_by_name
           FROM job_remarks jr LEFT JOIN users ru ON ru.id = jr.created_by
           WHERE jr.job_id = ? ORDER BY jr.id DESC LIMIT 10`,
          [jobId],
        ),
      ]);

    return {
      ...job,
      requiredSkills: skills.map((s) => s.name),
      requiredLanguages: languages.map((l) => l.name),
      requiredLicenses: licenses.map((d) => d.name),
      pipeline: {
        applied: Number(appliedRow?.cnt ?? 0),
        shortlisted: Number(shortlistedRow?.cnt ?? 0),
        selected: Number(selectedRow?.cnt ?? 0),
      },
      appliedCandidates,
      remarks,
    };
  }

  async getCandidateDetail(candidateId: number) {
    const candidate = await this.db.queryOne<any>(
      `SELECT c.id, c.unique_id, c.user_id, c.id_proof, c.dob, c.age,
              c.annual_present_salary, c.expected_salary, c.expected_salary_options, c.monthly_incentive,
              c.location_name, c.location_info, c.location_latitude, c.location_longitude,
              c.preferred_contact_is_whatsapp, c.preferred_contact_is_call, c.preferred_contact_is_in_app_chat,
              c.dnd_enable, c.job_type, c.present_companies_name,
              c.featured_from, c.featured_till, c.image, c.status, c.hide_profile,
              c.candidate_selected_status, c.blocked_reason, c.is_pro, c.approved_date,
              c.created_at, c.updated_at,
              u.name, u.country_code, u.mobile, COALESCE(c.email, u.email) AS email, u.status AS user_status,
              g.name AS gender_name, edu.name AS education_name, exp.name AS experience_name,
              pcexp.name AS present_company_experience_name,
              pjr.name AS present_job_role, prefjr.name AS preferred_job_role,
              ms.name AS marital_status_name, jw.name AS join_within_name,
              appU.name AS approved_by_name
       FROM candidate c
       JOIN users u ON u.id = c.user_id
       LEFT JOIN genders g ON g.id = c.gender_id
       LEFT JOIN educations edu ON edu.id = c.education_id
       LEFT JOIN experiences exp ON exp.id = c.experience_id
       LEFT JOIN experiences pcexp ON pcexp.id = c.present_companies_experience_id
       LEFT JOIN job_roles pjr ON pjr.id = c.present_job_role_id
       LEFT JOIN job_roles prefjr ON prefjr.id = c.preferred_job_role_id
       LEFT JOIN marital_status ms ON ms.id = c.marital_status_id
       LEFT JOIN join_withins jw ON jw.id = c.join_within_id
       LEFT JOIN users appU ON appU.id = c.approved_by
       WHERE c.id = ? LIMIT 1`,
      [candidateId],
    );
    if (!candidate) throw new NotFoundException('Candidate not found');

    const [
      skills,
      languages,
      licenses,
      appliedRow,
      shortlistedRow,
      selectedRow,
      appliedJobs,
      documents,
      generatedCvs,
      remarks,
      activePlan,
    ] = await Promise.all([
      this.db.query<{ name: string }>(
        `SELECT s.name FROM candidate_skills cs JOIN skills s ON s.id = cs.skill_id WHERE cs.candidate_id = ?`,
        [candidateId],
      ),
      this.db.query<{ name: string }>(
        `SELECT l.name FROM candidate_known_languages ckl JOIN languages l ON l.id = ckl.language_id WHERE ckl.candidate_id = ?`,
        [candidateId],
      ),
      this.db.query<{ name: string }>(
        `SELECT dl.name FROM candidate_driving_licenses cdl JOIN driving_licenses dl ON dl.id = cdl.driving_license_id WHERE cdl.candidate_id = ?`,
        [candidateId],
      ),
      this.db.queryOne<{ cnt: number }>(
        'SELECT COUNT(*) AS cnt FROM job_applied_candidates WHERE candidate_id = ?',
        [candidateId],
      ),
      this.db.queryOne<{ cnt: number }>(
        'SELECT COUNT(*) AS cnt FROM job_shortlisted_candidates WHERE candidate_id = ?',
        [candidateId],
      ),
      this.db.queryOne<{ cnt: number }>(
        'SELECT COUNT(*) AS cnt FROM job_selected_candidates WHERE candidate_id = ?',
        [candidateId],
      ),
      this.db.query<any>(
        `SELECT jac.id, jac.job_id, jac.created_at AS applied_at,
                j.job_role, j.job_type, j.annual_salary, j.vacancy_location_name, j.status AS job_status,
                comp.name AS company_name,
                CASE
                  WHEN jsel.id IS NOT NULL THEN 'Selected'
                  WHEN jsh.id IS NOT NULL THEN 'Shortlisted'
                  ELSE 'Applied'
                END AS application_stage
         FROM job_applied_candidates jac
         JOIN jobs j ON j.id = jac.job_id
         LEFT JOIN companies comp ON comp.id = j.companies_id
         LEFT JOIN job_shortlisted_candidates jsh ON jsh.job_id = jac.job_id AND jsh.candidate_id = jac.candidate_id
         LEFT JOIN job_selected_candidates jsel ON jsel.job_id = jac.job_id AND jsel.candidate_id = jac.candidate_id
         WHERE jac.candidate_id = ?
         ORDER BY jac.id DESC LIMIT 25`,
        [candidateId],
      ),
      candidate.user_id
        ? this.db.query<any>(
            'SELECT id, document, path, s3_url, created_at FROM user_documents WHERE user_id = ? ORDER BY id DESC LIMIT 20',
            [candidate.user_id],
          )
        : Promise.resolve([]),
      this.db
        .query<any>(
          `SELECT id, version, template_key, title, summary_text, pdf_storage_path, is_active, created_at
           FROM generated_cvs WHERE candidate_id = ? ORDER BY version DESC, id DESC LIMIT 10`,
          [candidateId],
        )
        .catch(() => []),
      this.db.query<any>(
        `SELECT cr.id, cr.remark, cr.created_at, ru.name AS created_by_name
         FROM candidate_remarks cr LEFT JOIN users ru ON ru.id = cr.created_by
         WHERE cr.candidate_id = ? ORDER BY cr.id DESC LIMIT 10`,
        [candidateId],
      ),
      candidate.user_id
        ? this.db.queryOne<any>(
            `SELECT cps.id, cp.name AS plan_name, cps.subscription_date, cps.expiry_date, cps.amount, cps.plan_validity, cps.sub_via, cps.status
             FROM candidate_plan_subscriptions cps
             LEFT JOIN candidate_plans cp ON cp.id = cps.plan_id
             WHERE cps.user_id = ? ORDER BY cps.id DESC LIMIT 1`,
            [candidate.user_id],
          )
        : Promise.resolve(null),
    ]);

    return {
      ...candidate,
      skills: skills.map((s) => s.name),
      languages: languages.map((l) => l.name),
      licenses: licenses.map((d) => d.name),
      pipeline: {
        applied: Number(appliedRow?.cnt ?? 0),
        shortlisted: Number(shortlistedRow?.cnt ?? 0),
        selected: Number(selectedRow?.cnt ?? 0),
      },
      appliedJobs,
      documents,
      generatedCvs,
      remarks,
      activePlan,
    };
  }

  async getReports() {
    const [reportedJobs, reportedCandidates, grievances] = await Promise.all([
      this.db.query(
        `SELECT rj.*, j.job_role, u.name AS reporter_name
         FROM report_jobs rj
         LEFT JOIN jobs j ON j.id = rj.job_id
         LEFT JOIN users u ON u.id = rj.user_id
         ORDER BY rj.id DESC LIMIT 500`,
      ),
      this.db.query(
        `SELECT rc.*, u.name AS reporter_name, cu.name AS candidate_name
         FROM report_candidates rc
         LEFT JOIN users u ON u.id = rc.user_id
         LEFT JOIN candidate c ON c.id = rc.candidate_id
         LEFT JOIN users cu ON cu.id = c.user_id
         ORDER BY rc.id DESC LIMIT 500`,
      ),
      this.db
        .query(
          `SELECT cg.*,
                  COALESCE(NULLIF(cg.contact_name, ''), u.name) AS user_name,
                  COALESCE(NULLIF(cg.contact_mobile, ''), u.mobile) AS contact_mobile,
                  COALESCE(NULLIF(cg.contact_email, ''), u.email) AS contact_email
           FROM complaints_grievance cg
           LEFT JOIN users u ON u.id = cg.user_id
           ORDER BY cg.id DESC LIMIT 500`,
        )
        .catch(() =>
          this.db.query(
            `SELECT cg.*, u.name AS user_name, u.mobile AS contact_mobile, u.email AS contact_email
             FROM complaints_grievance cg
             LEFT JOIN users u ON u.id = cg.user_id
             ORDER BY cg.id DESC LIMIT 500`,
          ),
        ),
    ]);

    return { reportedJobs, reportedCandidates, grievances };
  }

  async resolveReport(kind: 'job' | 'candidate' | 'grievance', id: number, adminUserId: number) {
    if (kind === 'job') {
      await this.db.execute('UPDATE report_jobs SET is_viewed = 1, is_resolved = 1, updated_at = NOW() WHERE id = ?', [
        id,
      ]);
    } else if (kind === 'candidate') {
      await this.db.execute(
        'UPDATE report_candidates SET is_viewed = 1, is_resolved = 1, updated_at = NOW() WHERE id = ?',
        [id],
      );
    } else if (kind === 'grievance') {
      await this.db.execute("UPDATE complaints_grievance SET status = 'resolved', updated_at = NOW() WHERE id = ?", [
        id,
      ]);
    } else {
      throw new BadRequestException('Invalid report kind');
    }
    await this.logAudit(adminUserId, 'report_resolved', { kind, id });
    return { kind, id, resolved: true };
  }

  private async fetchRolesAndPermissions() {
    const [staffRoles, rolePermRows, distinctPermRows] = await Promise.all([
      this.db.query<any>(
        `SELECT r.id, r.name, r.type, COALESCE(r.status, 'active') AS status, r.created_by, r.created_at, r.updated_at,
                (SELECT COUNT(*) FROM permissions p WHERE p.role_id = r.id) AS permission_count,
                (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id AND u.status != 'deleted') AS staff_count
         FROM roles r
         WHERE r.type = 'private' AND r.name NOT IN ('User', 'Deleted', 'EXPIRED')
         ORDER BY r.id ASC`,
      ),
      this.db.query<{ role_id: number; permission: string }>(
        'SELECT role_id, permission FROM permissions ORDER BY permission ASC',
      ),
      this.db.query<{ permission: string }>(
        'SELECT DISTINCT permission FROM permissions ORDER BY permission ASC',
      ),
    ]);

    const permsByRole = new Map<number, string[]>();
    for (const row of rolePermRows) {
      const rid = Number(row.role_id);
      const list = permsByRole.get(rid) || [];
      list.push(row.permission);
      permsByRole.set(rid, list);
    }

    return {
      staffRoles: staffRoles.map((r) => ({
        ...r,
        permissions: permsByRole.get(Number(r.id)) || [],
      })),
      availablePermissions: distinctPermRows.map((d) => d.permission),
    };
  }

  async getStaffDirectory() {
    const [staffUsers, roleData] = await Promise.all([
      this.db.query<any>(
        `SELECT u.id, u.name, u.email, u.mobile, u.country_code, u.status, u.created_at, u.updated_at,
                r.id AS role_id, r.name AS role_name
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE r.type = 'private'
           AND r.name NOT IN ('User', 'Deleted', 'EXPIRED')
           AND u.status != 'deleted'
         ORDER BY u.id DESC`,
      ),
      this.fetchRolesAndPermissions(),
    ]);

    return {
      staffUsers,
      ...roleData,
    };
  }

  async getRolesDirectory() {
    const roleData = await this.fetchRolesAndPermissions();
    return {
      staffUsers: [],
      ...roleData,
    };
  }

  async createStaffMember(
    body: {
      name: string;
      email: string;
      mobile: string;
      password: string;
      roleId: number;
      status?: string;
    },
    adminUserId: number,
  ) {
    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const mobile = (body.mobile || '').replace(/\D/g, '');
    const password = body.password || '';
    const roleId = Number(body.roleId);
    const status = body.status || 'active';

    if (!name) throw new BadRequestException('Full name is required');
    if (!email || !email.includes('@')) throw new BadRequestException('Valid work email is required');
    if (mobile.length < 8 || mobile.length > 12) throw new BadRequestException('Enter an 8 to 12 digit mobile number');
    if (password.length < 6) throw new BadRequestException('Password must be at least 6 characters');
    if (!roleId) throw new BadRequestException('Please select a staff role');
    const allowedStatuses = new Set(['active', 'suspended', 'blocked']);
    if (!allowedStatuses.has(status)) throw new BadRequestException('Invalid staff status');

    const role = await this.db.queryOne<any>(
      `SELECT id, name, COALESCE(status, 'active') AS status FROM roles WHERE id = ? AND type = 'private' AND name NOT IN ('User', 'Deleted', 'EXPIRED') LIMIT 1`,
      [roleId],
    );
    if (!role) throw new BadRequestException('Selected role is not a valid staff role');
    if (role.status !== 'active') {
      throw new BadRequestException(`Role "${role.name}" is ${role.status}. Please activate it or choose an active role.`);
    }

    const duplicate = await this.db.queryOne<any>(
      "SELECT id FROM users WHERE (email = ? OR mobile = ?) AND status != 'deleted' LIMIT 1",
      [email, mobile],
    );
    if (duplicate) {
      throw new BadRequestException('An account with this email or mobile already exists');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const res = await this.db.execute(
      `INSERT INTO users (name, country_code, mobile, email, password, status, role_id, created_at, updated_at)
       VALUES (?, '91', ?, ?, ?, ?, ?, NOW(), NOW())`,
      [name, mobile, email, passwordHash, status, roleId],
    );

    await this.logAudit(adminUserId, 'staff_created', {
      staffUserId: res.insertId,
      name,
      email,
      roleId,
      roleName: role.name,
      status,
    });

    return {
      id: res.insertId,
      name,
      email,
      mobile,
      roleId,
      roleName: role.name,
      status,
    };
  }

  async updateStaffMember(
    staffId: number,
    body: {
      name: string;
      email: string;
      mobile: string;
      roleId: number;
      status?: string;
      password?: string;
    },
    adminUserId: number,
  ) {
    const existing = await this.db.queryOne<any>('SELECT id, status FROM users WHERE id = ? LIMIT 1', [staffId]);
    if (!existing) throw new NotFoundException('Staff account not found');

    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const mobile = (body.mobile || '').replace(/\D/g, '');
    const roleId = Number(body.roleId);
    const nextStatus = body.status || existing.status;

    if (!name) throw new BadRequestException('Full name is required');
    if (!email || !email.includes('@')) throw new BadRequestException('Valid work email is required');
    if (mobile.length < 8 || mobile.length > 12) throw new BadRequestException('Enter an 8 to 12 digit mobile number');
    if (!roleId) throw new BadRequestException('Please select a staff role');

    const allowedStatuses = new Set(['active', 'suspended', 'blocked']);
    if (!allowedStatuses.has(nextStatus)) throw new BadRequestException('Invalid staff status');
    if (staffId === adminUserId && nextStatus !== 'active') {
      throw new BadRequestException('You cannot suspend or block your own signed-in account');
    }

    const role = await this.db.queryOne<any>(
      `SELECT id, name FROM roles WHERE id = ? AND type = 'private' AND name NOT IN ('User', 'Deleted', 'EXPIRED') LIMIT 1`,
      [roleId],
    );
    if (!role) throw new BadRequestException('Selected role is not a valid staff role');

    const duplicate = await this.db.queryOne<any>(
      "SELECT id FROM users WHERE (email = ? OR mobile = ?) AND id != ? AND status != 'deleted' LIMIT 1",
      [email, mobile, staffId],
    );
    if (duplicate) {
      throw new BadRequestException('Another account already uses this email or mobile');
    }

    if (body.password && body.password.trim()) {
      if (body.password.trim().length < 6) {
        throw new BadRequestException('New password must be at least 6 characters');
      }
      const passwordHash = await bcrypt.hash(body.password.trim(), 10);
      await this.db.execute(
        `UPDATE users SET name = ?, email = ?, mobile = ?, role_id = ?, status = ?, password = ?, updated_at = NOW() WHERE id = ?`,
        [name, email, mobile, roleId, nextStatus, passwordHash, staffId],
      );
    } else {
      await this.db.execute(
        `UPDATE users SET name = ?, email = ?, mobile = ?, role_id = ?, status = ?, updated_at = NOW() WHERE id = ?`,
        [name, email, mobile, roleId, nextStatus, staffId],
      );
    }

    await this.logAudit(adminUserId, 'staff_updated', {
      staffUserId: staffId,
      name,
      email,
      roleId,
      roleName: role.name,
      status: nextStatus,
    });

    return { id: staffId, name, email, mobile, roleId, roleName: role.name, status: nextStatus };
  }

  async updateStaffStatus(staffId: number, status: string, adminUserId: number) {
    if (staffId === adminUserId) {
      throw new BadRequestException('You cannot change the status of your own signed-in account');
    }
    const allowed = new Set(['active', 'suspended', 'blocked']);
    if (!allowed.has(status)) throw new BadRequestException('Invalid staff status');

    const existing = await this.db.queryOne<any>('SELECT id, name, status FROM users WHERE id = ? LIMIT 1', [staffId]);
    if (!existing) throw new NotFoundException('Staff account not found');

    await this.db.execute('UPDATE users SET status = ?, updated_at = NOW() WHERE id = ?', [status, staffId]);
    await this.logAudit(adminUserId, 'staff_status_update', {
      staffUserId: staffId,
      name: existing.name,
      from: existing.status,
      to: status,
    });
    return { id: staffId, status };
  }

  async deleteStaffMember(staffId: number, adminUserId: number) {
    if (staffId === adminUserId) {
      throw new BadRequestException('You cannot delete your own signed-in account');
    }
    const existing = await this.db.queryOne<any>('SELECT id, name, email FROM users WHERE id = ? LIMIT 1', [staffId]);
    if (!existing) throw new NotFoundException('Staff account not found');

    try {
      await this.db.execute('DELETE FROM users WHERE id = ?', [staffId]);
    } catch {
      // Fall back to soft delete if historical foreign keys reference this user
      await this.db.execute("UPDATE users SET status = 'deleted', updated_at = NOW() WHERE id = ?", [staffId]);
    }

    await this.logAudit(adminUserId, 'staff_deleted', {
      staffUserId: staffId,
      name: existing.name,
      email: existing.email,
    });
    return { id: staffId, deleted: true };
  }

  async createStaffRole(body: { name: string; status?: string; permissions?: string[] }, adminUserId: number) {
    const name = body.name?.trim();
    if (!name) throw new BadRequestException('Role name is required');

    const status = body.status || 'active';
    const allowedStatuses = new Set(['active', 'suspended', 'inactive']);
    if (!allowedStatuses.has(status)) throw new BadRequestException('Invalid role status');

    const dup = await this.db.queryOne<any>(
      "SELECT id FROM roles WHERE LOWER(name) = LOWER(?) AND type = 'private' LIMIT 1",
      [name],
    );
    if (dup) throw new BadRequestException(`Role "${name}" already exists`);

    const res = await this.db.execute(
      `INSERT INTO roles (name, type, status, created_by, created_at, updated_at) VALUES (?, 'private', ?, 'admin', NOW(), NOW())`,
      [name, status],
    );
    const roleId = res.insertId;
    const perms = Array.from(new Set((body.permissions || []).map((p) => String(p).trim()).filter(Boolean)));
    for (const perm of perms) {
      await this.db.execute('INSERT INTO permissions (role_id, permission) VALUES (?, ?)', [roleId, perm]);
    }

    await this.logAudit(adminUserId, 'role_created', { roleId, name, status, permissionCount: perms.length });
    return { id: roleId, name, status, permissionCount: perms.length };
  }

  async updateStaffRole(roleId: number, body: { name: string; status?: string; permissions?: string[] }, adminUserId: number) {
    const existing = await this.db.queryOne<any>(
      "SELECT id, name, COALESCE(status, 'active') AS status FROM roles WHERE id = ? AND type = 'private' LIMIT 1",
      [roleId],
    );
    if (!existing) throw new NotFoundException('Role not found');

    const name = body.name?.trim();
    if (!name) throw new BadRequestException('Role name is required');

    const nextStatus = body.status || existing.status || 'active';
    const allowedStatuses = new Set(['active', 'suspended', 'inactive']);
    if (!allowedStatuses.has(nextStatus)) throw new BadRequestException('Invalid role status');
    if (roleId === 1 && nextStatus !== 'active') {
      throw new BadRequestException('Core Super Admin role must remain active');
    }

    const dup = await this.db.queryOne<any>(
      "SELECT id FROM roles WHERE LOWER(name) = LOWER(?) AND type = 'private' AND id != ? LIMIT 1",
      [name, roleId],
    );
    if (dup) throw new BadRequestException(`Role "${name}" already exists`);

    await this.db.execute('UPDATE roles SET name = ?, status = ?, updated_at = NOW() WHERE id = ?', [
      name,
      nextStatus,
      roleId,
    ]);
    if (Array.isArray(body.permissions)) {
      await this.db.execute('DELETE FROM permissions WHERE role_id = ?', [roleId]);
      const perms = Array.from(new Set(body.permissions.map((p) => String(p).trim()).filter(Boolean)));
      for (const perm of perms) {
        await this.db.execute('INSERT INTO permissions (role_id, permission) VALUES (?, ?)', [roleId, perm]);
      }
    }

    await this.logAudit(adminUserId, 'role_updated', {
      roleId,
      name,
      status: nextStatus,
      permissionCount: body.permissions?.length ?? undefined,
    });
    return { id: roleId, name, status: nextStatus };
  }

  async updateStaffRoleStatus(roleId: number, status: string, adminUserId: number) {
    if (roleId === 1) {
      throw new BadRequestException('Core Super Admin role status cannot be changed');
    }
    const allowed = new Set(['active', 'suspended', 'inactive']);
    if (!allowed.has(status)) throw new BadRequestException('Invalid role status');

    const existing = await this.db.queryOne<any>(
      "SELECT id, name, COALESCE(status, 'active') AS status FROM roles WHERE id = ? AND type = 'private' AND name NOT IN ('User', 'Deleted', 'EXPIRED') LIMIT 1",
      [roleId],
    );
    if (!existing) throw new NotFoundException('Role not found');

    await this.db.execute('UPDATE roles SET status = ?, updated_at = NOW() WHERE id = ?', [status, roleId]);
    await this.logAudit(adminUserId, 'role_status_update', {
      roleId,
      name: existing.name,
      from: existing.status,
      to: status,
    });
    return { id: roleId, status };
  }

  async deleteStaffRole(roleId: number, adminUserId: number) {
    if (roleId === 1) {
      throw new BadRequestException('Core Super Admin role cannot be deleted');
    }
    const existing = await this.db.queryOne<any>(
      "SELECT id, name FROM roles WHERE id = ? AND type = 'private' AND name NOT IN ('User', 'Deleted', 'EXPIRED') LIMIT 1",
      [roleId],
    );
    if (!existing) throw new NotFoundException('Role not found');

    const assignedRow = await this.db.queryOne<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM users WHERE role_id = ? AND status != 'deleted'",
      [roleId],
    );
    if (Number(assignedRow?.cnt ?? 0) > 0) {
      throw new BadRequestException('Cannot delete a role currently assigned to staff members');
    }

    await this.db.execute('DELETE FROM permissions WHERE role_id = ?', [roleId]);
    try {
      await this.db.execute('DELETE FROM roles WHERE id = ?', [roleId]);
    } catch {
      await this.db.execute("UPDATE roles SET name = 'EXPIRED', updated_at = NOW() WHERE id = ?", [roleId]);
    }

    await this.logAudit(adminUserId, 'role_deleted', { roleId, name: existing.name });
    return { id: roleId, deleted: true };
  }

  private async ensureDepartmentsStatusColumn() {
    if (this.deptStatusEnsured) return;
    try {
      const col = await this.db.queryOne<any>(
        `SELECT COLUMN_NAME
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'departments' AND COLUMN_NAME = 'status'
         LIMIT 1`,
      );
      if (!col) {
        await this.db.execute("ALTER TABLE departments ADD COLUMN status VARCHAR(32) NOT NULL DEFAULT 'active'");
      }
      this.deptStatusEnsured = true;
    } catch {
      // Fall back gracefully if schema privileges are restricted
    }
  }

  private resolveTaxonomyTable(type: string): 'skills' | 'industries' | 'job_roles' | 'departments' {
    if (type === 'skills' || type === 'industries' || type === 'job_roles') return type;
    if (type === 'categories') return 'departments';
    throw new BadRequestException('Unsupported taxonomy type');
  }

  async getTaxonomies() {
    await this.ensureDepartmentsStatusColumn();
    const [skills, industries, roles, categories] = await Promise.all([
      this.db.query(
        "SELECT id, name, COALESCE(status, 'active') AS status, created_at, updated_at FROM skills WHERE COALESCE(status, 'active') != 'deleted' ORDER BY id DESC",
      ),
      this.db.query(
        "SELECT id, name, COALESCE(status, 'active') AS status, created_at, updated_at FROM industries WHERE COALESCE(status, 'active') != 'deleted' ORDER BY name ASC",
      ),
      this.db.query(
        "SELECT id, name, label, COALESCE(status, 'active') AS status, created_at, updated_at FROM job_roles WHERE COALESCE(status, 'active') != 'deleted' ORDER BY id DESC",
      ),
      this.db.query(
        `SELECT d.id, d.name, COALESCE(d.status, 'active') AS status, d.created_at, d.updated_at,
                COUNT(djr.id) AS role_count
         FROM departments d
         LEFT JOIN department_job_roles djr ON djr.department_id = d.id
         WHERE COALESCE(d.status, 'active') != 'deleted'
         GROUP BY d.id, d.name, d.status, d.created_at, d.updated_at
         ORDER BY d.name ASC`,
      ),
    ]);
    return { skills, industries, jobRoles: roles, categories };
  }

  async addTaxonomyItem(
    type: 'skills' | 'industries' | 'job_roles' | 'categories',
    body: { name: string; label?: string; status?: string },
    adminUserId?: number,
  ) {
    const table = this.resolveTaxonomyTable(type);
    if (table === 'departments') await this.ensureDepartmentsStatusColumn();
    const clean = body.name?.trim();
    if (!clean) throw new BadRequestException('Name is required');
    if (clean.length > 50) throw new BadRequestException('Name must be 50 characters or fewer');

    const status = body.status || 'active';
    const allowedStatuses = new Set(['active', 'suspended', 'inactive']);
    if (!allowedStatuses.has(status)) throw new BadRequestException('Invalid status');

    const dup = await this.db.queryOne<any>(
      `SELECT id FROM ${table} WHERE LOWER(name) = LOWER(?) AND COALESCE(status, 'active') != 'deleted' LIMIT 1`,
      [clean],
    );
    if (dup) throw new BadRequestException(`"${clean}" already exists in ${type}`);

    let insertId = 0;
    if (table === 'skills') {
      const res = await this.db.execute(
        'INSERT INTO skills (name, status, created_at, updated_at) VALUES (?, ?, NOW(), NOW())',
        [clean, status],
      );
      insertId = res.insertId;
    } else if (table === 'industries') {
      const res = await this.db.execute(
        'INSERT INTO industries (name, status, image, created_at, updated_at) VALUES (?, ?, "", NOW(), NOW())',
        [clean, status],
      );
      insertId = res.insertId;
    } else if (table === 'departments') {
      const res = await this.db.execute(
        'INSERT INTO departments (name, status, created_at, updated_at) VALUES (?, ?, NOW(), NOW())',
        [clean, status],
      );
      insertId = res.insertId;
    } else {
      const labelClean = (body.label?.trim() || clean).slice(0, 50);
      const res = await this.db.execute(
        'INSERT INTO job_roles (name, status, label, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())',
        [clean, status, labelClean],
      );
      insertId = res.insertId;
    }

    if (adminUserId) {
      await this.logAudit(adminUserId, 'taxonomy_created', { type: table, id: insertId, name: clean, status });
    }
    return { id: insertId, name: clean, status };
  }

  async updateTaxonomyItem(
    type: 'skills' | 'industries' | 'job_roles' | 'categories',
    id: number,
    body: { name: string; label?: string; status?: string },
    adminUserId: number,
  ) {
    const table = this.resolveTaxonomyTable(type);
    if (table === 'departments') await this.ensureDepartmentsStatusColumn();
    const existing = await this.db.queryOne<any>(
      `SELECT id, name, COALESCE(status, 'active') AS status FROM ${table} WHERE id = ? AND COALESCE(status, 'active') != 'deleted' LIMIT 1`,
      [id],
    );
    if (!existing) throw new NotFoundException('Taxonomy entry not found');

    const clean = body.name?.trim();
    if (!clean) throw new BadRequestException('Name is required');
    if (clean.length > 50) throw new BadRequestException('Name must be 50 characters or fewer');

    const nextStatus = body.status || existing.status || 'active';
    const allowedStatuses = new Set(['active', 'suspended', 'inactive']);
    if (!allowedStatuses.has(nextStatus)) throw new BadRequestException('Invalid status');

    const dup = await this.db.queryOne<any>(
      `SELECT id FROM ${table} WHERE LOWER(name) = LOWER(?) AND id != ? AND COALESCE(status, 'active') != 'deleted' LIMIT 1`,
      [clean, id],
    );
    if (dup) throw new BadRequestException(`Another entry named "${clean}" already exists`);

    if (table === 'job_roles') {
      const labelClean = (body.label?.trim() || clean).slice(0, 50);
      await this.db.execute(`UPDATE job_roles SET name = ?, label = ?, status = ?, updated_at = NOW() WHERE id = ?`, [
        clean,
        labelClean,
        nextStatus,
        id,
      ]);
    } else {
      await this.db.execute(`UPDATE ${table} SET name = ?, status = ?, updated_at = NOW() WHERE id = ?`, [
        clean,
        nextStatus,
        id,
      ]);
    }

    await this.logAudit(adminUserId, 'taxonomy_updated', { type: table, id, name: clean, status: nextStatus });
    return { id, name: clean, status: nextStatus };
  }

  async updateTaxonomyStatus(
    type: 'skills' | 'industries' | 'job_roles' | 'categories',
    id: number,
    status: string,
    adminUserId: number,
  ) {
    const table = this.resolveTaxonomyTable(type);
    if (table === 'departments') await this.ensureDepartmentsStatusColumn();
    const allowedStatuses = new Set(['active', 'suspended', 'inactive']);
    if (!allowedStatuses.has(status)) throw new BadRequestException('Invalid status');

    const existing = await this.db.queryOne<any>(
      `SELECT id, name, COALESCE(status, 'active') AS status FROM ${table} WHERE id = ? AND COALESCE(status, 'active') != 'deleted' LIMIT 1`,
      [id],
    );
    if (!existing) throw new NotFoundException('Taxonomy entry not found');

    await this.db.execute(`UPDATE ${table} SET status = ?, updated_at = NOW() WHERE id = ?`, [status, id]);
    await this.logAudit(adminUserId, 'taxonomy_status_update', {
      type: table,
      id,
      name: existing.name,
      from: existing.status,
      to: status,
    });
    return { id, status };
  }

  async deleteTaxonomyItem(type: 'skills' | 'industries' | 'job_roles' | 'categories', id: number, adminUserId: number) {
    const table = this.resolveTaxonomyTable(type);
    if (table === 'departments') await this.ensureDepartmentsStatusColumn();
    const existing = await this.db.queryOne<any>(
      `SELECT id, name FROM ${table} WHERE id = ? AND COALESCE(status, 'active') != 'deleted' LIMIT 1`,
      [id],
    );
    if (!existing) throw new NotFoundException('Taxonomy entry not found');

    try {
      await this.db.execute(`DELETE FROM ${table} WHERE id = ?`, [id]);
    } catch {
      await this.db.execute(`UPDATE ${table} SET status = 'deleted', updated_at = NOW() WHERE id = ?`, [id]);
    }

    await this.logAudit(adminUserId, 'taxonomy_deleted', { type: table, id, name: existing.name });
    return { id, deleted: true };
  }

  private async ensureMatchingRuleVersionsTable() {
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS \`matching_rule_versions\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`version_name\` VARCHAR(64) NOT NULL,
        \`weight_skills\` TINYINT UNSIGNED NOT NULL DEFAULT 35,
        \`weight_experience\` TINYINT UNSIGNED NOT NULL DEFAULT 20,
        \`weight_qualifications\` TINYINT UNSIGNED NOT NULL DEFAULT 15,
        \`weight_location\` TINYINT UNSIGNED NOT NULL DEFAULT 10,
        \`weight_salary\` TINYINT UNSIGNED NOT NULL DEFAULT 10,
        \`weight_preferences\` TINYINT UNSIGNED NOT NULL DEFAULT 10,
        \`hard_rules_json\` JSON NULL,
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 0,
        \`created_by\` BIGINT UNSIGNED NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const activeCount = await this.db.queryOne<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM matching_rule_versions',
    );
    if (!Number(activeCount?.cnt || 0)) {
      await this.db.execute(
        `INSERT INTO matching_rule_versions
         (version_name, weight_skills, weight_experience, weight_qualifications, weight_location, weight_salary, weight_preferences, hard_rules_json, is_active, created_at)
         VALUES ('v1.0-default', 35, 20, 15, 10, 10, 10, ?, 1, NOW())`,
        [JSON.stringify(DEFAULT_HARD_RULES)],
      );
    }
  }

  async getMatchingRules() {
    let extensionTableReady = true;
    let versions: any[] = [];
    try {
      await this.ensureMatchingRuleVersionsTable();
      const rawRows = await this.db.query<any>(
        `SELECT m.*, u.name AS created_by_name
         FROM matching_rule_versions m
         LEFT JOIN users u ON u.id = m.created_by
         ORDER BY m.id DESC
         LIMIT 30`,
      );
      versions = rawRows.map((row) => ({
        ...row,
        hardRules: normalizeHardRules(row.hard_rules_json),
      }));
    } catch {
      extensionTableReady = false;
      versions = [
        {
          id: 0,
          version_name: 'v1.0-default (Fallback)',
          weight_skills: 35,
          weight_experience: 20,
          weight_qualifications: 15,
          weight_location: 10,
          weight_salary: 10,
          weight_preferences: 10,
          hardRules: { ...DEFAULT_HARD_RULES },
          is_active: 1,
        },
      ];
    }

    const [aiService, sampleJobs, poolCounts] = await Promise.all([
      this.matchingService.getAiServiceStatus(),
      this.db
        .query<any>(
          `SELECT j.id, j.job_role, j.vacancy_location_name, j.annual_salary, c.name AS company_name
           FROM jobs j
           LEFT JOIN companies c ON c.id = j.companies_id
           WHERE j.status = 'active'
           ORDER BY j.id DESC
           LIMIT 15`,
        )
        .catch(() => []),
      this.db
        .queryOne<{ activeCandidates: number; activeJobs: number }>(
          `SELECT
             (SELECT COUNT(*) FROM candidate WHERE status = 'active') AS activeCandidates,
             (SELECT COUNT(*) FROM jobs WHERE status = 'active') AS activeJobs`,
        )
        .catch(() => ({ activeCandidates: 0, activeJobs: 0 })),
    ]);

    return {
      extensionTableReady,
      versions,
      aiService,
      sampleJobs,
      poolStats: {
        activeCandidates: Number(poolCounts?.activeCandidates ?? 0),
        activeJobs: Number(poolCounts?.activeJobs ?? 0),
      },
    };
  }

  async createMatchingRuleVersion(
    body: {
      versionName: string;
      skills: number;
      experience: number;
      qualifications: number;
      location: number;
      salary: number;
      preferences: number;
      hardRules?: any;
    },
    adminUserId: number,
  ) {
    const cleanName = String(body.versionName || '').trim();
    if (!cleanName) throw new BadRequestException('Version name is required');
    if (cleanName.length > 64) throw new BadRequestException('Version name must be 64 characters or fewer');

    const weights = [
      Number(body.skills),
      Number(body.experience),
      Number(body.qualifications),
      Number(body.location),
      Number(body.salary),
      Number(body.preferences),
    ];
    if (weights.some((w) => Number.isNaN(w) || w < 0 || w > 100)) {
      throw new BadRequestException('Each weight must be a number between 0 and 100');
    }

    const total = weights.reduce((a, b) => a + b, 0);
    if (total !== 100) {
      throw new BadRequestException(`Weights must sum to 100 (currently ${total})`);
    }

    const hardRules = normalizeHardRules(body.hardRules);
    await this.ensureMatchingRuleVersionsTable();

    await this.db.execute('UPDATE matching_rule_versions SET is_active = 0');
    const res = await this.db.execute(
      `INSERT INTO matching_rule_versions
       (version_name, weight_skills, weight_experience, weight_qualifications, weight_location, weight_salary, weight_preferences, hard_rules_json, is_active, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, NOW())`,
      [
        cleanName,
        weights[0],
        weights[1],
        weights[2],
        weights[3],
        weights[4],
        weights[5],
        JSON.stringify(hardRules),
        adminUserId,
      ],
    );

    await this.logAudit(adminUserId, 'matching_rule_created', {
      id: res.insertId,
      versionName: cleanName,
      weights: body,
      hardRules,
    });
    return { id: res.insertId, versionName: cleanName, hardRules, isActive: true };
  }

  async activateMatchingRuleVersion(id: number, adminUserId: number) {
    await this.ensureMatchingRuleVersionsTable();
    const existing = await this.db.queryOne<any>(
      'SELECT id, version_name FROM matching_rule_versions WHERE id = ? LIMIT 1',
      [id],
    );
    if (!existing) throw new NotFoundException(`Matching rule version #${id} not found`);

    await this.db.execute('UPDATE matching_rule_versions SET is_active = 0');
    await this.db.execute('UPDATE matching_rule_versions SET is_active = 1 WHERE id = ?', [id]);
    await this.logAudit(adminUserId, 'matching_rule_activated', { id, versionName: existing.version_name });
    return { id, versionName: existing.version_name, isActive: true };
  }

  async deleteMatchingRuleVersion(id: number, adminUserId: number) {
    await this.ensureMatchingRuleVersionsTable();
    const existing = await this.db.queryOne<any>(
      'SELECT id, version_name, is_active FROM matching_rule_versions WHERE id = ? LIMIT 1',
      [id],
    );
    if (!existing) throw new NotFoundException(`Matching rule version #${id} not found`);
    if (existing.is_active) {
      throw new BadRequestException('Cannot delete the currently active scoring rule. Activate another version first.');
    }

    await this.db.execute('DELETE FROM matching_rule_versions WHERE id = ?', [id]);
    await this.logAudit(adminUserId, 'matching_rule_deleted', { id, versionName: existing.version_name });
    return { id, deleted: true };
  }

  async getSubscriptionsAndRevenue() {
    const [
      candidatePlans,
      employerPlans,
      generalPlans,
      subSummaryRow,
      featuredSummaryRow,
      candSubsRow,
      empSubsRow,
      enquiryCountRow,
      recentPayments,
    ] = await Promise.all([
      this.db.query('SELECT * FROM candidate_plans ORDER BY id ASC'),
      this.db.query('SELECT * FROM employer_plans ORDER BY id ASC'),
      this.db.query('SELECT * FROM plans ORDER BY id ASC'),
      this.db.queryOne<any>(
        `SELECT COUNT(*) AS totalTransactions,
                SUM(CASE WHEN LOWER(COALESCE(status, '')) = 'success' THEN 1 ELSE 0 END) AS successfulTransactions,
                SUM(CASE WHEN LOWER(COALESCE(status, '')) IN ('failure', 'cancelled') THEN 1 ELSE 0 END) AS failedTransactions,
                COALESCE(SUM(CASE WHEN LOWER(COALESCE(status, '')) = 'success' THEN amount ELSE 0 END), 0) AS verifiedRevenue,
                COALESCE(SUM(CASE WHEN LOWER(COALESCE(status, '')) = 'success' THEN COALESCE(tax, 0) ELSE 0 END), 0) AS totalTaxCollected
         FROM subscription_payments`,
      ),
      this.db.queryOne<any>(
        `SELECT COUNT(*) AS totalFeatured,
                COALESCE(SUM(CASE WHEN LOWER(COALESCE(status, '')) = 'success' THEN amount ELSE 0 END), 0) AS featuredRevenue
         FROM payments`,
      ),
      this.db.queryOne<any>(
        `SELECT COUNT(*) AS totalCandSubs,
                SUM(CASE WHEN expiry_date >= CURDATE() THEN 1 ELSE 0 END) AS activeCandSubs
         FROM candidate_plan_subscriptions`,
      ),
      this.db.queryOne<any>(
        `SELECT COUNT(*) AS totalEmpSubs,
                SUM(CASE WHEN expiry_date >= CURDATE() THEN 1 ELSE 0 END) AS activeEmpSubs
         FROM employer_plan_subscriptions`,
      ),
      this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM payment_enquiry'),
      this.db.query(
        `SELECT sp.id, sp.user_id, u.name AS user_name, u.email AS user_email, u.mobile AS user_mobile,
                sp.plan_id, sp.reference, sp.reference_id, sp.payment_gateway, sp.amount,
                sp.order_id, sp.tracking_id, sp.bank_ref_no, sp.payment_mode, sp.card_name,
                sp.status, sp.invoice_number, sp.state, sp.tax, sp.cgst, sp.sgst, sp.igst, sp.mode,
                sp.created_at, sp.updated_at
         FROM subscription_payments sp
         LEFT JOIN users u ON u.id = sp.user_id
         ORDER BY sp.id DESC LIMIT 15`,
      ),
    ]);

    return {
      candidatePlans,
      employerPlans,
      generalPlans,
      recentPayments,
      summary: {
        verifiedRevenue: Number(subSummaryRow?.verifiedRevenue ?? 0),
        totalTaxCollected: Number(subSummaryRow?.totalTaxCollected ?? 0),
        featuredRevenue: Number(featuredSummaryRow?.featuredRevenue ?? 0),
        totalTransactions: Number(subSummaryRow?.totalTransactions ?? 0),
        successfulTransactions: Number(subSummaryRow?.successfulTransactions ?? 0),
        failedTransactions: Number(subSummaryRow?.failedTransactions ?? 0),
        totalFeatured: Number(featuredSummaryRow?.totalFeatured ?? 0),
        totalCandidateSubs: Number(candSubsRow?.totalCandSubs ?? 0),
        activeCandidateSubs: Number(candSubsRow?.activeCandSubs ?? 0),
        totalEmployerSubs: Number(empSubsRow?.totalEmpSubs ?? 0),
        activeEmployerSubs: Number(empSubsRow?.activeEmpSubs ?? 0),
        totalEnquiries: Number(enquiryCountRow?.cnt ?? 0),
      },
    };
  }

  async listBillingRecords(
    tab: 'payments' | 'candidate_subs' | 'employer_subs' | 'featured' | 'enquiries' = 'payments',
    status?: string,
    q?: string,
    page = 1,
    limit = 15,
  ) {
    const safeLimit = Math.min(100, Math.max(1, limit || 15));
    const offset = (Math.max(1, page) - 1) * safeLimit;
    const where: string[] = ['1=1'];
    const params: any[] = [];
    const cleanQ = q?.trim();
    const cleanStatus = status && status !== 'all' ? status.trim() : '';

    if (tab === 'candidate_subs') {
      if (cleanStatus === 'active') {
        where.push('cps.expiry_date >= CURDATE()');
      } else if (cleanStatus === 'expired') {
        where.push('cps.expiry_date < CURDATE()');
      } else if (cleanStatus === 'success') {
        where.push("LOWER(COALESCE(cps.status, '')) = 'success'");
      }
      if (cleanQ) {
        const term = `%${cleanQ}%`;
        where.push('(u.name LIKE ? OR u.email LIKE ? OR u.mobile LIKE ? OR cp.name LIKE ? OR cps.sub_via LIKE ?)');
        params.push(term, term, term, term, term);
      }
      const whereSql = where.join(' AND ');
      const [countRow, items] = await Promise.all([
        this.db.queryOne<{ total: number }>(
          `SELECT COUNT(*) AS total
           FROM candidate_plan_subscriptions cps
           LEFT JOIN users u ON u.id = cps.user_id
           LEFT JOIN candidate_plans cp ON cp.id = cps.plan_id
           WHERE ${whereSql}`,
          params,
        ),
        this.db.query(
          `SELECT cps.id, cps.user_id, u.name AS user_name, u.email AS user_email, u.mobile AS user_mobile,
                  cps.plan_id, cp.name AS plan_name, cps.subscription_date, cps.expiry_date,
                  cps.amount, cps.plan_validity, cps.status, cps.sub_payment_id, cps.sub_via,
                  cps.created_at, cps.updated_at
           FROM candidate_plan_subscriptions cps
           LEFT JOIN users u ON u.id = cps.user_id
           LEFT JOIN candidate_plans cp ON cp.id = cps.plan_id
           WHERE ${whereSql}
           ORDER BY cps.id DESC
           LIMIT ? OFFSET ?`,
          [...params, safeLimit, offset],
        ),
      ]);
      return { tab, items, total: Number(countRow?.total ?? 0), page, limit: safeLimit };
    }

    if (tab === 'employer_subs') {
      if (cleanStatus === 'active') {
        where.push('eps.expiry_date >= CURDATE()');
      } else if (cleanStatus === 'expired') {
        where.push('eps.expiry_date < CURDATE()');
      } else if (cleanStatus === 'success') {
        where.push("LOWER(COALESCE(eps.status, '')) = 'success'");
      }
      if (cleanQ) {
        const term = `%${cleanQ}%`;
        where.push('(u.name LIKE ? OR u.email LIKE ? OR u.mobile LIKE ? OR comp.name LIKE ? OR ep.name LIKE ?)');
        params.push(term, term, term, term, term);
      }
      const whereSql = where.join(' AND ');
      const [countRow, items] = await Promise.all([
        this.db.queryOne<{ total: number }>(
          `SELECT COUNT(*) AS total
           FROM employer_plan_subscriptions eps
           LEFT JOIN users u ON u.id = eps.user_id
           LEFT JOIN employers e ON e.user_id = eps.user_id
           LEFT JOIN companies comp ON comp.id = e.companies_id
           LEFT JOIN employer_plans ep ON ep.id = eps.plan_id
           WHERE ${whereSql}`,
          params,
        ),
        this.db.query(
          `SELECT eps.id, eps.user_id, u.name AS user_name, u.email AS user_email, u.mobile AS user_mobile,
                  comp.name AS company_name, eps.plan_id, ep.name AS plan_name,
                  eps.subscription_date, eps.expiry_date, eps.amount, eps.plan_validity,
                  eps.status, eps.sub_payment_id, eps.created_at, eps.updated_at
           FROM employer_plan_subscriptions eps
           LEFT JOIN users u ON u.id = eps.user_id
           LEFT JOIN employers e ON e.user_id = eps.user_id
           LEFT JOIN companies comp ON comp.id = e.companies_id
           LEFT JOIN employer_plans ep ON ep.id = eps.plan_id
           WHERE ${whereSql}
           ORDER BY eps.id DESC
           LIMIT ? OFFSET ?`,
          [...params, safeLimit, offset],
        ),
      ]);
      return { tab, items, total: Number(countRow?.total ?? 0), page, limit: safeLimit };
    }

    if (tab === 'featured') {
      if (cleanStatus) {
        where.push("LOWER(COALESCE(p.status, '')) = LOWER(?)");
        params.push(cleanStatus);
      }
      if (cleanQ) {
        const term = `%${cleanQ}%`;
        where.push('(u.name LIKE ? OR u.email LIKE ? OR u.mobile LIKE ? OR p.order_id LIKE ? OR p.tracking_id LIKE ? OR p.reference LIKE ?)');
        params.push(term, term, term, term, term, term);
      }
      const whereSql = where.join(' AND ');
      const [countRow, items] = await Promise.all([
        this.db.queryOne<{ total: number }>(
          `SELECT COUNT(*) AS total FROM payments p LEFT JOIN users u ON u.id = p.user_id WHERE ${whereSql}`,
          params,
        ),
        this.db.query(
          `SELECT p.id, p.user_id, u.name AS user_name, u.email AS user_email, u.mobile AS user_mobile,
                  p.reference, p.reference_id, p.plan_price_id, p.featured_from, p.featured_till,
                  p.payment_gateway, p.amount, p.order_id, p.tracking_id, p.bank_ref_no,
                  p.payment_mode, p.card_name, p.status, p.created_at, p.updated_at
           FROM payments p
           LEFT JOIN users u ON u.id = p.user_id
           WHERE ${whereSql}
           ORDER BY p.id DESC
           LIMIT ? OFFSET ?`,
          [...params, safeLimit, offset],
        ),
      ]);
      return { tab, items, total: Number(countRow?.total ?? 0), page, limit: safeLimit };
    }

    if (tab === 'enquiries') {
      if (cleanQ) {
        const term = `%${cleanQ}%`;
        where.push('(u.name LIKE ? OR u.email LIKE ? OR u.mobile LIKE ? OR pe.enquiry_type LIKE ? OR pe.message LIKE ?)');
        params.push(term, term, term, term, term);
      }
      const whereSql = where.join(' AND ');
      const [countRow, items] = await Promise.all([
        this.db.queryOne<{ total: number }>(
          `SELECT COUNT(*) AS total FROM payment_enquiry pe LEFT JOIN users u ON u.id = pe.user_id WHERE ${whereSql}`,
          params,
        ),
        this.db.query(
          `SELECT pe.id, pe.user_id, u.name AS user_name, u.email AS user_email, u.mobile AS user_mobile,
                  pe.user_role, r.name AS role_name, pe.enquiry_type, pe.job_id,
                  pe.status, pe.message, pe.created_at, pe.updated_at
           FROM payment_enquiry pe
           LEFT JOIN users u ON u.id = pe.user_id
           LEFT JOIN roles r ON r.id = pe.user_role
           WHERE ${whereSql}
           ORDER BY pe.id DESC
           LIMIT ? OFFSET ?`,
          [...params, safeLimit, offset],
        ),
      ]);
      return { tab, items, total: Number(countRow?.total ?? 0), page, limit: safeLimit };
    }

    // Default: 'payments' (subscription_payments)
    if (cleanStatus) {
      if (cleanStatus === 'initiated') {
        where.push("LOWER(COALESCE(sp.status, '')) IN ('initiated', 'initiatedd')");
      } else {
        where.push("LOWER(COALESCE(sp.status, '')) = LOWER(?)");
        params.push(cleanStatus);
      }
    }
    if (cleanQ) {
      const term = `%${cleanQ}%`;
      where.push(
        '(u.name LIKE ? OR u.email LIKE ? OR u.mobile LIKE ? OR sp.order_id LIKE ? OR sp.invoice_number LIKE ? OR sp.tracking_id LIKE ? OR sp.bank_ref_no LIKE ?)',
      );
      params.push(term, term, term, term, term, term, term);
    }
    const whereSql = where.join(' AND ');
    const [countRow, items] = await Promise.all([
      this.db.queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM subscription_payments sp LEFT JOIN users u ON u.id = sp.user_id WHERE ${whereSql}`,
        params,
      ),
      this.db.query(
        `SELECT sp.id, sp.user_id, u.name AS user_name, u.email AS user_email, u.mobile AS user_mobile,
                sp.plan_id,
                COALESCE(
                  CASE
                    WHEN LOWER(COALESCE(sp.reference, '')) LIKE '%employer%' THEN ep.name
                    WHEN LOWER(COALESCE(sp.reference, '')) LIKE '%candidate%' THEN cp.name
                    ELSE COALESCE(cp.name, ep.name)
                  END,
                  pl.name,
                  sp.reference
                ) AS plan_name,
                sp.reference, sp.reference_id, sp.payment_gateway, sp.amount,
                sp.order_id, sp.tracking_id, sp.bank_ref_no, sp.payment_mode, sp.card_name,
                sp.status, sp.invoice_number, sp.state, sp.tax, sp.cgst, sp.sgst, sp.igst, sp.mode,
                sp.created_at, sp.updated_at
         FROM subscription_payments sp
         LEFT JOIN users u ON u.id = sp.user_id
         LEFT JOIN candidate_plans cp ON cp.id = sp.plan_id
         LEFT JOIN employer_plans ep ON ep.id = sp.plan_id
         LEFT JOIN plans pl ON pl.id = sp.plan_id
         WHERE ${whereSql}
         ORDER BY sp.id DESC
         LIMIT ? OFFSET ?`,
        [...params, safeLimit, offset],
      ),
    ]);
    return { tab: 'payments', items, total: Number(countRow?.total ?? 0), page, limit: safeLimit };
  }

  async getAuditLogs() {
    return this.db.query(
      `SELECT a.id, a.user_id, u.name AS user_name, a.action, a.changes, a.created_at
       FROM user_update_audits a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.id DESC LIMIT 50`,
    );
  }

  async getNotifications() {
    const [pendingEmployers, pendingJobs, jobReports, candReports, grievances, audits] = await Promise.all([
      this.db.query<any>(
        `SELECT e.id, e.status, e.created_at, c.name AS company_name, u.name AS contact_name
         FROM employers e
         LEFT JOIN companies c ON c.id = e.companies_id
         LEFT JOIN users u ON u.id = e.user_id
         WHERE e.status IN ('verification_pending', 'pending')
         ORDER BY e.id DESC LIMIT 12`,
      ),
      this.db.query<any>(
        `SELECT j.id, j.job_role, j.status, j.created_at, c.name AS company_name
         FROM jobs j
         LEFT JOIN companies c ON c.id = j.companies_id
         WHERE j.status IN ('verification_pending', 'pending', 'employer_not_verified')
         ORDER BY j.id DESC LIMIT 12`,
      ),
      this.db.query<any>(
        `SELECT rj.id, rj.subject, rj.comment, rj.created_at, j.job_role, u.name AS reporter_name
         FROM report_jobs rj
         LEFT JOIN jobs j ON j.id = rj.job_id
         LEFT JOIN users u ON u.id = rj.user_id
         WHERE rj.is_resolved = 0
         ORDER BY rj.id DESC LIMIT 10`,
      ),
      this.db.query<any>(
        `SELECT rc.id, rc.subject, rc.comment, rc.created_at, u.name AS reporter_name, cu.name AS candidate_name
         FROM report_candidates rc
         LEFT JOIN users u ON u.id = rc.user_id
         LEFT JOIN candidate c ON c.id = rc.candidate_id
         LEFT JOIN users cu ON cu.id = c.user_id
         WHERE rc.is_resolved = 0
         ORDER BY rc.id DESC LIMIT 10`,
      ),
      this.db
        .query<any>(
          `SELECT cg.id, cg.type, cg.topic, cg.query, COALESCE(cg.status, 'open') AS status, cg.created_at,
                  COALESCE(NULLIF(cg.contact_name, ''), u.name) AS user_name,
                  COALESCE(NULLIF(cg.contact_mobile, ''), u.mobile) AS contact_mobile,
                  COALESCE(NULLIF(cg.contact_email, ''), u.email) AS contact_email
           FROM complaints_grievance cg
           LEFT JOIN users u ON u.id = cg.user_id
           WHERE COALESCE(cg.status, 'open') != 'resolved'
           ORDER BY cg.id DESC LIMIT 15`,
        )
        .catch(() =>
          this.db.query<any>(
            `SELECT cg.id, cg.type, cg.topic, cg.query, COALESCE(cg.status, 'open') AS status, cg.created_at, u.name AS user_name, u.mobile AS contact_mobile, u.email AS contact_email
             FROM complaints_grievance cg
             LEFT JOIN users u ON u.id = cg.user_id
             WHERE COALESCE(cg.status, 'open') != 'resolved'
             ORDER BY cg.id DESC LIMIT 15`,
          ),
        ),
      this.db.query<any>(
        `SELECT a.id, a.action, a.created_at, u.name AS user_name
         FROM user_update_audits a
         LEFT JOIN users u ON u.id = a.user_id
         ORDER BY a.id DESC LIMIT 8`,
      ),
    ]);

    const items = [
      ...pendingEmployers.map((e) => ({
        id: `employer-${e.id}`,
        category: 'employer' as const,
        severity: 'warning' as const,
        title: `Employer KYC Review: ${e.company_name || e.contact_name || `Employer #${e.id}`}`,
        description: `Verification pending${e.contact_name ? ` · Contact: ${e.contact_name}` : ''}`,
        route: '/employers?status=pending_review',
        createdAt: e.created_at,
      })),
      ...pendingJobs.map((j) => ({
        id: `job-${j.id}`,
        category: 'job' as const,
        severity: 'warning' as const,
        title: `Job Pending Approval: ${j.job_role || `Job #${j.id}`}`,
        description: `${j.company_name || 'Employer'} posted a vacancy (${j.status})`,
        route: '/jobs?status=pending_review',
        createdAt: j.created_at,
      })),
      ...jobReports.map((r) => ({
        id: `report-job-${r.id}`,
        category: 'report' as const,
        severity: 'danger' as const,
        title: `Reported Job: ${r.job_role || `Report #${r.id}`}`,
        description: r.subject || r.comment || `Reported by ${r.reporter_name || 'User'}`,
        route: '/reports/jobs',
        createdAt: r.created_at,
      })),
      ...candReports.map((r) => ({
        id: `report-cand-${r.id}`,
        category: 'report' as const,
        severity: 'danger' as const,
        title: `Reported Candidate: ${r.candidate_name || `Report #${r.id}`}`,
        description: r.subject || r.comment || `Reported by ${r.reporter_name || 'User'}`,
        route: '/reports/candidates',
        createdAt: r.created_at,
      })),
      ...grievances.map((g) => {
        const contactParts = [g.user_name || 'Guest Visitor', g.contact_mobile, g.contact_email].filter(Boolean).join(' · ');
        const prefix =
          g.type === 'contact' ? 'New Contact Message' : g.type === 'support' ? 'New Support Ticket' : 'Support / Grievance';
        return {
          id: `grievance-${g.id}`,
          category: 'support' as const,
          severity: 'warning' as const,
          title: `${prefix} #${g.id}: ${g.topic || 'Inquiry'}`,
          description: `${contactParts}${g.query ? ` — ${String(g.query).slice(0, 90)}` : ''}`,
          route: '/reports/grievances',
          createdAt: g.created_at,
        };
      }),
      ...audits.map((a) => ({
        id: `audit-${a.id}`,
        category: 'audit' as const,
        severity: 'info' as const,
        title: `Admin Event: ${String(a.action || 'update').replace(/_/g, ' ')}`,
        description: `Performed by ${a.user_name || 'Admin'}`,
        route: '/audits',
        createdAt: a.created_at,
      })),
    ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    return {
      summary: {
        total: items.length,
        employers: pendingEmployers.length,
        jobs: pendingJobs.length,
        reports: jobReports.length + candReports.length + grievances.length,
        support: grievances.length,
        audits: audits.length,
      },
      items,
    };
  }

  private normalizeReelPayload(body: {
    title?: string;
    description?: string;
    videoUrl?: string;
    image?: string;
    locationName?: string;
    target?: string;
    type?: string;
    status?: string;
    priority?: number;
  }) {
    const title = String(body?.title || '').trim().slice(0, 100);
    if (!title) throw new BadRequestException('Reel title is required');

    const description = String(body?.description || '').trim() || null;
    const rawLink = String(body?.videoUrl || '').trim();
    const url = rawLink ? rawLink.slice(0, 255) : null;
    const videoId = rawLink ? rawLink.slice(0, 100) : null;
    const image = String(body?.image || '').trim() || null;
    const locationName = String(body?.locationName || '').trim().slice(0, 250) || 'Kerala, India';
    const target = ['candidate', 'employer', 'all'].includes(String(body?.target || '').toLowerCase())
      ? String(body.target).toLowerCase()
      : 'candidate';
    const type = ['reel', 'slider'].includes(String(body?.type || '').toLowerCase())
      ? String(body.type).toLowerCase()
      : 'reel';
    const status = String(body?.status || 'active').toLowerCase() === 'inactive' ? 'inactive' : 'active';
    const priority = Number.isFinite(Number(body?.priority)) ? Math.max(0, Number(body.priority)) : 1;

    return { title, description, url, videoId, image, locationName, target, type, status, priority };
  }

  async listReels() {
    const items = await this.db
      .query<any>(
        `SELECT id, title, description, url, image, video_id, location_name, target, type, priority, status, created_at, updated_at
         FROM advertisements
         WHERE COALESCE(status, 'active') != 'deleted'
         ORDER BY CASE WHEN type = 'reel' THEN 0 WHEN video_id IS NOT NULL AND video_id != '' THEN 1 ELSE 2 END, id DESC
         LIMIT 100`,
      )
      .catch(() => []);
    return { items };
  }

  async createReel(body: any, adminUserId: number) {
    const data = this.normalizeReelPayload(body);
    const res = await this.db.execute(
      `INSERT INTO advertisements
       (user_id, target, title, description, url, image, video_id, location_name, location_latitude, location_longitude, type, share_ad, priority, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, '10.8505', '76.2711', ?, 1, ?, ?, NOW(), NOW())`,
      [
        adminUserId,
        data.target,
        data.title,
        data.description,
        data.url,
        data.image,
        data.videoId,
        data.locationName,
        data.type,
        data.priority,
        data.status,
      ],
    );

    await this.logAudit(adminUserId, 'reel_created', { reelId: res.insertId, title: data.title, type: data.type, status: data.status });
    return { id: res.insertId, title: data.title, status: data.status };
  }

  async updateReel(id: number, body: any, adminUserId: number) {
    const existing = await this.db.queryOne<any>('SELECT id FROM advertisements WHERE id = ? LIMIT 1', [id]);
    if (!existing) throw new NotFoundException('Reel not found');

    const data = this.normalizeReelPayload(body);
    await this.db.execute(
      `UPDATE advertisements
       SET target = ?, title = ?, description = ?, url = ?, image = ?, video_id = ?, location_name = ?, type = ?, priority = ?, status = ?, updated_at = NOW()
       WHERE id = ?`,
      [
        data.target,
        data.title,
        data.description,
        data.url,
        data.image,
        data.videoId,
        data.locationName,
        data.type,
        data.priority,
        data.status,
        id,
      ],
    );

    await this.logAudit(adminUserId, 'reel_updated', { reelId: id, title: data.title, status: data.status });
    return { id, title: data.title, status: data.status };
  }

  async updateReelStatus(id: number, status: string, adminUserId: number) {
    const next = status === 'inactive' ? 'inactive' : 'active';
    const existing = await this.db.queryOne<any>('SELECT id, title FROM advertisements WHERE id = ? LIMIT 1', [id]);
    if (!existing) throw new NotFoundException('Reel not found');

    await this.db.execute('UPDATE advertisements SET status = ?, updated_at = NOW() WHERE id = ?', [next, id]);
    await this.logAudit(adminUserId, 'reel_status_update', { reelId: id, title: existing.title, status: next });
    return { id, status: next };
  }

  async deleteReel(id: number, adminUserId: number) {
    const existing = await this.db.queryOne<any>('SELECT id, title FROM advertisements WHERE id = ? LIMIT 1', [id]);
    if (!existing) throw new NotFoundException('Reel not found');

    try {
      await this.db.execute('DELETE FROM advertisement_views WHERE advertisement_id = ?', [id]).catch(() => undefined);
      await this.db.execute('DELETE FROM advertisements WHERE id = ?', [id]);
    } catch {
      await this.db.execute("UPDATE advertisements SET status = 'deleted', updated_at = NOW() WHERE id = ?", [id]);
    }
    await this.logAudit(adminUserId, 'reel_deleted', { reelId: id, title: existing.title });
    return { id, deleted: true };
  }
}
