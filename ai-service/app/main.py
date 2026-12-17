from typing import Any, Dict, List, Optional, Tuple
import base64
import io
import re
# pyrefly: ignore[missing-import]
from docx import Document
# pyrefly: ignore[missing-import]
from fastapi import FastAPI
# pyrefly: ignore[missing-import]
from pydantic import BaseModel, Field
# pyrefly: ignore[missing-import]
from pypdf import PdfReader

app = FastAPI(title="SABKA AI Service", version="1.2.0")


class ParseCvRequest(BaseModel):
    filename: Optional[str] = None
    mimeType: Optional[str] = None
    rawText: str = ""
    fileBase64: Optional[str] = None


class GenerateCvRequest(BaseModel):
    fullName: str = "Candidate"
    title: str = ""
    shortIntro: str = ""
    careerObjective: str = ""
    currentLocation: str = ""
    isFresher: bool = True
    educations: List[Dict[str, Any]] = Field(default_factory=list)
    experiences: List[Dict[str, Any]] = Field(default_factory=list)
    technicalSkills: List[str] = Field(default_factory=list)
    softSkills: List[str] = Field(default_factory=list)
    tools: List[str] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
    projects: List[Dict[str, Any]] = Field(default_factory=list)
    careerPreferences: Optional[Dict[str, Any]] = None
    includePreferencesInExport: bool = False
    templateKey: str = "modern_pro"


class WeightsModel(BaseModel):
    version: str = "v1.0-default"
    skills: float = 35
    experience: float = 20
    qualifications: float = 15
    location: float = 10
    salary: float = 10
    preferences: float = 10


class JobMatchInput(BaseModel):
    id: int
    title: str = ""
    skills: List[str] = Field(default_factory=list)
    requiredLicenses: List[str] = Field(default_factory=list)
    requiredLanguages: List[str] = Field(default_factory=list)
    minExperienceWeight: float = 0
    minEducationWeight: float = 0
    location: str = ""
    workMode: str = ""
    salaryMax: float = 0


class CandidateMatchInput(BaseModel):
    id: int
    name: str = ""
    skills: List[str] = Field(default_factory=list)
    licenses: List[str] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    experienceWeight: float = 0
    educationWeight: float = 0
    location: str = ""
    workMode: str = ""
    expectedSalary: float = 0
    preferredRole: str = ""


class MatchScoreRequest(BaseModel):
    weights: WeightsModel = Field(default_factory=WeightsModel)
    hardRules: Dict[str, Any] = Field(default_factory=dict)
    job: JobMatchInput
    candidates: List[CandidateMatchInput] = Field(default_factory=list)


class RecommendJobsRequest(BaseModel):
    weights: WeightsModel = Field(default_factory=WeightsModel)
    hardRules: Dict[str, Any] = Field(default_factory=dict)
    candidate: CandidateMatchInput
    jobs: List[JobMatchInput] = Field(default_factory=list)


COMMON_SKILLS = [
    "python", "java", "javascript", "typescript", "react", "next.js", "node.js", "nestjs",
    "flutter", "dart", "sql", "mysql", "postgresql", "mongodb", "excel", "ms office",
    "ms word", "powerpoint", "tally", "tally prime", "gst", "tds", "accounting",
    "bookkeeping", "zoho books", "sap", "sales", "b2b sales", "retail sales",
    "marketing", "digital marketing", "seo", "social media", "customer service",
    "telecalling", "crm", "communication", "hr", "recruitment", "payroll",
    "html", "css", "tailwind", "php", "laravel", "django", "fastapi", "git",
    "docker", "aws", "figma", "photoshop", "illustrator", "coreldraw", "video editing",
    "autocad", "solidworks", "revit", "civil engineering", "electrical", "plumbing",
    "hvac", "mechanical", "cnc", "welding", "driving", "logistics", "warehouse",
    "inventory", "supply chain", "nursing", "pharmacy", "first aid", "patient care",
    "lab technician", "teaching", "hospitality", "housekeeping", "cooking", "security",
    "data entry", "typing", "teamwork", "leadership", "problem solving",
]

