# ImproveX AI — REST API Documentation

Base URL: `http://localhost:5000/api`

All protected routes require `Authorization: Bearer <jwt_token>`. All company-scoped resources automatically enforce isolation via `req.user.companyId`.

---

## Health & System Info

- `GET /api/health` — Returns service health, `databaseMode` (`mongodb` or `local-demo`), `aiMode`, and upload limits.

## Authentication

- `POST /api/auth/register` — Register a user (`{ name, email, password, role? }`). Returns `{ token, user, company }`.
- `POST /api/auth/login` — Authenticate (`{ email, password }`). Returns `{ token, user, company }`.
- `POST /api/auth/demo` — Enter Local Demo Mode as the fictional demo workspace user. Returns `{ token, user, company, demoNotice }`.
- `GET /api/auth/me` — Get current authenticated user & company profile.
- `PATCH /api/auth/me` — Update current user display name (`{ name }`).

## Company Onboarding & Departments

- `GET /api/companies` — Get current user's company and departments.
- `POST /api/companies` / `PUT /api/companies` — Create or update company profile (`{ name, industry, size, description?, goals?, challenges?, departments? }`).
- `POST /api/companies/reset-demo` — Reset fictional demo workspace data (demo workspaces only).
- `GET /api/departments` — List departments for the company.
- `POST /api/departments` — Add a department (`{ name, headName?, description? }`).
- `DELETE /api/departments/:id` — Remove a department (`owner` / `manager`).

## Dashboard

- `GET /api/dashboard` — Returns KPIs, department insights, review trends, KPI comparisons, latest analysis, and recent activity logs.

## Data Collection: Documents

- `GET /api/documents` — List company documents.
- `POST /api/documents` — Multipart upload (`file` field: PDF, CSV, or XLSX/XLS; optional `category`). Extracts text/rows safely.
- `DELETE /api/documents/:id` — Delete document metadata and stored file (`owner` / `manager`).

## Data Collection: Questionnaires

- `GET /api/questionnaires` — List assessment templates.
- `GET /api/questionnaire-responses` — List saved company assessment responses.
- `POST /api/questionnaire-responses` — Submit structured questionnaire answers (`{ questionnaireId?, respondentRole?, notes?, answers: [...] }`).

## Customer Reviews & Review Intelligence

- `GET /api/reviews` — List company customer reviews.
- `POST /api/reviews` — Create single review (`{ text, rating, source?, reviewDate? }`). Automatically computes sentiment & service issues.
- `POST /api/reviews/import/preview` — Multipart CSV/XLSX upload (`file`). Validates rows and returns `{ totalRows, validCount, invalidCount, validRows, invalidRows }` without saving.
- `POST /api/reviews/import` — Import validated reviews either via multipart `file` or JSON `{ reviews: [...] }`.
- `DELETE /api/reviews/:id` — Delete a review (`owner` / `manager`).
- `GET /api/reviews/intelligence` — Returns sentiment counts, rating distribution, monthly trends, repeated complaints with evidence quotes, and positive themes.

## AI Analysis, Findings & Recommendations

- `POST /api/analysis/run` — Run cross-source analysis (`{ focusNote? }`). Returns `{ analysis, findings, recommendations }`. Returns `status: "insufficient_data"` if no data exists.
- `GET /api/analysis` — List past analyses.
- `GET /api/analysis/:id` — Get specific analysis with linked findings and recommendations.
- `GET /api/findings` — List findings (supports `?analysisId=`, `?severity=`, `?department=`).
- `GET /api/recommendations` — List recommendations (supports `?status=`, `?analysisId=`).
- `PATCH /api/recommendations/:id` — Manager review (`owner` / `manager`): update `status` (`pending | approved | rejected | edited`), `managerNotes`, `title`, `recommendedSolution`, `implementationSteps`, `priority`, `effort`, `suggestedReviewDate`.

## Implementation Tasks

- `GET /api/tasks` — List tasks (supports `?department=`, `?priority=`, `?status=`). Includes computed `isOverdue`.
- `POST /api/tasks` — Create task (`{ recommendationId?, findingId?, title, description?, department?, ownerName, deadline, priority?, status? }`). If `recommendationId` is provided, requires recommendation status `approved` or `edited`.
- `PATCH /api/tasks/:id` — Update task fields or append a progress `note`.
- `DELETE /api/tasks/:id` — Delete task (`owner` / `manager`).

## Productivity Metrics & Reports

- `GET /api/metrics` — List company KPIs with computed delta, safe percentage change, and status (`improved | worsened | unchanged`).
- `POST /api/metrics` — Define baseline KPI (`{ name, unit?, category?, department?, baselineValue, currentValue?, targetValue?, direction? }`).
- `POST /api/metrics/:id/measurements` — Record a timestamped KPI measurement (`{ value, date?, note? }`).
- `DELETE /api/metrics/:id` — Delete KPI (`owner` / `manager`).
- `GET /api/reports` — Generate full structured business analysis & progress report JSON.
