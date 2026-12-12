# TicketX — Full-Stack Architecture & Phased Implementation Plan

## 1. System Architecture

TicketX follows a modular, layered TypeScript architecture with strict separation of concerns:
- **Backend (`backend/`)**: Node.js + Express.js + TypeScript + Prisma ORM + PostgreSQL.
  - `routes/` → Express route wiring and middleware composition
  - `middleware/` → JWT auth, RBAC (`USER` / `ADMIN`), rate limiting, centralized error handler
  - `validators/` → Zod request validation schemas
  - `controllers/` → HTTP transport translation only (no business logic or DB queries)
  - `services/` → Pure domain/business rules (unique event codes, past-event guards, price snapshots, atomic booking & cancellation)
  - `repositories/` → Prisma data access and PostgreSQL transactions (`$transaction`)
- **Frontend (`frontend/`)**: React + TypeScript + Vite + Tailwind CSS + React Router + Axios + Lucide React.
- **DevOps (`docker-compose.yml`, `.github/workflows/`, `infrastructure/terraform/`)**: Dockerized services, CI/CD, security scanning (Trivy, Gitleaks), code quality (SonarQube), Terraform AWS IaC, monitoring (Prometheus + Grafana), and load testing (k6).

## 2. Database Model (PostgreSQL + Prisma)

- **User**: `id (UUID)`, `name`, `email (unique)`, `passwordHash`, `role (Role enum: USER | ADMIN)`, timestamps
- **Event**: `id (UUID)`, `eventCode (unique)`, `name`, `venue`, `category (Category enum: CONCERT | CONFERENCE | SPORTS | THEATRE | OTHER)`, `dateTime`, `ticketPrice (Decimal)`, `seatsAvailable (Int >= 0)`, timestamps; indexed on `(dateTime)`, `(category)`
- **Booking**: `id (UUID)`, `userId (FK)`, `eventId (FK)`, `tickets (Int >= 1)`, `totalPrice (Decimal)`, `status (BookingStatus enum: CONFIRMED | CANCELLED)`, `bookedAt`, `cancelledAt?`; indexed on `(userId)`, `(eventId)`

### Concurrency Safety
Ticket booking uses PostgreSQL transactions with atomic conditional updates (`UPDATE ... WHERE id = $1 AND "seatsAvailable" >= $2 AND "dateTime" > NOW()`) so concurrent requests can never oversell inventory or produce negative `seatsAvailable`.

## 3. Execution Roadmap (Feature Branches & TDD)

| Phase | Branch | Scope |
| :--- | :--- | :--- |
| Phase 0 | `feature/project-setup` | Repo initialization, directory skeleton, GitHub remote integration, docs |
| Phase 1 | `feature/database-schema` | PostgreSQL Docker setup, Prisma schema, migrations, config, error handling, validation |
| Phase 2 | `feature/authentication` | Red-Green-Refactor TDD for `/api/auth/register`, `/api/auth/login`, JWT, RBAC, rate limiting |
| Phase 3 | `feature/event-management` & `feature/event-search` | Red-Green-Refactor TDD for Event CRUD, unique `eventCode`, upcoming listing, search filters |
| Phase 4 | `feature/booking-system` & `feature/booking-cancellation` | Red-Green-Refactor TDD for booking, seat restoration, cancellation guards, concurrency tests |
| Phase 5 | Verification on branches + `main` | Full backend test suite, >=80% meaningful coverage, security & DB integrity audit |
| Phase 6–7 | `feature/frontend-*` & `feature/admin-dashboard` | React + Tailwind SPA, Vitest + RTL tests, full-stack API integration |
| Phase 8 | `chore/documentation` | README, live screenshots, test report, My AI Usage, unmodified `prompts/` logs |
| Phase 9–10 | DevOps & Cloud branches | Dockerfiles, Docker Compose, GitHub Actions, Trivy, Gitleaks, SonarQube, Terraform, Monitoring, k6 |
