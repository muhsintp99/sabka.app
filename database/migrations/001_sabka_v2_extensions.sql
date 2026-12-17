-- SABKA v2 Extensions for MySQL 8.0 (sabkaworld_db)
-- Safe, additive migrations that preserve all 99 existing tables & IDs.

CREATE TABLE IF NOT EXISTS `user_consents` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `consent_type` VARCHAR(64) NOT NULL, -- 'terms_privacy', 'ai_cv_processing', 'profile_visibility', 'contact_sharing'
  `version` VARCHAR(32) NOT NULL DEFAULT '1.0',
  `granted` TINYINT(1) NOT NULL DEFAULT 1,
  `ip_address` VARCHAR(64) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_consents_user` (`user_id`, `consent_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cv_uploads` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `original_filename` VARCHAR(255) NOT NULL,
  `mime_type` VARCHAR(128) NOT NULL,
  `file_size_bytes` BIGINT UNSIGNED NOT NULL,
  `storage_path` VARCHAR(512) NOT NULL,
  `malware_scan_status` ENUM('pending', 'clean', 'infected', 'failed') NOT NULL DEFAULT 'pending',
  `extraction_status` ENUM('pending', 'completed', 'needs_review', 'failed') NOT NULL DEFAULT 'pending',
  `extracted_json` JSON NULL,
  `flagged_fields_json` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cv_uploads_candidate` (`candidate_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `candidate_educations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `qualification` VARCHAR(128) NOT NULL,
  `degree` VARCHAR(191) NOT NULL,
  `institution` VARCHAR(255) NOT NULL,
  `completion_year` SMALLINT UNSIGNED NULL,
  `grade_or_percentage` VARCHAR(64) NULL,
  `is_additional` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cand_edu_candidate` (`candidate_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `candidate_work_experiences` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `employer_name` VARCHAR(255) NOT NULL,
  `designation` VARCHAR(191) NOT NULL,
  `is_internship` TINYINT(1) NOT NULL DEFAULT 0,
  `start_date` DATE NULL,
  `end_date` DATE NULL,
  `is_current` TINYINT(1) NOT NULL DEFAULT 0,
  `achievements` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cand_exp_candidate` (`candidate_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `candidate_projects` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `role` VARCHAR(191) NULL,
  `description` TEXT NULL,
  `awards` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cand_proj_candidate` (`candidate_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `candidate_career_preferences` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `preferred_role` VARCHAR(191) NULL,
  `preferred_industry` VARCHAR(191) NULL,
  `expected_salary_min` DECIMAL(12,2) NULL,
  `expected_salary_max` DECIMAL(12,2) NULL,
  `preferred_location` VARCHAR(255) NULL,
  `employment_type` VARCHAR(64) NULL, -- full_time, part_time, contract, internship, remote
  `joining_availability` VARCHAR(64) NULL,
  `include_in_cv_export` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_cand_pref_candidate` (`candidate_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `generated_cvs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `template_key` VARCHAR(64) NOT NULL DEFAULT 'modern_pro',
  `title` VARCHAR(191) NULL,
  `summary_text` TEXT NULL,
  `cv_payload_json` JSON NOT NULL,
  `pdf_storage_path` VARCHAR(512) NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_gen_cv_candidate` (`candidate_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `matching_rule_versions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `version_name` VARCHAR(64) NOT NULL,
  `weight_skills` TINYINT UNSIGNED NOT NULL DEFAULT 35,
  `weight_experience` TINYINT UNSIGNED NOT NULL DEFAULT 20,
  `weight_qualifications` TINYINT UNSIGNED NOT NULL DEFAULT 15,
  `weight_location` TINYINT UNSIGNED NOT NULL DEFAULT 10,
  `weight_salary` TINYINT UNSIGNED NOT NULL DEFAULT 10,
  `weight_preferences` TINYINT UNSIGNED NOT NULL DEFAULT 10,
  `hard_rules_json` JSON NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 0,
  `created_by` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `matching_rule_versions`
  (`version_name`, `weight_skills`, `weight_experience`, `weight_qualifications`, `weight_location`, `weight_salary`, `weight_preferences`, `hard_rules_json`, `is_active`)
SELECT 'v1.0-default', 35, 20, 15, 10, 10, 10,
  JSON_OBJECT('enforce_mandatory_skills', true, 'enforce_licenses', true, 'auto_reject_missing_optional', false),
  1
WHERE NOT EXISTS (SELECT 1 FROM `matching_rule_versions` WHERE `is_active` = 1);

CREATE TABLE IF NOT EXISTS `job_candidate_matches` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `job_id` BIGINT UNSIGNED NOT NULL,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `rule_version_id` BIGINT UNSIGNED NOT NULL,
  `hard_eligible` TINYINT(1) NOT NULL DEFAULT 1,
  `total_score` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `score_skills` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `score_experience` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `score_qualifications` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `score_location` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `score_salary` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `score_preferences` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `explanation_json` JSON NULL,
  `computed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_job_cand_match` (`job_id`, `candidate_id`),
  KEY `idx_match_job_score` (`job_id`, `hard_eligible`, `total_score` DESC),
  KEY `idx_match_cand_score` (`candidate_id`, `hard_eligible`, `total_score` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_screening_questions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `job_id` BIGINT UNSIGNED NOT NULL,
  `question_text` VARCHAR(500) NOT NULL,
  `is_mandatory` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_screening_job` (`job_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `application_status_history` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `job_id` BIGINT UNSIGNED NOT NULL,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `status` ENUM(
    'applied', 'under_review', 'shortlisted', 'interview_scheduled',
    'selected_offer_issued', 'hired_joined',
    'rejected', 'withdrawn', 'interview_rescheduled', 'no_show', 'offer_declined'
  ) NOT NULL DEFAULT 'applied',
  `note` TEXT NULL,
  `changed_by_user_id` BIGINT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_app_hist_job_cand` (`job_id`, `candidate_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `interviews` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `job_id` BIGINT UNSIGNED NOT NULL,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `employer_id` BIGINT UNSIGNED NOT NULL,
  `scheduled_at` DATETIME NOT NULL,
  `mode` ENUM('online', 'in_person', 'phone') NOT NULL DEFAULT 'online',
  `meeting_link_or_location` VARCHAR(512) NULL,
  `status` ENUM('scheduled', 'accepted', 'reschedule_requested', 'completed', 'cancelled', 'no_show') NOT NULL DEFAULT 'scheduled',
  `evaluation_notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_interviews_job` (`job_id`),
  KEY `idx_interviews_cand` (`candidate_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_offers` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `job_id` BIGINT UNSIGNED NOT NULL,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `employer_id` BIGINT UNSIGNED NOT NULL,
  `offered_salary` DECIMAL(12,2) NULL,
  `joining_date` DATE NULL,
  `status` ENUM('issued', 'accepted', 'declined', 'joined', 'withdrawn') NOT NULL DEFAULT 'issued',
  `notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_offers_job` (`job_id`),
  KEY `idx_offers_cand` (`candidate_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Role status support for active / suspended / inactive RBAC roles
SET @has_role_status := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'roles' AND COLUMN_NAME = 'status'
);
SET @sql_role_status := IF(
  @has_role_status = 0,
  "ALTER TABLE `roles` ADD COLUMN `status` VARCHAR(20) NOT NULL DEFAULT 'active' AFTER `type`",
  'SELECT 1'
);
PREPARE stmt_role_status FROM @sql_role_status;
EXECUTE stmt_role_status;
DEALLOCATE PREPARE stmt_role_status;

-- Taxonomy status support for skills / industries / job_roles
SET @has_skill_status := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'skills' AND COLUMN_NAME = 'status'
);
SET @sql_skill_status := IF(
  @has_skill_status = 0,
  "ALTER TABLE `skills` ADD COLUMN `status` VARCHAR(20) NOT NULL DEFAULT 'active' AFTER `name`",
  'SELECT 1'
);
PREPARE stmt_skill_status FROM @sql_skill_status;
EXECUTE stmt_skill_status;
DEALLOCATE PREPARE stmt_skill_status;

SET @has_ind_status := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'industries' AND COLUMN_NAME = 'status'
);
SET @sql_ind_status := IF(
  @has_ind_status = 0,
  "ALTER TABLE `industries` ADD COLUMN `status` VARCHAR(20) NOT NULL DEFAULT 'active' AFTER `name`",
  'SELECT 1'
);
PREPARE stmt_ind_status FROM @sql_ind_status;
EXECUTE stmt_ind_status;
DEALLOCATE PREPARE stmt_ind_status;

SET @has_jr_status := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'job_roles' AND COLUMN_NAME = 'status'
);
SET @sql_jr_status := IF(
  @has_jr_status = 0,
  "ALTER TABLE `job_roles` ADD COLUMN `status` VARCHAR(20) NOT NULL DEFAULT 'active' AFTER `name`",
  'SELECT 1'
);
PREPARE stmt_jr_status FROM @sql_jr_status;
EXECUTE stmt_jr_status;
DEALLOCATE PREPARE stmt_jr_status;
