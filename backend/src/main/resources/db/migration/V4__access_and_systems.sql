-- Revision 3 Sprint 2: Collections, groups, grants, system onboarding, API clients, and document metadata

CREATE TABLE collections (
    id UUID PRIMARY KEY,
    code VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL UNIQUE,
    description TEXT,
    owner_department_id UUID REFERENCES departments(id),
    subject_can_view BOOLEAN NOT NULL DEFAULT FALSE,
    is_sandbox BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

INSERT INTO collections (id, code, name, description, owner_department_id, subject_can_view, is_sandbox) VALUES
    ('22222222-2222-2222-2222-222222222201', 'CLIENT_CONTRACTS', 'Client Contracts', 'Signed client contracts and deal agreements.', '11111111-1111-1111-1111-111111111101', FALSE, FALSE),
    ('22222222-2222-2222-2222-222222222202', 'TENDERS', 'Tenders', 'Bid submissions, tender packages, and commercial proposals.', '11111111-1111-1111-1111-111111111101', FALSE, FALSE),
    ('22222222-2222-2222-2222-222222222203', 'INVOICES_POS', 'Invoices and Purchase Orders', 'Supplier invoices, purchase orders, and delivery notes.', '11111111-1111-1111-1111-111111111102', FALSE, FALSE),
    ('22222222-2222-2222-2222-222222222204', 'FINANCE_RECORDS', 'Finance Records', 'Ledgers, statements, tax filings, and financial audit records.', '11111111-1111-1111-1111-111111111103', FALSE, FALSE),
    ('22222222-2222-2222-2222-222222222205', 'EMPLOYEE_FILES', 'Employee Files', 'Restricted HR letters and personnel records; subject employee may view own file.', '11111111-1111-1111-1111-111111111104', TRUE, FALSE),
    ('22222222-2222-2222-2222-222222222206', 'PROJECT_SITE_DOCS', 'Project and Site Documents', 'Site blueprints, safety inspections, permits, and engineering drawings.', '11111111-1111-1111-1111-111111111105', FALSE, FALSE),
    ('22222222-2222-2222-2222-222222222207', 'SANDBOX', 'Sandbox', 'Isolated testing collection for newly onboarded external systems.', '11111111-1111-1111-1111-111111111107', FALSE, TRUE);

CREATE TABLE access_groups (
    id UUID PRIMARY KEY,
    code VARCHAR(80) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL UNIQUE,
    description TEXT,
    department_id UUID REFERENCES departments(id),
    default_position VARCHAR(40),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_access_groups_dept_pos ON access_groups (department_id, default_position);

INSERT INTO access_groups (id, code, name, description, department_id, default_position) VALUES
    ('33333333-3333-3333-3333-333333333301', 'MARKETING_HEADS', 'Marketing Heads', 'Department heads in Marketing', '11111111-1111-1111-1111-111111111101', 'HEAD'),
    ('33333333-3333-3333-3333-333333333302', 'MARKETING_OFFICERS', 'Marketing Officers', 'Officers in Marketing', '11111111-1111-1111-1111-111111111101', 'OFFICER'),
    ('33333333-3333-3333-3333-333333333303', 'SALES_PROCUREMENT_HEADS', 'Sales and Procurement Heads', 'Department heads in Sales and Procurement', '11111111-1111-1111-1111-111111111102', 'HEAD'),
    ('33333333-3333-3333-3333-333333333304', 'SALES_PROCUREMENT_OFFICERS', 'Sales and Procurement Officers', 'Officers in Sales and Procurement', '11111111-1111-1111-1111-111111111102', 'OFFICER'),
    ('33333333-3333-3333-3333-333333333305', 'FINANCE_HEADS', 'Finance Heads', 'Department heads in Finance', '11111111-1111-1111-1111-111111111103', 'HEAD'),
    ('33333333-3333-3333-3333-333333333306', 'FINANCE_OFFICERS', 'Finance Officers', 'Officers in Finance', '11111111-1111-1111-1111-111111111103', 'OFFICER'),
    ('33333333-3333-3333-3333-333333333307', 'HR_HEADS', 'HR Heads', 'Department heads in HR', '11111111-1111-1111-1111-111111111104', 'HEAD'),
    ('33333333-3333-3333-3333-333333333308', 'HR_OFFICERS', 'HR Officers', 'Officers in HR', '11111111-1111-1111-1111-111111111104', 'OFFICER'),
    ('33333333-3333-3333-3333-333333333309', 'CONSTRUCTION_HEADS', 'Construction Heads', 'Department heads in Construction', '11111111-1111-1111-1111-111111111105', 'HEAD'),
    ('33333333-3333-3333-3333-333333333310', 'CONSTRUCTION_OFFICERS', 'Construction Officers', 'Officers in Construction', '11111111-1111-1111-1111-111111111105', 'OFFICER'),
    ('33333333-3333-3333-3333-333333333311', 'EXECUTIVES_HEADS', 'Executives Heads', 'Executive leadership heads', '11111111-1111-1111-1111-111111111106', 'HEAD'),
    ('33333333-3333-3333-3333-333333333312', 'EXECUTIVES_OFFICERS', 'Executives Officers', 'Executive officers', '11111111-1111-1111-1111-111111111106', 'OFFICER');

CREATE TABLE group_members (
    id UUID PRIMARY KEY,
    group_id UUID NOT NULL REFERENCES access_groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    added_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_group_members_group_user UNIQUE (group_id, user_id)
);

CREATE INDEX idx_group_members_user_id ON group_members (user_id);

CREATE TABLE access_grants (
    id UUID PRIMARY KEY,
    principal_type VARCHAR(20) NOT NULL,
    principal_id UUID NOT NULL,
    collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    permission VARCHAR(20) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NULL,
    granted_by_user_id UUID NULL REFERENCES users(id),
    reason TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_access_grants_unique UNIQUE (principal_type, principal_id, collection_id, permission)
);

CREATE INDEX idx_access_grants_principal ON access_grants (principal_type, principal_id);
CREATE INDEX idx_access_grants_collection ON access_grants (collection_id);

-- Seed exact Section 3 Departments & Access table (Revision 3)
-- Client Contracts: Marketing M, Finance R, Executives R
INSERT INTO access_grants (id, principal_type, principal_id, collection_id, permission, reason) VALUES
    ('44444444-4444-4444-4444-444444444401', 'GROUP', '33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222201', 'MANAGE', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444402', 'GROUP', '33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222201', 'SUBMIT', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444403', 'GROUP', '33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222201', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444404', 'GROUP', '33333333-3333-3333-3333-333333333305', '22222222-2222-2222-2222-222222222201', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444405', 'GROUP', '33333333-3333-3333-3333-333333333306', '22222222-2222-2222-2222-222222222201', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444406', 'GROUP', '33333333-3333-3333-3333-333333333311', '22222222-2222-2222-2222-222222222201', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444407', 'GROUP', '33333333-3333-3333-3333-333333333312', '22222222-2222-2222-2222-222222222201', 'READ',   'Revision 3 Section 3 default'),

-- Tenders: Marketing M, Sales and Procurement S, Construction R, Executives R
    ('44444444-4444-4444-4444-444444444408', 'GROUP', '33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222202', 'MANAGE', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444409', 'GROUP', '33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222202', 'SUBMIT', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444410', 'GROUP', '33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222202', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444411', 'GROUP', '33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222202', 'SUBMIT', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444412', 'GROUP', '33333333-3333-3333-3333-333333333304', '22222222-2222-2222-2222-222222222202', 'SUBMIT', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444413', 'GROUP', '33333333-3333-3333-3333-333333333309', '22222222-2222-2222-2222-222222222202', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444414', 'GROUP', '33333333-3333-3333-3333-333333333310', '22222222-2222-2222-2222-222222222202', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444415', 'GROUP', '33333333-3333-3333-3333-333333333311', '22222222-2222-2222-2222-222222222202', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444416', 'GROUP', '33333333-3333-3333-3333-333333333312', '22222222-2222-2222-2222-222222222202', 'READ',   'Revision 3 Section 3 default'),

-- Invoices and Purchase Orders: Sales and Procurement M, Finance R, Executives R
    ('44444444-4444-4444-4444-444444444417', 'GROUP', '33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222203', 'MANAGE', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444418', 'GROUP', '33333333-3333-3333-3333-333333333304', '22222222-2222-2222-2222-222222222203', 'SUBMIT', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444419', 'GROUP', '33333333-3333-3333-3333-333333333304', '22222222-2222-2222-2222-222222222203', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444420', 'GROUP', '33333333-3333-3333-3333-333333333305', '22222222-2222-2222-2222-222222222203', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444421', 'GROUP', '33333333-3333-3333-3333-333333333306', '22222222-2222-2222-2222-222222222203', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444422', 'GROUP', '33333333-3333-3333-3333-333333333311', '22222222-2222-2222-2222-222222222203', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444423', 'GROUP', '33333333-3333-3333-3333-333333333312', '22222222-2222-2222-2222-222222222203', 'READ',   'Revision 3 Section 3 default'),

-- Finance Records: Finance M, Executives R
    ('44444444-4444-4444-4444-444444444424', 'GROUP', '33333333-3333-3333-3333-333333333305', '22222222-2222-2222-2222-222222222204', 'MANAGE', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444425', 'GROUP', '33333333-3333-3333-3333-333333333306', '22222222-2222-2222-2222-222222222204', 'SUBMIT', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444426', 'GROUP', '33333333-3333-3333-3333-333333333306', '22222222-2222-2222-2222-222222222204', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444427', 'GROUP', '33333333-3333-3333-3333-333333333311', '22222222-2222-2222-2222-222222222204', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444428', 'GROUP', '33333333-3333-3333-3333-333333333312', '22222222-2222-2222-2222-222222222204', 'READ',   'Revision 3 Section 3 default'),

-- Employee Files: HR M (and subject employee when subject_can_view is enabled)
    ('44444444-4444-4444-4444-444444444429', 'GROUP', '33333333-3333-3333-3333-333333333307', '22222222-2222-2222-2222-222222222205', 'MANAGE', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444430', 'GROUP', '33333333-3333-3333-3333-333333333308', '22222222-2222-2222-2222-222222222205', 'SUBMIT', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444431', 'GROUP', '33333333-3333-3333-3333-333333333308', '22222222-2222-2222-2222-222222222205', 'READ',   'Revision 3 Section 3 default'),

-- Project and Site Documents: Sales and Procurement R, Construction M, Executives R
    ('44444444-4444-4444-4444-444444444432', 'GROUP', '33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222206', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444433', 'GROUP', '33333333-3333-3333-3333-333333333304', '22222222-2222-2222-2222-222222222206', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444434', 'GROUP', '33333333-3333-3333-3333-333333333309', '22222222-2222-2222-2222-222222222206', 'MANAGE', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444435', 'GROUP', '33333333-3333-3333-3333-333333333310', '22222222-2222-2222-2222-222222222206', 'SUBMIT', 'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444436', 'GROUP', '33333333-3333-3333-3333-333333333310', '22222222-2222-2222-2222-222222222206', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444437', 'GROUP', '33333333-3333-3333-3333-333333333311', '22222222-2222-2222-2222-222222222206', 'READ',   'Revision 3 Section 3 default'),
    ('44444444-4444-4444-4444-444444444438', 'GROUP', '33333333-3333-3333-3333-333333333312', '22222222-2222-2222-2222-222222222206', 'READ',   'Revision 3 Section 3 default');

CREATE TABLE system_registrations (
    id UUID PRIMARY KEY,
    system_name VARCHAR(120) NOT NULL,
    owning_department_id UUID NOT NULL REFERENCES departments(id),
    responsible_person_name VARCHAR(120) NOT NULL,
    responsible_person_email VARCHAR(255) NOT NULL,
    purpose TEXT NOT NULL,
    webhook_url VARCHAR(512) NULL,
    requested_by_user_id UUID NOT NULL REFERENCES users(id),
    status VARCHAR(32) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_system_registrations_status ON system_registrations (status);

CREATE TABLE system_registration_grants (
    id UUID PRIMARY KEY,
    registration_id UUID NOT NULL REFERENCES system_registrations(id) ON DELETE CASCADE,
    collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    permission VARCHAR(20) NOT NULL,
    decision VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    decided_by_user_id UUID NULL REFERENCES users(id),
    decision_note TEXT NULL,
    decided_at TIMESTAMP WITH TIME ZONE NULL,
    CONSTRAINT uq_sys_reg_grant UNIQUE (registration_id, collection_id, permission)
);

CREATE INDEX idx_sys_reg_grants_reg_id ON system_registration_grants (registration_id);

CREATE TABLE api_clients (
    id UUID PRIMARY KEY,
    registration_id UUID NULL REFERENCES system_registrations(id),
    name VARCHAR(120) NOT NULL UNIQUE,
    owning_department_id UUID NOT NULL REFERENCES departments(id),
    responsible_person_name VARCHAR(120) NOT NULL,
    responsible_person_email VARCHAR(255) NOT NULL,
    purpose TEXT NULL,
    webhook_url VARCHAR(512) NULL,
    key_prefix VARCHAR(24) NOT NULL,
    key_hash VARCHAR(64) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_used_at TIMESTAMP WITH TIME ZONE NULL,
    created_by_user_id UUID NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMP WITH TIME ZONE NULL
);

CREATE INDEX idx_api_clients_status ON api_clients (status);

-- Extend documents table for Revision 3 collections, metadata, and API client submissions
ALTER TABLE documents ALTER COLUMN owner_user_id DROP NOT NULL;
ALTER TABLE documents ADD COLUMN collection_id UUID REFERENCES collections(id);
ALTER TABLE documents ADD COLUMN title VARCHAR(255);
ALTER TABLE documents ADD COLUMN document_type VARCHAR(80);
ALTER TABLE documents ADD COLUMN subject_user_id UUID REFERENCES users(id);
ALTER TABLE documents ADD COLUMN external_reference VARCHAR(120);
ALTER TABLE documents ADD COLUMN checksum VARCHAR(64);
ALTER TABLE documents ADD COLUMN submitted_on_behalf_of_user_id UUID REFERENCES users(id);

UPDATE documents
SET collection_id = '22222222-2222-2222-2222-222222222207'
WHERE collection_id IS NULL;

CREATE INDEX idx_documents_collection_id ON documents (collection_id);
CREATE INDEX idx_documents_subject_user_id ON documents (subject_user_id);
CREATE INDEX idx_documents_external_reference ON documents (external_reference);
CREATE INDEX idx_documents_api_client_id ON documents (api_client_id);
