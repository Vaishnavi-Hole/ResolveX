# ResolveX — Smart IT Support Management Platform

**Report. Track. Resolve.**

ResolveX is a full-stack enterprise IT support management web application built with **React + Vite + TypeScript + Tailwind CSS**, **Java 21 + Spring Boot**, and **MySQL 8.0**. It replaces scattered support emails and chat pings with structured ticket lifecycles, server-enforced RBAC, private agent collaboration, configurable business-hour SLAs, searchable knowledge articles, and optional source-grounded AI assistance.

---

## Project Milestones

- [x] Milestone 0: Environment inspection & architecture plan
- [x] Milestone 1: Repository skeleton, `/api/health`, and frontend connectivity check
- [x] Milestone 2: Design system, reusable accessible UI primitives, and responsive shell
- [x] Milestone 3: Relational MySQL schema, Flyway migrations (`V1` + `V2`), JPA entities, and global error handling
- [x] Milestone 4: Stateless JWT authentication, BCrypt password hashing, logout token revocation, and RBAC guards
- [x] Milestone 5: Employee workflow (ticket creation, `RX-YYYY-NNNNNN` IDs, attachments, filters, pagination, confirm/reopen/feedback)
- [x] Milestone 6: Support agent workflow (permitted team queues, assignment history, validated transitions, internal notes)
- [x] Milestone 7: Admin console & audit logging (users, teams, categories, SLA policies, immutable audit events)
- [x] Milestone 8: Targeted in-app notifications & role-scoped Knowledge Base
- [x] Milestone 9: Business-hours SLA calculator (`Mon–Fri 09:00–18:00`, configurable timezone) & operational indicators
- [x] Milestone 10: Optional AI assistance (human-reviewed classification, similar tickets, KB recommendations, cited RAG)
- [x] Milestone 11: End-to-end HTTP acceptance QA, security headers, and production builds
- [x] Milestone 12: Production config, Docker Compose, architecture/ER docs, Postman collection, and demo guide

---

## Key Features

- **Role-Based Access Control (Backend + Frontend)**:
  - **Employee**: Submit tickets with impact/urgency priority calculation, upload safe attachments (`<= 5 MB`), filter/search personal tickets, view public timeline, confirm resolution or reopen with reason, and submit 1–5★ feedback.
  - **Support Agent**: Work within assigned and permitted team queues (`All Permitted`, `Assigned to Me`, `Unassigned`, `Team Queue`), claim/assign tickets, record private **Internal Notes** (never returned in Employee API responses), enforce valid status transitions, and require a documented resolution summary.
  - **Administrator**: Provision/deactivate users (preserving audit integrity), manage support teams and categories, configure SLA targets per priority, monitor approaching/overdue SLA counts, and inspect immutable audit logs.
- **SLA Business-Hours Engine**: Computes `responseDueAt` / `resolutionDueAt` and evaluates `ON_TRACK`, `APPROACHING`, `OVERDUE`, and `MET` states across weekends and configured timezones.
- **Notifications & Knowledge Base**: Targeted alerts for ticket creation, assignment, public replies, info requests, and resolutions; searchable KB articles with `PUBLISHED` vs `DRAFT`/`ARCHIVED` visibility controls.
- **Optional Source-Grounded AI**: Advises category/priority and surfaces cited KB/ticket answers; works completely without an external API key via local cosine-similarity retrieval and refuses unsupported answers.

---

## Repository Structure

```text
ResolveX/
├── .env.example                            # Environment variable template
├── .gitignore
├── docker-compose.yml                      # Full-stack MySQL + Backend + Frontend deployment
├── README.md
├── docs/
│   ├── architecture.md                     # Architecture, ER diagram, state machine & security notes
│   ├── DEMO_GUIDE.md                       # 5-minute end-to-end interview walkthrough
│   └── ResolveX.postman_collection.json    # Importable REST API test collection
├── backend/                                # Java 21 + Spring Boot 3.4 + Flyway + Spring Security
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/main/resources/
│       ├── application.yml
│       ├── application-prod.yml
│       └── db/migration/
│           ├── V1__init_schema.sql
│           └── V2__seed_demo_data.sql
└── frontend/                               # React 19 + Vite + TypeScript + Tailwind CSS v4
    ├── Dockerfile
    ├── nginx.conf
    └── src/
        ├── api/                            # Typed REST API clients
        ├── app/                            # AuthProvider & route guards
        ├── components/                     # Reusable UI primitives & AppShell
        ├── pages/                          # Role-scoped pages
        └── types/                          # DTO interfaces synced with backend
```

