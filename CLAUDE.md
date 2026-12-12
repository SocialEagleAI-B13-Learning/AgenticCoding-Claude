# CLAUDE.md - Customer Feedback QR Survey Project Rules

> Project-specific rules for Claude Code. This file is read automatically.

---

## Project Overview

**Project Name:** Customer Feedback QR Survey
**Description:** A company creates a 5-question questionnaire and shares it via QR code. Customers scan the code, enter city and gender, rate each question (1-5 stars) and optionally write a review. No customer login. Company views analysis by city, gender and ratings.
**Tech Stack:**
- Backend: FastAPI + Python 3.11+
- Frontend: React + Vite + TypeScript
- Database: PostgreSQL + SQLAlchemy
- Auth: JWT, email/password (company users only)
- UI: Chakra UI

---

## Project Structure

```
customer-feedback-qr-survey/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── models/
│   │   │   ├── user.py
│   │   │   ├── questionnaire.py   # Questionnaire, Question
│   │   │   └── submission.py      # Submission (city, gender), Rating
│   │   ├── schemas/
│   │   ├── routers/
│   │   ├── services/              # qr_service, results_service (group-by city/gender/rating)
│   │   └── auth/
│   ├── alembic/
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── context/
│   │   └── types/
│   └── package.json
├── .claude/
│   └── commands/
├── skills/
├── agents/
└── PRPs/
```

---

## Code Standards

### Python (Backend)
```python
# ALWAYS use type hints
def get_questionnaire(db: Session, questionnaire_id: int) -> Questionnaire:
    pass

# ALWAYS add docstrings for public functions
def create_submission(db: Session, slug: str, data: SubmissionCreate) -> Submission:
    """
    Store a customer's ratings and review.

    Args:
        db: Database session
        slug: Public questionnaire slug
        data: Ratings and optional review

    Returns:
        Created Submission object
    """
    pass
```

### TypeScript (Frontend)
```typescript
// ALWAYS define interfaces for props and data
interface Question {
  id: number;
  text: string;
  position: number;
}

// NO any types allowed
const fetchQuestionnaire = async (slug: string): Promise<PublicQuestionnaire> => {
  // ...
};
```

---

## Forbidden Patterns

### Backend
- ❌ Never use `print()` - use `logging` module
- ❌ Never store passwords in plain text (use bcrypt)
- ❌ Never hardcode secrets - use environment variables
- ❌ Never use `SELECT *` - specify columns
- ❌ Never skip input validation

### Frontend
- ❌ Never use `any` type
- ❌ Never leave console.log in production
- ❌ Never skip error handling in async operations
- ❌ Never use inline styles - use Chakra UI props

---

## Module-Specific Rules

### Questionnaire Module
- Every questionnaire belongs to a user (`user_id` foreign key); users may only access their own
- Exactly 5 rating questions per questionnaire, positions 1-5
- City and Gender are fixed built-in respondent fields, not stored as Question rows
- `slug` is unique, random and non-guessable
- Changing question text after submissions exist is allowed; the number of questions is not

### QR Module
- QR encodes `{FRONTEND_URL}/s/{slug}`; support PNG and SVG

### Submission Module
- Public endpoints need no auth but MUST be rate limited
- Only active questionnaires accept submissions
- Require city (max 80 chars), gender (`female`, `male`, `other`, `prefer_not_to_say`) and all 5 ratings, each an integer 1-5; review text optional, max 1000 chars
- Normalize city (trim, collapse spaces, case-insensitive grouping) before storing
- Escape/sanitize review text; store IP only as a salted hash

### Results Module
- Compute averages and group-bys (city, gender, rating) in SQL, not Python loops
- All results endpoints accept the same filters: city, gender, min_rating, max_rating, date_from, date_to
- Index `submissions(questionnaire_id, city)` and `(questionnaire_id, gender)`
- Don't show a city/gender group with fewer than 3 submissions as individual rows if it could identify a respondent (group into "Other")
- Scope all queries to the authenticated user's questionnaires

---

## API Conventions

- All endpoints prefixed with `/api/v1/`
- Public (customer) endpoints live under `/api/v1/public/`
- Use plural nouns: `/questionnaires`, `/submissions`
- Status codes: 200 Success, 201 Created, 400 Bad Request, 401 Unauthorized, 404 Not Found, 409 Conflict, 429 Too Many Requests

---

## Authentication

### JWT Configuration
- Access token expires: 30 minutes
- Refresh token expires: 7 days
- Algorithm: HS256

---

## Environment Variables

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/feedback_survey

# Auth
SECRET_KEY=your-secret-key-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# Privacy
IP_HASH_SALT=change-me

# URLs
FRONTEND_URL=http://localhost:5173

# Frontend
VITE_API_URL=http://localhost:8000
```

---

## Development Commands

```bash
# Backend
cd backend
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload

# Frontend
cd frontend
npm install
npm run dev

# Docker
docker-compose up -d

# Tests
pytest backend/tests -v
cd frontend && npm test

# Linting
ruff check backend/
cd frontend && npm run lint && npm run type-check
```

---

## Commit Message Format

```
feat([module]): add [feature]
fix([module]): fix [bug]
refactor([module]): refactor [component]
test([module]): add tests for [feature]
docs: update [documentation]
```

---

## Skills Reference

| Task | Skill to Read |
|------|---------------|
| Database models | skills/DATABASE.md |
| API + Auth | skills/BACKEND.md |
| React + UI | skills/FRONTEND.md |
| Testing | skills/TESTING.md |
| Deployment | skills/DEPLOYMENT.md |

---

## Agent Coordination

For complex tasks, the ORCHESTRATOR coordinates:
- DATABASE-AGENT → Backend models
- BACKEND-AGENT → API development
- FRONTEND-AGENT → UI components
- TEST-AGENT → Testing
- REVIEW-AGENT → Code review
- DEVOPS-AGENT → Deployment

Read agent definitions in `/agents/` folder.
