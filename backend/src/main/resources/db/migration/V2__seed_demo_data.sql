-- Synthetic demo users (demo password: ResolveX@2026!, stored as BCrypt hash)
INSERT INTO users (employee_code, full_name, email, password_hash, role, department, active, created_at) VALUES
('RX-ADM-001', 'Elena Vance', 'admin@resolvex.demo', '$2a$10$G05f59p1DdDp85MOXXtZXuPOjggGUw/uEDYMF9jZhRmGruZ69DPGG', 'ADMIN', 'IT Operations', TRUE, TIMESTAMP '2026-12-01 08:00:00'),
('RX-AGT-001', 'Maya Lin', 'agent.maya@resolvex.demo', '$2a$10$G05f59p1DdDp85MOXXtZXuPOjggGUw/uEDYMF9jZhRmGruZ69DPGG', 'AGENT', 'Service Desk', TRUE, TIMESTAMP '2026-12-01 08:05:00'),
('RX-AGT-002', 'Liam Patel', 'agent.liam@resolvex.demo', '$2a$10$G05f59p1DdDp85MOXXtZXuPOjggGUw/uEDYMF9jZhRmGruZ69DPGG', 'AGENT', 'Network Engineering', TRUE, TIMESTAMP '2026-12-01 08:10:00'),
('RX-EMP-001', 'Asha Rao', 'employee.asha@resolvex.demo', '$2a$10$G05f59p1DdDp85MOXXtZXuPOjggGUw/uEDYMF9jZhRmGruZ69DPGG', 'EMPLOYEE', 'Finance', TRUE, TIMESTAMP '2026-12-01 08:15:00'),
('RX-EMP-002', 'Noah Brooks', 'employee.noah@resolvex.demo', '$2a$10$G05f59p1DdDp85MOXXtZXuPOjggGUw/uEDYMF9jZhRmGruZ69DPGG', 'EMPLOYEE', 'Product Engineering', TRUE, TIMESTAMP '2026-12-01 08:20:00');

INSERT INTO support_teams (name, description, active, created_at) VALUES
('Service Desk Tier 1', 'First-line triage, workstation software, and general support', TRUE, TIMESTAMP '2026-12-01 08:00:00'),
('Network & VPN', 'Corporate Wi-Fi, VPN gateways, and remote connectivity', TRUE, TIMESTAMP '2026-12-01 08:00:00'),
('Endpoint & Hardware', 'Laptop repairs, peripherals, docks, and device provisioning', TRUE, TIMESTAMP '2026-12-01 08:00:00'),
('Identity & Access', 'SSO, MFA resets, and enterprise application permissions', TRUE, TIMESTAMP '2026-12-01 08:00:00');

INSERT INTO team_members (team_id, user_id)
SELECT t.id, u.id FROM support_teams t, users u WHERE t.name = 'Service Desk Tier 1' AND u.email = 'agent.maya@resolvex.demo';
INSERT INTO team_members (team_id, user_id)
SELECT t.id, u.id FROM support_teams t, users u WHERE t.name = 'Endpoint & Hardware' AND u.email = 'agent.maya@resolvex.demo';
INSERT INTO team_members (team_id, user_id)
SELECT t.id, u.id FROM support_teams t, users u WHERE t.name = 'Network & VPN' AND u.email = 'agent.liam@resolvex.demo';
INSERT INTO team_members (team_id, user_id)
SELECT t.id, u.id FROM support_teams t, users u WHERE t.name = 'Identity & Access' AND u.email = 'agent.liam@resolvex.demo';

INSERT INTO categories (name, description, default_team_id, active)
SELECT 'Hardware & Peripherals', 'Laptops, monitors, keyboards, and docking stations', id, TRUE FROM support_teams WHERE name = 'Endpoint & Hardware';
INSERT INTO categories (name, description, default_team_id, active)
SELECT 'Network & Wi-Fi', 'Office wireless, Ethernet ports, and DNS connectivity', id, TRUE FROM support_teams WHERE name = 'Network & VPN';
INSERT INTO categories (name, description, default_team_id, active)
SELECT 'VPN & Remote Access', 'Remote VPN client tunnels and split-tunnel issues', id, TRUE FROM support_teams WHERE name = 'Network & VPN';
INSERT INTO categories (name, description, default_team_id, active)
SELECT 'Software & Licensing', 'IDE, productivity suites, and license renewals', id, TRUE FROM support_teams WHERE name = 'Service Desk Tier 1';
INSERT INTO categories (name, description, default_team_id, active)
SELECT 'Account & Access', 'Password resets, MFA enrollment, and role access', id, TRUE FROM support_teams WHERE name = 'Identity & Access';

-- Configurable SLA targets in business minutes (9 business hours/day = 540 min/day)
INSERT INTO sla_policies (priority, response_target_minutes, resolution_target_minutes, active, updated_at) VALUES
('LOW', 1080, 2700, TRUE, TIMESTAMP '2026-12-01 08:00:00'),
('MEDIUM', 540, 1620, TRUE, TIMESTAMP '2026-12-01 08:00:00'),
('HIGH', 240, 540, TRUE, TIMESTAMP '2026-12-01 08:00:00'),
('CRITICAL', 60, 240, TRUE, TIMESTAMP '2026-12-01 08:00:00');