---

## Architecture & API Documentation

- **Architecture, ER Diagram & State Machine**: See [docs/architecture.md](docs/architecture.md).
- **Live OpenAPI / Swagger UI** (when backend is running):
  - `http://localhost:8080/swagger-ui.html`
  - `http://localhost:8080/v3/api-docs`
- **Postman Collection**: Import [docs/ResolveX.postman_collection.json](docs/ResolveX.postman_collection.json).

---

## Local Setup & Run Instructions

### Option A — Local Java + Node + MySQL 8.0

1. **Create MySQL database & user** (in MySQL Workbench or Shell):
   ```sql
   CREATE DATABASE IF NOT EXISTS resolvex CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER IF NOT EXISTS 'resolvex_user'@'localhost' IDENTIFIED BY 'YOUR_LOCAL_PASSWORD';
   GRANT ALL PRIVILEGES ON resolvex.* TO 'resolvex_user'@'localhost';
   FLUSH PRIVILEGES;
   ```

2. **Configure environment variables**:
   ```powershell
   Copy-Item .env.example .env
   ```
   Update `DB_PASSWORD` and `JWT_SECRET` in `.env` (and export them in your shell before running the backend).

3. **Start the Backend (`backend/`)**:
   ```powershell
   cd backend
   .\mvnw.cmd spring-boot:run
   ```
   Verify health: `GET http://localhost:8080/api/health` and `GET http://localhost:8080/actuator/health`.

4. **Start the Frontend (`frontend/`)**:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

### Option B — Full-Stack Docker Compose

```powershell
Copy-Item .env.example .env
# Edit .env with strong DB_PASSWORD, MYSQL_ROOT_PASSWORD, and JWT_SECRET
docker compose up --build
```
Access the SPA at `http://localhost:5173` (Nginx proxies `/api/*` to the backend container).

---

## Synthetic Demo Accounts

Seeded by [V2__seed_demo_data.sql](backend/src/main/resources/db/migration/V2__seed_demo_data.sql) for local evaluation (**Password for all accounts:** `ResolveX@2026!`):

| Role | Email | Notes |
| :--- | :--- | :--- |
| **Administrator** | `admin@resolvex.demo` | Full user, team, category, SLA & audit access |
| **Support Agent** | `agent.maya@resolvex.demo` | Service Desk Tier 1 & Endpoint/Hardware |
| **Support Agent** | `agent.liam@resolvex.demo` | Network & VPN & Identity & Access |
| **Employee** | `employee.asha@resolvex.demo` | Sample requester with active & resolved tickets |
| **Employee** | `employee.noah@resolvex.demo` | Second requester for ownership isolation demos |

See [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) for a step-by-step walkthrough.

---

## Verification & Test Suites

```powershell
# Backend unit, Flyway, security, SLA, AI & full HTTP acceptance tests
cd backend
.\mvnw.cmd test

# Frontend ESLint, TypeScript check, Vitest UI tests & Vite production build
cd frontend
npm run lint
npm run typecheck
npm test
npm run build
```

---

## Documented Assumptions & Limitations

- **Business Hours**: SLA deadlines use Monday–Friday `09:00–18:00` (`540` minutes/day) in `SLA_TIMEZONE` (default `UTC`); regional public holidays are not modeled.
- **Attachments**: Stored on local disk (`UPLOAD_DIR`) via a replaceable `AttachmentStorageService`; object storage (e.g., S3) is recommended for multi-instance cloud deployments.
- **Token Revocation**: `TokenDenylistService` stores logged-out JWT IDs in memory; multi-replica production deployments should replace it with a shared Redis store or short-lived access/refresh tokens.
- **Local Test Profile**: Automated Maven tests run against H2 in `MODE=MySQL` with Flyway `V1` + `V2` so CI and local checks require no external DB credentials.

---

## Disclaimer

ResolveX is an independent portfolio project using synthetic demo data only. It is not affiliated with or endorsed by any employer.
