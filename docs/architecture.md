# ResolveX Architecture & Entity-Relationship Reference

## 1. System Architecture

ResolveX follows a clean, layered client–server architecture where the **Spring Boot REST API** owns all business rules, role-based access control, SLA evaluation, and relational persistence.

```mermaid
flowchart LR
    User["Employee / Agent / Admin Browser"] -->|"HTTPS / React SPA (Vite + Tailwind)"| Proxy["Reverse Proxy / Nginx"]
    Proxy -->|"/api/* REST + Bearer JWT"| Security["Spring Security + JwtAuthenticationFilter"]
    Security --> Controllers["Domain REST Controllers"]
    Controllers --> Services["Business Services (Tickets, SLA, KB, Notifications, Admin, AI)"]
    Services --> Repos["Spring Data JPA Repositories"]
    Repos --> MySQL[("MySQL 8.0 + Flyway Migrations")]
    Services -->|"Local Storage / Volume"| Uploads["Attachment Storage (5 MB max, allowlisted types)"]
    Services -.->|"Optional, key-gated"| LLM["OpenAI-Compatible Gateway"]
```

### Layered Responsibilities
1. **Frontend (`frontend/src/`)**:
   - `app/`: `AuthProvider`, `ProtectedRoute`, `RoleGuard`, `GuestOnlyRoute`
   - `api/`: Centralized `apiRequest` client attaching `Authorization: Bearer <token>`, parsing structured `ApiErrorResponse` payloads, and handling `401` session expiration
   - `components/ui/` & `components/layout/`: Midnight-navy/electric-violet/cyan design tokens, accessible `Button`, `Input`, `Select`, `Textarea`, `DataTable`, `Modal`, `ConfirmDialog`, `Pagination`, `ToastProvider`, and responsive `AppShell`
   - `pages/`: `LandingPage`, `LoginPage`, `DashboardPage`, `CreateTicketPage`, `TicketsListPage`, `TicketDetailPage`, `AgentQueuePage`, `KnowledgeBasePage`, `NotificationsPage`, `AdminUsersTeamsPage`, `AdminSettingsPage`, `ProfilePage`
2. **Backend (`backend/src/main/java/com/resolvex/`)**:
   - `auth/`: Stateless JWT (`jjwt`), `TokenDenylistService` for logout revocation, `BCryptPasswordEncoder`, `SecurityConfig`, `SecurityProblemHandler`
   - `tickets/`: `TicketController`, `TicketQueryService`, `TicketCommandService`, `TicketAuthorizationHelper`, `TicketNumberGenerator` (`RX-YYYY-NNNNNN`), `PriorityMatrix`, `AttachmentStorageService`
   - `sla/`: `BusinessHoursSlaCalculator` (Mon–Fri `09:00–18:00`, configurable `SLA_TIMEZONE`), `SlaEvaluationService`
   - `notifications/`: Targeted alerts (`TICKET_CREATED`, `TICKET_ASSIGNED`, `PUBLIC_COMMENT`, `INFO_REQUESTED`, `TICKET_RESOLVED`, `TICKET_CLOSED`, `TICKET_REOPENED`)
   - `kb/`: Role-scoped Knowledge Base search and publishing (`PUBLISHED` vs `DRAFT`/`ARCHIVED`)
   - `admin/`: `AdminManagementController`, `AdminOverviewController`, `AuditService`
   - `ai/`: Advisory classification, KB recommendations, similar tickets, and source-grounded RAG assistant (`AI_PROVIDER_API_KEY`-gated with local retrieval fallback)

---

## 2. Database Schema & ER Diagram (`V1__init_schema.sql`)

All schema changes are managed reproducibly via **Flyway** (`backend/src/main/resources/db/migration/`). Timestamps are stored in UTC (`TIMESTAMP(6)`).

```mermaid
erDiagram
    users ||--o{ tickets : creates
    users ||--o{ tickets : assigned_to
    support_teams ||--o{ tickets : owns
    categories ||--o{ tickets : categorizes
    support_teams ||--o{ categories : default_team
    users }o--o{ support_teams : team_members
    tickets ||--o{ ticket_comments : has
    tickets ||--o{ ticket_attachments : has
    tickets ||--o{ ticket_status_history : tracks
    tickets ||--o{ ticket_assignment_history : tracks
    tickets ||--o| ticket_feedback : receives
    users ||--o{ notifications : receives
    tickets ||--o{ notifications : relates_to
    categories ||--o{ knowledge_articles : groups
    users ||--o{ audit_events : triggers

    users {
        bigint id PK
        varchar employee_code UK
        varchar full_name
        varchar email UK
        varchar password_hash
        varchar role
        varchar department
        boolean active
        timestamp created_at
    }
    tickets {
        bigint id PK
        varchar ticket_number UK
        varchar title
        text description
        bigint category_id FK
        varchar impact
        varchar urgency
        varchar priority
        varchar status
        text resolution_summary
        bigint created_by FK
        bigint assigned_to FK
        bigint team_id FK
        timestamp created_at
        timestamp updated_at
        timestamp first_response_at
        timestamp resolved_at
        timestamp closed_at
    }
    sla_policies {
        bigint id PK
        varchar priority UK
        int response_target_minutes
        int resolution_target_minutes
        boolean active
        timestamp updated_at
    }
```

---

## 3. Ticket Status State Machine

```mermaid
stateDiagram-v2
    [*] --> OPEN : Employee creates ticket
    OPEN --> IN_PROGRESS : Agent claims / starts investigation
    OPEN --> WAITING_FOR_EMPLOYEE : Agent requests info
    OPEN --> RESOLVED : Agent resolves with summary
    IN_PROGRESS --> WAITING_FOR_EMPLOYEE : Agent requests info
    IN_PROGRESS --> RESOLVED : Agent resolves with summary
    IN_PROGRESS --> OPEN : Agent returns to queue
    WAITING_FOR_EMPLOYEE --> IN_PROGRESS : Agent resumes
    WAITING_FOR_EMPLOYEE --> RESOLVED : Agent resolves with summary
    RESOLVED --> CLOSED : Employee confirms resolution (or Agent closes)
    RESOLVED --> OPEN : Employee reopens with reason
    CLOSED --> OPEN : Employee reopens with reason
```

---

## 4. Key Architectural & Security Decisions

- **Stateless JWT + Logout Revocation**: Tokens carry a `jti` claim checked against `TokenDenylistService` until expiration so `POST /api/auth/logout` immediately invalidates active tokens.
- **Internal Note Privacy**: `TicketQueryService` and `AiAssistanceService` exclude `INTERNAL` comments whenever the caller is `EMPLOYEE`, and `TicketCommandService` blocks employees from posting `INTERNAL` notes (`403 Forbidden`).
- **Soft Deactivation**: Users and categories are deactivated (`active = false`) rather than deleted so foreign keys and audit logs stay intact.
- **Attachment Safety**: Uploads are capped at 5 MB, validated against an explicit extension and MIME allowlist (`png`, `jpg`, `jpeg`, `pdf`, `txt`, `log`, `csv`), stored with random UUID keys, and checked against path traversal.
- **Optional AI**: Works cleanly without `AI_PROVIDER_API_KEY` using local cosine-similarity retrieval; never auto-merges or auto-closes tickets.