EDUCATION_KEYWORDS = [
    "ph.d", "phd", "m.tech", "mba", "mca", "m.com", "m.sc", "ma", "b.tech", "b.e",
    "bba", "bca", "b.com", "b.sc", "ba", "llb", "mbbs", "b.pharm", "d.pharm",
    "diploma", "iti", "polytechnic", "plus two", "12th", "hsc", "sslc", "10th",
    "graduate", "post graduate", "bachelor", "master",
]

KNOWN_LANGUAGES = [
    "english", "hindi", "malayalam", "tamil", "kannada", "telugu", "marathi",
    "gujarati", "bengali", "punjabi", "urdu", "arabic",
]

KNOWN_CITIES = [
    "kochi", "ernakulam", "trivandrum", "thiruvananthapuram", "kozhikode", "calicut",
    "thrissur", "kannur", "malappuram", "palakkad", "kollam", "kottayam", "alappuzha",
    "kasaragod", "idukki", "wayanad", "pathanamthitta", "bengaluru", "bangalore",
    "chennai", "mumbai", "hyderabad", "pune", "delhi", "new delhi", "kolkata",
    "coimbatore", "madurai", "mangalore", "dubai", "abu dhabi", "kerala", "india",
]


def _extract_text_from_upload(req: ParseCvRequest) -> Tuple[str, str, int, List[str]]:
    """Decode optional base64 PDF/DOCX/TXT payload and return (text, detected_format, page_count, warnings)."""
    warnings: List[str] = []
    filename = (req.filename or "").strip()
    lower_name = filename.lower()
    mime = (req.mimeType or "").lower()

    if not req.fileBase64:
        fmt = "TXT" if lower_name.endswith(".txt") else "TEXT"
        clean = (req.rawText or "").strip()
        return clean, fmt, max(1, (len(clean) // 2400) + 1) if clean else 0, warnings

    b64 = req.fileBase64.strip()
    if "," in b64 and b64.startswith("data:"):
        b64 = b64.split(",", 1)[1]

    try:
        raw_bytes = base64.b64decode(b64, validate=False)
    except Exception:
        warnings.append("Uploaded file payload could not be decoded cleanly.")
        clean = (req.rawText or "").strip()
        return clean, "UNKNOWN", 0, warnings

    is_pdf = lower_name.endswith(".pdf") or "pdf" in mime or raw_bytes.startswith(b"%PDF")
    is_docx = lower_name.endswith(".docx") or "wordprocessingml" in mime or raw_bytes[:2] == b"PK"

    if is_pdf:
        try:
            reader = PdfReader(io.BytesIO(raw_bytes))
            page_count = len(reader.pages)
            parts: List[str] = []
            for page in reader.pages[:20]:
                page_txt = page.extract_text() or ""
                if page_txt.strip():
                    parts.append(page_txt.strip())
            extracted = "\n".join(parts).strip()
            if not extracted:
                warnings.append(
                    "PDF has no selectable text layer (likely a scanned image PDF). Paste summary or upload a text-based PDF/DOCX."
                )
            return extracted or (req.rawText or "").strip(), "PDF", page_count, warnings
        except Exception:
            warnings.append("PDF structure could not be parsed cleanly; ensure the file is not password-protected or corrupted.")
            return (req.rawText or "").strip(), "PDF", 0, warnings

    if is_docx:
        try:
            doc = Document(io.BytesIO(raw_bytes))
            lines = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
            for table in doc.tables:
                for row in table.rows:
                    row_cells = [c.text.strip() for c in row.cells if c.text and c.text.strip()]
                    if row_cells:
                        lines.append(" | ".join(row_cells))
            extracted = "\n".join(lines).strip()
            est_pages = max(1, (len(extracted) // 2400) + 1) if extracted else 0
            if not extracted:
                warnings.append("DOCX document appears empty.")
            return extracted or (req.rawText or "").strip(), "DOCX", est_pages, warnings
        except Exception:
            warnings.append("DOCX structure could not be read cleanly.")
            return (req.rawText or "").strip(), "DOCX", 0, warnings

    if lower_name.endswith(".doc"):
        warnings.append("Legacy binary .doc files have limited browser text extraction; .pdf or .docx is recommended for best accuracy.")
        ascii_runs = re.findall(r"[A-Za-z0-9@.,:+/()\- \t\r\n]{5,}", raw_bytes.decode("latin-1", errors="ignore"))
        extracted = "\n".join(s.strip() for s in ascii_runs if len(s.strip()) > 6)[:8000]
        return extracted or (req.rawText or "").strip(), "DOC", 1 if extracted else 0, warnings

    try:
        decoded = raw_bytes.decode("utf-8", errors="ignore").strip()
    except Exception:
        decoded = ""
    extracted = decoded or (req.rawText or "").strip()
    return extracted, "TXT", max(1, (len(extracted) // 2400) + 1) if extracted else 0, warnings


@app.get("/health")
def health():
    return {
        "service": "sabka-ai-service",
        "status": "ok",
        "version": "1.2.0",
        "endpoints": [
            "/health",
            "/ai/cv/parse",
            "/ai/cv/generate",
            "/ai/match/score",
            "/ai/match/recommend-jobs",
        ],
        "factors": [
            "skills",
            "experience",
            "qualifications",
            "location",
            "salary",
            "preferences",
        ],
        "supportsHardRules": True,
    }


@app.post("/ai/cv/parse")
def parse_cv(req: ParseCvRequest):
    text, doc_format, page_count, doc_warnings = _extract_text_from_upload(req)
    scan_text = text[:30000]
    lower = scan_text.lower()
    lines = [ln.strip() for ln in re.split(r"[\r\n]+", scan_text) if ln.strip()]

    email_match = re.search(r"\b[a-zA-Z0-9][a-zA-Z0-9._%+-]{0,63}@[a-zA-Z0-9.-]{1,120}\.[a-zA-Z]{2,12}\b", scan_text)
    phone_match = re.search(r"(?:\+?91[\s-]?)?[6-9]\d{9}|(?:\+?\d{1,3}[\s-]?)?\d{10}", scan_text)

    found_skills = [s.title() if len(s) > 3 else s.upper() for s in COMMON_SKILLS if re.search(rf"\b{re.escape(s)}\b", lower)]
    found_edu = [e.upper() if len(e) <= 5 else e.title() for e in EDUCATION_KEYWORDS if re.search(rf"\b{re.escape(e)}\b", lower)]
    found_langs = [lg.title() for lg in KNOWN_LANGUAGES if re.search(rf"\b{re.escape(lg)}\b", lower)]
    found_locs = [ct.title() for ct in KNOWN_CITIES if re.search(rf"\b{re.escape(ct)}\b", lower)]

    # Guess candidate name from first clean header line (skip generic titles like "Curriculum Vitae" / "Resume")
    detected_name = None
    for ln in lines[:5]:
        cleaned = re.sub(r"[^A-Za-z .'-]", "", ln).strip()
        low_ln = cleaned.lower()
        if (
            2 <= len(cleaned.split()) <= 4
            and 4 <= len(cleaned) <= 45
            and "@" not in ln
            and not any(bad in low_ln for bad in ("resume", "curriculum vitae", "cv", "profile", "objective", "summary", "email", "phone", "mobile"))
        ):
            detected_name = cleaned
            break

    exp_matches = re.findall(r"\b\d{1,2}\+?\s*(?:years?|yrs?)\s*(?:of\s+experience|experience)?", lower)
    has_exp_section = any(k in lower for k in ("experience", "employment", "work history", "internship", "worked at")) or bool(exp_matches)
    has_edu_section = any(k in lower for k in ("education", "academic", "qualification", "university", "college", "degree")) or bool(found_edu)
    has_summary_section = any(k in lower for k in ("summary", "objective", "profile", "about me", "career"))

    word_count = len(re.findall(r"\S+", text))
    is_readable = word_count >= 12
    resume_signals = sum([
        bool(email_match),
        bool(phone_match),
        len(found_skills) > 0,
        has_exp_section,
        has_edu_section,
        has_summary_section,
    ])
    is_resume_likely = is_readable and resume_signals >= 2

    flagged_missing: List[str] = []
    if not is_readable:
        flagged_missing.append("readable_document_text")
    if not email_match:
        flagged_missing.append("email")
    if not phone_match:
        flagged_missing.append("mobile")
    if not found_skills:
        flagged_missing.append("skills")
    if not has_edu_section:
        flagged_missing.append("education")
    if not has_exp_section and word_count < 60:
        flagged_missing.append("work_experience_or_summary")

    checks = [
        {
            "key": "readable",
            "label": "Document Readability & Format",
            "status": "pass" if is_readable else "fail",
            "detail": (
                f"{doc_format} document verified ({page_count or 1} page(s), {word_count} words)."
                if is_readable
                else (doc_warnings[0] if doc_warnings else "No readable CV text detected.")
            ),
        },
        {
            "key": "contact",
            "label": "Contact Information",
            "status": "pass" if (email_match and phone_match) else ("warn" if (email_match or phone_match) else "fail"),
            "detail": (
                "Email and mobile number detected."
                if (email_match and phone_match)
                else ("Only partial contact info detected." if (email_match or phone_match) else "Missing email and mobile number.")
            ),
        },
        {
            "key": "skills",
            "label": "Skills & Role Keywords",
            "status": "pass" if len(found_skills) >= 3 else ("warn" if found_skills else "fail"),
            "detail": f"{len(found_skills)} skill keyword(s) detected." if found_skills else "No common role skills found.",
        },
        {
            "key": "background",
            "label": "Education & Work Experience",
            "status": "pass" if (has_edu_section and has_exp_section) else ("warn" if (has_edu_section or has_exp_section) else "fail"),
            "detail": (
                "Both education and work experience signals found."
                if (has_edu_section and has_exp_section)
                else ("Found partial education/experience section." if (has_edu_section or has_exp_section) else "Add clear Education and Experience headings.")
            ),
        },
        {
            "key": "cv_authenticity",
            "label": "CV Structure Verification",
            "status": "pass" if is_resume_likely else "warn",
            "detail": (
                "Verified as a valid resume / CV document."
                if is_resume_likely
                else "Document looks incomplete or non-standard for a CV — please review extracted fields."
            ),
        },
    ]

    ats_score = 0
    if is_readable:
        ats_score += 25
    if email_match:
        ats_score += 15
    if phone_match:
        ats_score += 15
    ats_score += min(25, len(found_skills) * 5)
    if has_edu_section:
        ats_score += 10
    if has_exp_section:
        ats_score += 10

    return {
        "filename": req.filename,
        "documentCheck": {
            "isValidDocument": is_readable,
            "isResumeLikely": is_resume_likely,
            "format": doc_format,
            "pageCount": page_count,
            "wordCount": word_count,
            "characterCount": len(text),
            "atsScore": min(100, ats_score),
            "warnings": doc_warnings,
            "checks": checks,
        },
        "extracted": {
            "fullName": detected_name,
            "email": email_match.group(0) if email_match else None,
            "mobile": phone_match.group(0) if phone_match else None,
            "location": found_locs[0] if found_locs else None,
            "skills": found_skills,
            "educations": found_edu[:6],
            "languages": found_langs,
            "experienceMentions": exp_matches[:4],
            "summaryPreview": text[:400],
            "extractedText": text[:12000],
        },
        "flaggedForReview": flagged_missing,
        "needsReview": len(flagged_missing) > 0,
    }


@app.post("/ai/cv/generate")
def generate_cv(req: GenerateCvRequest):
    # Guardrail: synthesize only from provided fields; never invent credentials or employers.
    all_skills = list(dict.fromkeys(req.technicalSkills + req.tools + req.softSkills))
    skill_phrase = ", ".join(all_skills[:6]) if all_skills else "core domain skills"

    if req.shortIntro.strip():
        summary = req.shortIntro.strip()
    else:
        level = "Motivated fresher" if req.isFresher else "Experienced professional"
        role = req.title.strip() or "candidate"
        loc = f" based in {req.currentLocation.strip()}" if req.currentLocation.strip() else ""
        summary = f"{level} targeting {role} opportunities{loc}, bringing strengths in {skill_phrase}."
        if req.careerObjective.strip():
            summary += f" {req.careerObjective.strip()}"

    document: Dict[str, Any] = {
        "templateKey": req.templateKey,
        "header": {
            "fullName": req.fullName,
            "title": req.title,
            "location": req.currentLocation,
        },
        "professionalSummary": summary,
        "education": req.educations,
        "workExperience": req.experiences,
        "skills": {
            "technical": req.technicalSkills,
            "soft": req.softSkills,
            "tools": req.tools,
            "languages": req.languages,
            "certifications": req.certifications,
        },
        "projects": req.projects,
    }

    if req.includePreferencesInExport and req.careerPreferences:
        document["careerPreferences"] = req.careerPreferences

    return {
        "status": "generated",
        "preferencesExcludedFromExport": not req.includePreferencesInExport,
        "cv": document,
    }


def _canonical(val: str) -> str:
    return re.sub(r"[\s._-]+", "", val.strip().lower())


def _token_map(items: List[str]) -> Dict[str, str]:
    out: Dict[str, str] = {}
    for item in items:
        clean = (item or "").strip()
        if not clean:
            continue
        key = _canonical(clean)
        if key and key not in out:
            out[key] = clean
    return out


def _extract_hard_rules(raw: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "enforce_mandatory_skills": bool(
            raw.get("enforce_mandatory_skills", raw.get("enforceMandatorySkills", True))
        ),
        "enforce_licenses": bool(
            raw.get("enforce_licenses", raw.get("enforceLicenses", True))
        ),
        "enforce_salary_cap": bool(
            raw.get("enforce_salary_cap", raw.get("enforceSalaryCap", False))
        ),
        "min_match_threshold": float(
            raw.get("min_match_threshold", raw.get("minMatchThreshold", 0)) or 0
        ),
        "auto_reject_below_threshold": bool(
            raw.get("auto_reject_below_threshold", raw.get("autoRejectBelowThreshold", False))
        ),
    }


def _token_words(text: str) -> set:
    return {t for t in re.split(r"[\s,/|()-]+", text.strip().lower()) if len(t) >= 2}


def _score_skills(
    job_skills_map: Dict[str, str],
    cand_skills_map: Dict[str, str],
    enforce_mandatory: bool,
) -> Tuple[float, List[str], List[str], List[str], List[str], List[str]]:
    strengths: List[str] = []
    gaps: List[str] = []
    failures: List[str] = []

    if not job_skills_map:
        return 75.0, [], [], strengths, gaps, failures

    overlap_keys = set(job_skills_map.keys()).intersection(cand_skills_map.keys())
    missing_keys = set(job_skills_map.keys()) - overlap_keys

    matched = sorted(job_skills_map[k] for k in overlap_keys)
    missing = sorted(job_skills_map[k] for k in missing_keys)

    score = round((len(overlap_keys) / len(job_skills_map)) * 100.0, 2)
    if matched:
        strengths.append(f"Matched skills: {', '.join(matched[:5])}")
    if missing:
        gaps.append(f"Missing skills: {', '.join(missing[:5])}")
    if enforce_mandatory and len(overlap_keys) == 0:
        failures.append("No overlap with job's mandatory skills")

    return score, matched, missing, strengths, gaps, failures


def _band(score: float) -> str:
    if score >= 85:
        return "excellent"
    if score >= 70:
        return "strong"
    if score >= 50:
        return "moderate"
    return "lower"


@app.post("/ai/match/score")
def score_candidates(req: MatchScoreRequest):
    w = req.weights
    rules = _extract_hard_rules(req.hardRules)
    total_w = w.skills + w.experience + w.qualifications + w.location + w.salary + w.preferences
    denom = total_w if total_w > 0 else 100.0

    results = [_evaluate_pair(req.job, cand, w, rules, denom) for cand in req.candidates]
    results.sort(key=lambda x: (1 if x["hardEligible"] else 0, x["totalScore"]), reverse=True)

    eligible_count = sum(1 for r in results if r["hardEligible"])
    scores = [r["totalScore"] for r in results]
    return {
        "ruleVersion": w.version,
        "hardRulesApplied": rules,
        "summaryStats": {
            "evaluated": len(results),
            "eligible": eligible_count,
            "ineligible": len(results) - eligible_count,
            "avgScore": round(sum(scores) / len(scores), 2) if scores else 0,
            "topScore": max(scores) if scores else 0,
        },
        "matches": results,
    }


@app.post("/ai/match/recommend-jobs")
def recommend_jobs(req: RecommendJobsRequest):
    w = req.weights
    rules = _extract_hard_rules(req.hardRules)
    total_w = w.skills + w.experience + w.qualifications + w.location + w.salary + w.preferences
    denom = total_w if total_w > 0 else 100.0

    recs = []
    for job in req.jobs:
        scored = _evaluate_pair(job, req.candidate, w, rules, denom)
        recs.append({
            "jobId": job.id,
            "jobRole": job.title,
            "location": job.location,
            "workMode": job.workMode,
            "salaryMax": job.salaryMax,
            **scored,
        })

    recs.sort(key=lambda x: (1 if x["hardEligible"] else 0, x["totalScore"]), reverse=True)
    return {"ruleVersion": w.version, "recommendations": recs}


def _evaluate_pair(
    job: JobMatchInput,
    cand: CandidateMatchInput,
    w: WeightsModel,
    rules: Dict[str, Any],
    denom: float,
) -> Dict[str, Any]:
    job_skills_map = _token_map(job.skills)
    job_lic_map = _token_map(job.requiredLicenses)
    job_lang_map = _token_map(job.requiredLanguages)
    job_loc = job.location.strip().lower()
    job_loc_tokens = _token_words(job.location)
    job_title = job.title.strip().lower()
    job_title_tokens = _token_words(job.title)
    job_mode = job.workMode.strip().lower()

    cand_skills_map = _token_map(cand.skills)
    cand_lic_map = _token_map(cand.licenses)
    cand_lang_map = _token_map(cand.languages)

    strengths: List[str] = []
    gaps: List[str] = []
    hard_failures: List[str] = []

    k_score, matched_skills, missing_skills, k_str, k_gap, k_fail = _score_skills(
        job_skills_map, cand_skills_map, rules["enforce_mandatory_skills"]
    )
    strengths.extend(k_str)
    gaps.extend(k_gap)
    hard_failures.extend(k_fail)

    if job.minExperienceWeight <= 0:
        e_score = 80.0
    elif cand.experienceWeight >= job.minExperienceWeight:
        e_score = 100.0
        strengths.append("Meets experience requirement")
    elif cand.experienceWeight > 0:
        e_score = round((cand.experienceWeight / job.minExperienceWeight) * 100.0, 2)
        gaps.append("Below target experience level")
    else:
        e_score = 35.0
        gaps.append("Experience level unspecified or fresher")

    if job.minEducationWeight <= 0:
        q_score = 80.0
    elif cand.educationWeight >= job.minEducationWeight:
        q_score = 100.0
        strengths.append("Meets education qualification")
    elif cand.educationWeight > 0:
        q_score = round((cand.educationWeight / job.minEducationWeight) * 100.0, 2)
        gaps.append("Qualification below preferred level")
    else:
        q_score = 50.0
        gaps.append("Education level not specified")

    matched_licenses: List[str] = []
    missing_licenses: List[str] = []
    if job_lic_map:
        lic_overlap = set(job_lic_map.keys()).intersection(cand_lic_map.keys())
        lic_missing = set(job_lic_map.keys()) - lic_overlap
        matched_licenses = sorted(job_lic_map[k] for k in lic_overlap)
        missing_licenses = sorted(job_lic_map[k] for k in lic_missing)
        if matched_licenses:
            strengths.append(f"Has license: {', '.join(matched_licenses)}")
        if missing_licenses:
            gaps.append(f"Missing license: {', '.join(missing_licenses)}")
            if rules["enforce_licenses"]:
                hard_failures.append(f"Missing required license: {', '.join(missing_licenses)}")

    if job_lang_map:
        lang_overlap = set(job_lang_map.keys()).intersection(cand_lang_map.keys())
        if lang_overlap:
            strengths.append(f"Languages aligned: {', '.join(sorted(job_lang_map[k] for k in lang_overlap)[:3])}")

    cand_loc = cand.location.strip().lower()
    cand_loc_tokens = _token_words(cand.location)
    cand_mode = cand.workMode.strip().lower()
    if "remote" in job_mode:
        l_score = 100.0
        strengths.append("Remote role location compatible")
    elif not job_loc or not cand_loc:
        l_score = 60.0
    elif job_loc in cand_loc or cand_loc in job_loc or job_loc_tokens.intersection(cand_loc_tokens):
        l_score = 100.0
        strengths.append("Location aligned")
    else:
        l_score = 35.0
        gaps.append("Location mismatch")

    if job_mode and cand_mode and job_mode != cand_mode and "remote" not in job_mode:
        l_score = max(25.0, round(l_score - 15.0, 2))
        gaps.append(f"Work mode differs ({cand.workMode} vs {job.workMode})")

    if job.salaryMax <= 0 or cand.expectedSalary <= 0:
        p_score = 70.0
    elif cand.expectedSalary <= job.salaryMax:
        p_score = 100.0
        strengths.append("Salary expectation within budget")
    else:
        ratio = job.salaryMax / cand.expectedSalary
        p_score = round(max(10.0, ratio * 100.0), 2)
        gaps.append("Expected salary exceeds job budget")
        if rules["enforce_salary_cap"] and cand.expectedSalary > job.salaryMax * 1.5:
            hard_failures.append("Expected salary exceeds 150% of budget cap")

    pref = cand.preferredRole.strip().lower()
    pref_tokens = _token_words(cand.preferredRole)
    if not pref or not job_title:
        r_score = 65.0
    elif pref in job_title or job_title in pref:
        r_score = 100.0
        strengths.append("Matches preferred job role")
    elif job_title_tokens and pref_tokens and job_title_tokens.intersection(pref_tokens):
        r_score = 82.0
        strengths.append("Closely matches preferred role")
    else:
        r_score = 45.0
        gaps.append("Preferred role differs from job role")

    contrib = {
        "skills": round((w.skills * k_score) / denom, 2),
        "experience": round((w.experience * e_score) / denom, 2),
        "qualifications": round((w.qualifications * q_score) / denom, 2),
        "location": round((w.location * l_score) / denom, 2),
        "salary": round((w.salary * p_score) / denom, 2),
        "preferences": round((w.preferences * r_score) / denom, 2),
    }
    total_score = round(sum(contrib.values()), 2)

    if rules["min_match_threshold"] > 0 and total_score < rules["min_match_threshold"]:
        gaps.append(f"Below min score threshold ({rules['min_match_threshold']}%)")
        if rules["auto_reject_below_threshold"]:
            hard_failures.append(f"Score {total_score}% below threshold {rules['min_match_threshold']}%")

    return {
        "candidateId": cand.id,
        "name": cand.name,
        "location": cand.location,
        "preferredRole": cand.preferredRole,
        "expectedSalary": cand.expectedSalary,
        "hardEligible": len(hard_failures) == 0,
        "hardRuleFailures": hard_failures,
        "totalScore": total_score,
        "band": _band(total_score),
        "factors": {
            "skills": k_score,
            "experience": e_score,
            "qualifications": q_score,
            "location": l_score,
            "salary": p_score,
            "preferences": r_score,
        },
        "factorContributions": contrib,
        "matchedSkills": matched_skills,
        "missingSkills": missing_skills,
        "matchedLicenses": matched_licenses,
        "missingLicenses": missing_licenses,
        "strengths": strengths,
        "gaps": gaps,
    }
