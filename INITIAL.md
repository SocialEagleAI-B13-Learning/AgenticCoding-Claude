# INITIAL.md - Customer Feedback QR Survey Product Definition

> A company creates a 5-question questionnaire, shares it with a QR code, and customers scan it to give ratings and a review.

---

## PRODUCT

### Name
Customer Feedback QR Survey (Online Fashion Store)

### Description
A company owner signs in, creates a simple questionnaire of 5 questions, and gets a QR code. Any customer who scans the code opens the questionnaire on their phone, tells us their city and gender, rates each question and optionally writes a review, with no account needed. The company sees an analysis of the feedback broken down by city, gender and rating.

### Target User
- **Company owner/staff:** creates the questionnaire, shares the QR code, reads feedback.
- **Customer:** scans the QR code and submits feedback (no account; gives city and gender only).

### Type
- [x] SaaS (Software as a Service)

---

## TECH STACK

### Backend
- [x] FastAPI + Python 3.11+

### Frontend
- [x] React + Vite + TypeScript

### Database
- [x] PostgreSQL (SQLAlchemy + Alembic)

### Authentication
- [x] Email/Password (company users only)

### UI Framework
- [x] Chakra UI

### Payments
- [ ] None

---

## MODULES

### Module 1: Authentication (Required)

**Description:** Company login. Customers never log in.

**Models:**
- User: id, email, hashed_password, full_name, company_name, is_active, created_at
- RefreshToken: id, user_id, token, expires_at, revoked

**API Endpoints:**
- POST /api/v1/auth/register - Create company account
- POST /api/v1/auth/login - Login
- POST /api/v1/auth/refresh - Refresh access token
- POST /api/v1/auth/logout - Revoke refresh token
- GET /api/v1/auth/me - Current user

**Frontend Pages:**
- /login - Login
- /register - Register

---

### Module 2: Questionnaire (Create)

**Description:** The company creates a questionnaire with exactly 5 rating questions, each answered with a 1-5 star rating. Every questionnaire also automatically asks two required respondent questions, **City** and **Gender**, which power the analysis, plus one optional free-text review box. City and Gender are built in and are not counted among the 5 questions.

**Models:**
- Questionnaire: id, user_id, title, description, slug (unique, random), is_active, created_at
- Question: id, questionnaire_id, text, position (1-5)

**Rules:**
- Exactly 5 rating questions per questionnaire; City and Gender are fixed fields added to every questionnaire
- Default suggested questions (editable): shopping experience, product quality, delivery, pricing, overall satisfaction

**API Endpoints:**
- POST /api/v1/questionnaires - Create questionnaire with its 5 questions
- GET /api/v1/questionnaires - List my questionnaires
- GET /api/v1/questionnaires/{id} - Get one
- PUT /api/v1/questionnaires/{id} - Edit title and question text
- PATCH /api/v1/questionnaires/{id}/active - Turn collection on/off
- DELETE /api/v1/questionnaires/{id} - Delete

**Frontend Pages:**
- /questionnaires - List
- /questionnaires/new - Create (pre-filled with 5 suggested questions)
- /questionnaires/:id/edit - Edit

---

### Module 3: QR Code Sharing

**Description:** Each questionnaire has a public link and a downloadable QR code that opens it.

**API Endpoints:**
- GET /api/v1/questionnaires/{id}/qr?format=png|svg - QR code image (encodes `{FRONTEND_URL}/s/{slug}`)

**Frontend Pages:**
- /questionnaires/:id/share - Show QR code, Download PNG/SVG, Copy link, Print view

---

### Module 4: Customer Feedback (Scan and Submit)

**Description:** Customer scans the QR code, lands on a mobile-friendly page, enters City and Gender, rates the 5 questions (1-5 stars), optionally writes a review and submits.

**Models:**
- Submission: id, questionnaire_id, city, gender (female/male/other/prefer_not_to_say), review_text (optional), submitted_at, ip_hash
- Rating: id, submission_id, question_id, value (1-5)

**API Endpoints:**
- GET /api/v1/public/questionnaires/{slug} - Fetch active questionnaire (no auth)
- POST /api/v1/public/questionnaires/{slug}/submissions - Submit ratings and review (no auth, rate limited)

**Rules:**
- City: required free text (max 80 chars), trimmed and normalized (case-insensitive) so "chennai" and "Chennai" group together; suggest existing cities as the customer types
- Gender: required, one of Female, Male, Other, Prefer not to say

**Frontend Pages:**
- /s/:slug - Public mobile-first questionnaire page (City, Gender, then 5 star ratings, then optional review)
- /s/:slug/thanks - Thank-you page
- Inactive/unknown slug shows a "not available" page

