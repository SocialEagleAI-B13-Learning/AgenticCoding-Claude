# PRP: Customer Feedback QR Survey

> Implementation blueprint for parallel agent execution

---

## METADATA

| Field | Value |
|-------|-------|
| **Product** | Customer Feedback QR Survey (Online Fashion Store) |
| **Type** | SaaS |
| **Version** | 1.0 |
| **Created** | 2026-12-12 |
| **Complexity** | Low-Medium |

---

## PRODUCT OVERVIEW

**Description:** A company owner signs in, creates a questionnaire of exactly 5 star-rating questions and gets a QR code. Customers scan it, enter City and Gender, rate the 5 questions (1-5) and optionally write a review, with no account. The company views an analysis by City, Gender and Ratings.

**Value Proposition:** Retailers get structured, segmentable customer feedback in minutes: print a QR code, collect ratings, see which cities and customer groups are happy or not.

**MVP Scope:**
- [ ] Company registration and login
- [ ] Create a questionnaire with 5 rating questions
- [ ] Generate and download QR code / share link
- [ ] Customer scans QR and submits city, gender, 5 ratings and optional review (no login)
- [ ] Analysis view by city, gender and ratings, with filters and CSV export

---

## TECH STACK

| Layer | Technology | Skill Reference |
|-------|------------|-----------------|
| Backend | FastAPI + Python 3.11+ | skills/BACKEND.md |
| Frontend | React + TypeScript + Vite | skills/FRONTEND.md |
| Database | PostgreSQL + SQLAlchemy + Alembic | skills/DATABASE.md |
| Auth | JWT + bcrypt (company users only) | skills/BACKEND.md |
| UI | Chakra UI | skills/FRONTEND.md |
| QR | `segno` (PNG + SVG) | skills/BACKEND.md |
| Rate limiting | `slowapi` | skills/BACKEND.md |
| Charts | Chakra UI + `recharts` (typed) | skills/FRONTEND.md |
| Testing | pytest + React Testing Library | skills/TESTING.md |
| Deployment | Docker + GitHub Actions | skills/DEPLOYMENT.md |

---

## DATABASE MODELS

### User
- id, email (unique), hashed_password, full_name, company_name, is_active, created_at

### RefreshToken
- id, user_id (FK User), token (hashed, unique), expires_at, revoked, created_at

### Questionnaire
- id, user_id (FK User, indexed), title, description, slug (unique, random, indexed), is_active (default true), created_at, updated_at
- Relationships: has many Question (exactly 5), has many Submission

### Question
- id, questionnaire_id (FK), text, position (1-5)
- Constraints: UNIQUE(questionnaire_id, position), CHECK position BETWEEN 1 AND 5
- City and Gender are NOT Question rows (built-in fields on Submission)

### Submission
- id, questionnaire_id (FK), city (normalized), gender (enum: female, male, other, prefer_not_to_say), review_text (nullable, max 1000), submitted_at, ip_hash
- Indexes: (questionnaire_id, city), (questionnaire_id, gender), (questionnaire_id, submitted_at)

### Rating
- id, submission_id (FK, cascade delete), question_id (FK), value (1-5)
- Constraints: UNIQUE(submission_id, question_id), CHECK value BETWEEN 1 AND 5

**Derived:** a submission's *average rating* = AVG(Rating.value) over its 5 ratings. The "rating range" filter applies to this value.

---

## MODULES

### Module 1: Authentication
**Agents:** DATABASE-AGENT + BACKEND-AGENT + FRONTEND-AGENT

**Backend Endpoints:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/v1/auth/register | Create company account |
| POST | /api/v1/auth/login | Get access and refresh tokens |
| POST | /api/v1/auth/refresh | Refresh access token |
| POST | /api/v1/auth/logout | Revoke refresh token |
| GET | /api/v1/auth/me | Current user |

**Frontend Pages:**
| Route | Page | Components |
|-------|------|------------|
| /login | LoginPage | LoginForm |
| /register | RegisterPage | RegisterForm |

Also: AuthContext, ProtectedRoute, axios interceptor for token refresh.

---

### Module 2: Questionnaire
**Agents:** BACKEND-AGENT + FRONTEND-AGENT

**Backend Endpoints:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/v1/questionnaires | Create with exactly 5 questions |
| GET | /api/v1/questionnaires | List mine |
| GET | /api/v1/questionnaires/{id} | Get one |
| PUT | /api/v1/questionnaires/{id} | Edit title and question text (count fixed at 5) |
| PATCH | /api/v1/questionnaires/{id}/active | Turn collection on/off |
| DELETE | /api/v1/questionnaires/{id} | Delete (cascades) |