INSERT INTO tickets (
    ticket_number, title, description, category_id, impact, urgency, priority, status,
    resolution_summary, created_by, assigned_to, team_id, created_at, updated_at, first_response_at, resolved_at, closed_at
)
SELECT
    'RX-2026-000001',
    'Corporate VPN disconnects every 10 minutes on macOS',
    'VPN client drops tunnel session during video calls with timeout error 412.',
    c.id, 'MEDIUM', 'HIGH', 'HIGH', 'IN_PROGRESS',
    NULL, emp.id, agt.id, tm.id,
    TIMESTAMP '2026-12-16 09:30:00', TIMESTAMP '2026-12-16 10:15:00', TIMESTAMP '2026-12-16 10:15:00', NULL, NULL
FROM categories c, users emp, users agt, support_teams tm
WHERE c.name = 'VPN & Remote Access' AND emp.email = 'employee.asha@resolvex.demo'
  AND agt.email = 'agent.liam@resolvex.demo' AND tm.name = 'Network & VPN';

INSERT INTO tickets (
    ticket_number, title, description, category_id, impact, urgency, priority, status,
    resolution_summary, created_by, assigned_to, team_id, created_at, updated_at, first_response_at, resolved_at, closed_at
)
SELECT
    'RX-2026-000002',
    'USB-C dock dual monitor output flickers intermittently',
    'External monitors connected to desk dock flash black for 2 seconds every few minutes.',
    c.id, 'LOW', 'MEDIUM', 'MEDIUM', 'WAITING_FOR_EMPLOYEE',
    NULL, emp.id, agt.id, tm.id,
    TIMESTAMP '2026-12-16 11:00:00', TIMESTAMP '2026-12-16 13:20:00', TIMESTAMP '2026-12-16 12:05:00', NULL, NULL
FROM categories c, users emp, users agt, support_teams tm
WHERE c.name = 'Hardware & Peripherals' AND emp.email = 'employee.noah@resolvex.demo'
  AND agt.email = 'agent.maya@resolvex.demo' AND tm.name = 'Endpoint & Hardware';

INSERT INTO tickets (
    ticket_number, title, description, category_id, impact, urgency, priority, status,
    resolution_summary, created_by, assigned_to, team_id, created_at, updated_at, first_response_at, resolved_at, closed_at
)
SELECT
    'RX-2026-000003',
    'Request license activation for JetBrains IntelliJ IDEA',
    'New engineering workstation requires Enterprise IntelliJ license assignment.',
    c.id, 'LOW', 'LOW', 'LOW', 'OPEN',
    NULL, emp.id, NULL, tm.id,
    TIMESTAMP '2026-12-17 08:45:00', TIMESTAMP '2026-12-17 08:45:00', NULL, NULL, NULL
FROM categories c, users emp, support_teams tm
WHERE c.name = 'Software & Licensing' AND emp.email = 'employee.noah@resolvex.demo'
  AND tm.name = 'Service Desk Tier 1';

INSERT INTO tickets (
    ticket_number, title, description, category_id, impact, urgency, priority, status,
    resolution_summary, created_by, assigned_to, team_id, created_at, updated_at, first_response_at, resolved_at, closed_at
)
SELECT
    'RX-2026-000004',
    'MFA push prompt not arriving after phone upgrade',
    'Replaced mobile handset and unable to approve SSO sign-in prompts.',
    c.id, 'HIGH', 'CRITICAL', 'CRITICAL', 'RESOLVED',
    'Verified employee identity and re-enrolled new authenticator device in SSO directory.',
    emp.id, agt.id, tm.id,
    TIMESTAMP '2026-12-15 07:10:00', TIMESTAMP '2026-12-15 08:25:00', TIMESTAMP '2026-12-15 07:30:00', TIMESTAMP '2026-12-15 08:25:00', NULL
FROM categories c, users emp, users agt, support_teams tm
WHERE c.name = 'Account & Access' AND emp.email = 'employee.asha@resolvex.demo'
  AND agt.email = 'agent.liam@resolvex.demo' AND tm.name = 'Identity & Access';

INSERT INTO ticket_comments (ticket_id, author_id, body, visibility, created_at)
SELECT t.id, u.id, 'Investigating gateway session logs for your region. Please confirm your VPN client version.', 'PUBLIC', TIMESTAMP '2026-12-16 10:15:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000001' AND u.email = 'agent.liam@resolvex.demo';

INSERT INTO ticket_comments (ticket_id, author_id, body, visibility, created_at)
SELECT t.id, u.id, 'Internal check: radius session timeout looks low on gw-west-02; checking config.', 'INTERNAL', TIMESTAMP '2026-12-16 10:18:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000001' AND u.email = 'agent.liam@resolvex.demo';

