# ResolveX Live Demo Guide

Use this 5-minute walkthrough to demonstrate ResolveX end-to-end in an interview or local showcase.

## Seeded Synthetic Accounts

All seeded accounts share the local demo password: **`ResolveX@2026!`**

| Role | Name | Email | Scope / Permissions |
| :--- | :--- | :--- | :--- |
| **Employee** | Asha Rao | `employee.asha@resolvex.demo` | Creates tickets, tracks own tickets, uploads files, confirms/reopens, searches KB |
| **Employee** | Noah Brooks | `employee.noah@resolvex.demo` | Second employee used to demonstrate ownership isolation (`403` across users) |
| **Support Agent** | Maya Lin | `agent.maya@resolvex.demo` | `Service Desk Tier 1` & `Endpoint & Hardware` queues |
| **Support Agent** | Liam Patel | `agent.liam@resolvex.demo` | `Network & VPN` & `Identity & Access` queues |
| **Administrator** | Elena Vance | `admin@resolvex.demo` | Full user/role/team/category/SLA management, org overview, and audit log |

---

## Walkthrough Script

### 1. Public Landing & Health Check (`/`)
- Open `/` and highlight the live **`API Online · resolvex-api`** status badge backed by `GET /api/health`.
- Walk through the 4-step lifecycle, RBAC summary, and configurable SLA policy overview.

### 2. Employee Workflow (`employee.asha@resolvex.demo`)
1. Sign in at `/login` (in `dev` mode, quick-fill buttons are provided; in `prod`, enter credentials).
2. View the **Support Dashboard** (`/app`) showing real counts (`Open`, `In Progress`, `Waiting for Employee`, `Resolved`) from MySQL.
3. Open **Knowledge Base** (`/app/knowledge-base`) and ask the **Troubleshooting Assistant** *"How do I fix frequent corporate VPN disconnects?"* — note the cited `KB #1` source. Ask an unrelated question to show the honest *Insufficient evidence* response.
4. Open **Create Ticket** (`/app/tickets/new`):
   - Enter a title/description and click **Check Suggestions** to show advisory category classification + KB recommendations (requiring explicit click to apply).
   - Select **Impact = High**, **Urgency = High**, attach a `.log` or `.png` file, and submit.
   - Note the generated **`RX-2026-NNNNNN`** ticket number, automatic team routing, and **SLA Targets** card.

### 3. Support Agent Workflow (`agent.liam@resolvex.demo`)
1. Sign out and sign in as `agent.liam@resolvex.demo`.
2. Open **Agent Queue** (`/app/agent/queue`) and switch between **All Permitted**, **Assigned to Me**, and **Unassigned**.
3. Open the newly created ticket:
   - Assign it to yourself (`Save Assignment`).
   - Post an **Internal Note** (`Comment Visibility = Internal Note`).
   - Post a **Public Reply** (`Comment Visibility = Public Reply`).
   - Try transitioning to `RESOLVED` without a summary to demonstrate backend validation, then enter a valid resolution summary (>= 10 characters) and mark **Resolved**.

### 4. Employee Confirmation & Privacy Proof (`employee.asha@resolvex.demo`)
1. Sign back in as `employee.asha@resolvex.demo`.
2. Open **Notifications** (`/app/notifications`) to see the targeted `TICKET_RESOLVED` and `PUBLIC_COMMENT` alerts (and notice the internal note never generated an alert).
3. Open the ticket detail page:
   - Confirm the **Internal Note is completely absent** from the employee view.
   - Inspect **Status Timeline** (`OPEN -> RESOLVED`) and **Assignment History**.
   - Click **Confirm Resolution & Close**, then submit a **5-star Resolution Feedback** rating.

### 5. Administrator Console (`admin@resolvex.demo`)
1. Sign in as `admin@resolvex.demo`.
2. Open **Users & Teams** (`/app/admin/users`) to view directory roles, team memberships, and the immutable **System Audit History** table.
3. Open **SLA & Categories** (`/app/admin/settings`) to show configurable response/resolution targets and category-to-team routing.