**Rules:** exactly 5 questions; ownership enforced on every call (404 for others' records); slug generated with `secrets.token_urlsafe`; defaults suggested by UI: shopping experience, product quality, delivery, pricing, overall satisfaction.

**Frontend Pages:**
| Route | Page | Components |
|-------|------|------------|
| /questionnaires | QuestionnaireListPage | QuestionnaireCard, ActiveToggle |
| /questionnaires/new | QuestionnaireCreatePage | QuestionnaireForm (5 prefilled questions) |
| /questionnaires/:id/edit | QuestionnaireEditPage | QuestionnaireForm |

---

### Module 3: QR Code Sharing
**Agents:** BACKEND-AGENT + FRONTEND-AGENT

**Backend Endpoints:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/v1/questionnaires/{id}/qr?format=png\|svg | QR encoding `{FRONTEND_URL}/s/{slug}` |

**Frontend Pages:**
| Route | Page | Components |
|-------|------|------------|
| /questionnaires/:id/share | SharePage | QRPreview, DownloadButtons (PNG/SVG), CopyLinkButton, PrintView |

---

### Module 4: Customer Feedback (public)
**Agents:** BACKEND-AGENT + FRONTEND-AGENT

**Backend Endpoints:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/v1/public/questionnaires/{slug} | Active questionnaire (title, 5 questions); 404 if inactive/unknown |
| POST | /api/v1/public/questionnaires/{slug}/submissions | Submit city, gender, 5 ratings, review. Rate limited (429) |

**Validation:** city required, trimmed, whitespace collapsed, max 80, stored normalized (case-insensitive grouping, display title-cased); gender in enum; exactly 5 ratings, one per question of this questionnaire, integers 1-5; review max 1000, HTML-escaped; ip stored as salted SHA-256 hash only.

**Frontend Pages:**
| Route | Page | Components |
|-------|------|------------|
| /s/:slug | SurveyPage (mobile-first, no auth) | CityInput, GenderSelect, StarRating x5, ReviewTextarea |
| /s/:slug/thanks | ThanksPage | - |
| (inactive/unknown slug) | NotAvailablePage | - |

---

### Module 5: Results (Analysis View)
**Agents:** BACKEND-AGENT + FRONTEND-AGENT

**Shared filters (all endpoints):** `city`, `gender`, `min_rating`, `max_rating` (on submission average), `date_from`, `date_to`.

**Backend Endpoints:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/v1/questionnaires/{id}/results | Total submissions, overall average, per-question averages, 1-5 distribution |
| GET | /api/v1/questionnaires/{id}/results/by-city | Count + overall and per-question averages per city |
| GET | /api/v1/questionnaires/{id}/results/by-gender | Count + overall and per-question averages per gender |
| GET | /api/v1/questionnaires/{id}/results/cross | City x Gender average matrix |
| GET | /api/v1/questionnaires/{id}/submissions | Paginated list (ratings, city, gender, review) |
| GET | /api/v1/questionnaires/{id}/submissions/export | CSV export, same filters |

**Rules:** all aggregation in SQL (GROUP BY); queries scoped to the owner's questionnaire; city/gender groups with fewer than 3 submissions are merged into "Other" in grouped views; CSV must neutralize formula injection (prefix `'` for cells starting with `= + - @`).

**Frontend Pages:**
| Route | Page | Components |
|-------|------|------------|
| /questionnaires/:id/results | ResultsPage | FilterBar, SummaryCards, QuestionAverageBars, RatingDistributionChart, CityBreakdown, GenderBreakdown, CityGenderTable, ReviewsList, ExportButton |

---

## PHASE EXECUTION PLAN

**Phase 1: Foundation (4 agents in parallel)**
- DATABASE-AGENT: all 6 models, enums, constraints, indexes, Alembic initial migration, database.py
- BACKEND-AGENT: main.py, config.py, logging, CORS, slowapi setup, `/health`, requirements.txt
- FRONTEND-AGENT: Vite + TS strict setup, Chakra theme, routing, API client, shared types
- DEVOPS-AGENT: Dockerfiles, docker-compose (db, backend, frontend), `.env.example`, GitHub Actions CI

**Validation Gate 1:** `pip install -r backend/requirements.txt`, `alembic upgrade head`, `npm install`, `docker-compose config`

**Phase 2: Modules (backend + frontend parallel per module)**
- Auth: JWT endpoints + Login/Register pages (must finish first; others depend on it)
- Questionnaire + QR: CRUD and QR endpoints + list/create/edit/share pages
- Customer Feedback: public endpoints + mobile survey, thanks and not-available pages
- Results: analysis endpoints + ResultsPage with filters, city/gender charts, cross table, reviews, CSV

Shared contract: BACKEND-AGENT publishes Pydantic schemas first; FRONTEND-AGENT mirrors them as TypeScript interfaces (backend naming wins on conflict).

**Validation Gate 2:** `ruff check backend/`, `mypy backend/app` (if configured), `npm run lint`, `npm run type-check`

**Phase 3: Quality (agents in parallel)**
- TEST-AGENT: pytest + RTL, 80%+ coverage (see Test Focus below)
- REVIEW-AGENT: security audit (auth, ownership checks, public endpoint abuse, XSS, CSV injection, rate limits) and performance review (indexes, N+1)

**Final Validation:** full test suite, `docker-compose build`, `docker-compose up -d`, health check

### Test Focus
- Exactly-5-questions enforcement; ownership isolation between two companies
- Submission validation (missing city/gender/rating, rating 0 or 6, rating for a foreign question, inactive questionnaire, oversize review)
- City normalization groups "chennai", " Chennai ", "CHENNAI"
- Results correctness against a seeded dataset (by city, by gender, cross, each filter, small-group "Other" merge)
- Rate limit returns 429; QR PNG/SVG decode to the correct URL
- Frontend: survey form validation, filter bar updates results

---

## VALIDATION GATES

| Gate | Commands |
|------|----------|
| 1 | `alembic upgrade head`, `npm install`, `docker-compose config` |
| 2 | `ruff check backend/`, `npm run lint`, `npm run type-check` |
| 3 | `pytest --cov --cov-fail-under=80`, `npm test` |
| Final | `docker-compose up -d`, `curl localhost:8000/health` |

---

## ENVIRONMENT VARIABLES

```env
DATABASE_URL=postgresql://user:password@localhost:5432/feedback_survey
SECRET_KEY=your-secret-key
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7
IP_HASH_SALT=change-me
FRONTEND_URL=http://localhost:5173
VITE_API_URL=http://localhost:8000
```

---

## NEXT STEP

Execute with parallel agents:
/execute-prp PRPs/customer-feedback-qr-survey-prp.md