INSERT INTO ticket_comments (ticket_id, author_id, body, visibility, created_at)
SELECT t.id, u.id, 'Could you check whether the dock firmware utility reports version 3.1 or older?', 'PUBLIC', TIMESTAMP '2026-12-16 13:20:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000002' AND u.email = 'agent.maya@resolvex.demo';

INSERT INTO ticket_comments (ticket_id, author_id, body, visibility, created_at)
SELECT t.id, u.id, 'Re-enrollment link dispatched and tested successfully.', 'PUBLIC', TIMESTAMP '2026-12-15 08:25:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000004' AND u.email = 'agent.liam@resolvex.demo';

INSERT INTO ticket_status_history (ticket_id, old_status, new_status, changed_by, reason, created_at)
SELECT t.id, NULL, 'OPEN', u.id, 'Ticket created by employee', TIMESTAMP '2026-12-16 09:30:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000001' AND u.email = 'employee.asha@resolvex.demo';

INSERT INTO ticket_status_history (ticket_id, old_status, new_status, changed_by, reason, created_at)
SELECT t.id, 'OPEN', 'IN_PROGRESS', u.id, 'Assigned and started gateway log investigation', TIMESTAMP '2026-12-16 10:15:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000001' AND u.email = 'agent.liam@resolvex.demo';

INSERT INTO ticket_status_history (ticket_id, old_status, new_status, changed_by, reason, created_at)
SELECT t.id, NULL, 'OPEN', u.id, 'Ticket created by employee', TIMESTAMP '2026-12-16 11:00:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000002' AND u.email = 'employee.noah@resolvex.demo';

INSERT INTO ticket_status_history (ticket_id, old_status, new_status, changed_by, reason, created_at)
SELECT t.id, 'OPEN', 'IN_PROGRESS', u.id, 'Started triage', TIMESTAMP '2026-12-16 12:05:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000002' AND u.email = 'agent.maya@resolvex.demo';

INSERT INTO ticket_status_history (ticket_id, old_status, new_status, changed_by, reason, created_at)
SELECT t.id, 'IN_PROGRESS', 'WAITING_FOR_EMPLOYEE', u.id, 'Requested dock firmware version', TIMESTAMP '2026-12-16 13:20:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000002' AND u.email = 'agent.maya@resolvex.demo';

INSERT INTO ticket_status_history (ticket_id, old_status, new_status, changed_by, reason, created_at)
SELECT t.id, NULL, 'OPEN', u.id, 'Ticket created by employee', TIMESTAMP '2026-12-17 08:45:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000003' AND u.email = 'employee.noah@resolvex.demo';

INSERT INTO ticket_status_history (ticket_id, old_status, new_status, changed_by, reason, created_at)
SELECT t.id, NULL, 'OPEN', u.id, 'Ticket created by employee', TIMESTAMP '2026-12-15 07:10:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000004' AND u.email = 'employee.asha@resolvex.demo';

INSERT INTO ticket_status_history (ticket_id, old_status, new_status, changed_by, reason, created_at)
SELECT t.id, 'OPEN', 'IN_PROGRESS', u.id, 'Started MFA recovery', TIMESTAMP '2026-12-15 07:30:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000004' AND u.email = 'agent.liam@resolvex.demo';

INSERT INTO ticket_status_history (ticket_id, old_status, new_status, changed_by, reason, created_at)
SELECT t.id, 'IN_PROGRESS', 'RESOLVED', u.id, 'MFA device re-enrolled and verified', TIMESTAMP '2026-12-15 08:25:00'
FROM tickets t, users u WHERE t.ticket_number = 'RX-2026-000004' AND u.email = 'agent.liam@resolvex.demo';

INSERT INTO knowledge_articles (title, symptoms, problem, solution, category_id, status, created_by, updated_at)
SELECT
    'Fix Frequent Corporate VPN Disconnects on macOS',
    'VPN session drops every 5-15 minutes, especially during video calls or Wi-Fi roaming.',
    'Outdated VPN client profile or IPv6 DNS conflict causes keepalive packet loss.',
    '1. Update the VPN client to the latest approved release. 2. Re-import the corporate gateway profile. 3. Disable temporary Wi-Fi power-saving mode and reconnect.',
    c.id, 'PUBLISHED', u.id, TIMESTAMP '2026-12-10 09:00:00'
FROM categories c, users u WHERE c.name = 'VPN & Remote Access' AND u.email = 'agent.liam@resolvex.demo';

INSERT INTO knowledge_articles (title, symptoms, problem, solution, category_id, status, created_by, updated_at)
SELECT
    'Re-enroll MFA After Changing Mobile Phone',
    'No push notification arrives on the new phone when signing into SSO applications.',
    'Push tokens remain bound to the previous mobile hardware identifier.',
    'Submit an Account & Access ticket or contact Service Desk with your employee code to trigger a fresh MFA enrollment QR link.',
    c.id, 'PUBLISHED', u.id, TIMESTAMP '2026-12-11 10:00:00'
FROM categories c, users u WHERE c.name = 'Account & Access' AND u.email = 'admin@resolvex.demo';
