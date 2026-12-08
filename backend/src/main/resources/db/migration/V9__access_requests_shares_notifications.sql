-- Revision 3 Extension: Cross-department access requests, direct document shares, and targeted per-user ntfy notifications

CREATE TABLE collection_access_requests (
    id UUID PRIMARY KEY,
    requester_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    requester_department_id UUID REFERENCES departments(id),
    collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    permission VARCHAR(20) NOT NULL,
    target_scope VARCHAR(20) NOT NULL DEFAULT 'SELF',
    reason TEXT NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    decided_by_user_id UUID NULL REFERENCES users(id),
    decision_note TEXT NULL,
    decided_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_col_access_req_collection ON collection_access_requests (collection_id, status);
CREATE INDEX idx_col_access_req_requester ON collection_access_requests (requester_user_id, created_at DESC);

CREATE TABLE document_shares (
    id UUID PRIMARY KEY,
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    shared_with_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shared_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note TEXT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_document_shares_doc_recipient UNIQUE (document_id, shared_with_user_id)
);

CREATE INDEX idx_document_shares_recipient ON document_shares (shared_with_user_id);
CREATE INDEX idx_document_shares_document ON document_shares (document_id);

CREATE TABLE user_notifications (
    id UUID PRIMARY KEY,
    recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sender_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(64) NOT NULL,
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    link_url VARCHAR(255) NULL,
    document_id UUID NULL,
    ntfy_topic VARCHAR(120) NULL,
    ntfy_delivered BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_notifications_recipient ON user_notifications (recipient_user_id, created_at DESC);
CREATE INDEX idx_user_notifications_unread ON user_notifications (recipient_user_id, read_at);