---

### Module 5: Results (Analysis View)

**Description:** Company sees an analysis of feedback broken down by **City**, **Gender** and **Ratings**, with filters that combine them.

**Analysis view contents:**
- Summary cards: total submissions, overall average rating
- **Ratings:** average per question and rating distribution (1-5 stars)
- **By City:** submissions and average rating per city (overall and per question), sorted by volume
- **By Gender:** submissions and average rating per gender (overall and per question)
- **Cross view:** City x Gender table of average rating
- Filters: city, gender, rating range, date range (all charts, tables and the reviews list respect the filters)
- Reviews list showing rating, city, gender and review text

**API Endpoints:**
- GET /api/v1/questionnaires/{id}/results - Summary, per-question averages, rating distribution (accepts filters: city, gender, min_rating, max_rating, date_from, date_to)
- GET /api/v1/questionnaires/{id}/results/by-city - Count and averages grouped by city
- GET /api/v1/questionnaires/{id}/results/by-gender - Count and averages grouped by gender
- GET /api/v1/questionnaires/{id}/results/cross - City x Gender averages
- GET /api/v1/questionnaires/{id}/submissions - Paginated list (ratings, city, gender, review), same filters
- GET /api/v1/questionnaires/{id}/submissions/export - CSV export, same filters

**Frontend Pages:**
- /questionnaires/:id/results - Analysis view with filter bar, summary cards, rating bars, city and gender charts, cross table and reviews list

---

## MVP SCOPE

### Must Have (MVP)
- [x] Company registration and login
- [x] Create a questionnaire with 5 questions
- [x] Generate and download QR code / share link
- [x] Customer scans the QR code and submits city, gender, star ratings and a review (no login)
- [x] Company views an analysis of ratings by city and gender, with filters

### Nice to Have (Post-MVP)
- [ ] AI sentiment analysis of reviews
- [ ] Trends over time and age-group analysis
- [ ] Email notifications for new feedback
- [ ] Multiple question types
- [ ] Google OAuth
- [ ] Multi-user teams

---

## ACCEPTANCE CRITERIA

### Authentication
- [ ] Company can register and login with email/password
- [ ] JWT tokens work with refresh
- [ ] Protected pages redirect to login

### Questionnaire
- [ ] Company can create a questionnaire with exactly 5 questions
- [ ] Company can edit question text and turn collection on/off
- [ ] A company can only see and edit its own questionnaires

### QR Code
- [ ] Each questionnaire has a unique public link and QR code
- [ ] QR code downloads as PNG and SVG and opens the questionnaire when scanned
- [ ] Inactive questionnaires are not accessible via the link

### Customer Feedback
- [ ] Customer can submit without an account
- [ ] City, Gender and all 5 ratings (1-5) are required and validated server-side; review text is optional (max 1000 chars)
- [ ] Same city typed in different casing is grouped together
- [ ] Public submission endpoint is rate limited
- [ ] Page works well on mobile screens

### Results
- [ ] Company sees total submissions, average per question and overall average
- [ ] Company sees submissions and average rating grouped by city and by gender
- [ ] City x Gender cross table is shown
- [ ] Filters by city, gender, rating range and date update all views
- [ ] Company can read all reviews and export filtered CSV

### Quality
- [ ] All API endpoints documented in OpenAPI
- [ ] Backend test coverage 80%+
- [ ] Frontend TypeScript strict mode passes
- [ ] Docker builds and runs successfully

---

## SPECIAL REQUIREMENTS

### Security
- [x] Rate limiting on auth and public submission endpoints
- [x] Input validation on all endpoints
- [x] SQL injection prevention
- [x] XSS prevention (escape review text)
- [x] IP stored only as a salted hash

### Integrations
- [x] QR code generation library (`qrcode` or `segno`)
- [ ] Email service (post-MVP)
- [ ] Payments (none)

---

## AGENTS

| Agent | Role | Works On |
|-------|------|----------|
| DATABASE-AGENT | Creates all models and migrations | All database models |
| BACKEND-AGENT | Builds API endpoints and services | All modules' backends |
| FRONTEND-AGENT | Creates UI pages and components | All modules' frontends |
| DEVOPS-AGENT | Sets up Docker, CI/CD, environments | Infrastructure |
| TEST-AGENT | Writes unit and integration tests | All code |
| REVIEW-AGENT | Security and code quality audit | All code |

---

# READY?

```bash
/generate-prp INITIAL.md
```

Then:

```bash
/execute-prp PRPs/customer-feedback-qr-survey-prp.md
```
