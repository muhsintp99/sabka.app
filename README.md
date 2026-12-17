# SABKA Ecosystem — Backend, AI Service, Admin Panel & Website

Built from [SABKA_Combined_Complete_Project_Proposal.pdf](files/SABKA_Combined_Complete_Project_Proposal.pdf) and connected to your local MySQL 8.0 `sabkaworld_db`.

## Project Structure

- `backend/` — **NestJS** API (`http://localhost:4040/api`) connected to MySQL `sabkaworld_db`
- `ai-service/` — **Python FastAPI** microservice (`http://localhost:4041`) for CV parsing, AI CV generation, and 6-factor weighted matching
- `admin/` — **React + Vite** Admin Web Panel (`http://localhost:4042`)
- `web/` — **Next.js** Public Landing & Job Search Website (`http://localhost:4043`)
- `database/migrations/001_sabka_v2_extensions.sql` — Additive MySQL 8.0 tables for AI CV Builder, Matchmaking rules/scores, Interviews, Offers, and Consents

## 1. Database Setup

1. Ensure `sabkaworld_db` is restored in your local MySQL 8.0 server.
2. Update `backend/.env` with your local `DB_PASSWORD` (and `DB_USER` if not `root`).
3. Apply the additive v2 extension tables (preserves all 99 existing tables):
   ```bat
   "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p sabkaworld_db < database\migrations\001_sabka_v2_extensions.sql
   ```
4. Create a local Super Admin user (optional, for logging into the Admin Panel):
   ```powershell
   cd backend
   node scripts/create-dev-admin.js admin@sabka.local Admin@12345
   ```

## 2. Run All Services Locally

### Terminal 1 — Backend API (`http://localhost:4040/api`)
```powershell
cd backend
npm run start:dev
```

### Terminal 2 — Python AI Service (`http://localhost:4041`)
```powershell
cd ai-service
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 4041
```

### Terminal 3 — Admin Panel (`http://localhost:4042`)
```powershell
cd admin
npm run dev
```

### Terminal 4 — Public Website (`http://localhost:4043`)
```powershell
cd web
npm run dev
```
