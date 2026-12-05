CREATE TABLE documents (
    id UUID PRIMARY KEY,
    reference_code VARCHAR(32) NOT NULL UNIQUE,
    owner_user_id UUID NOT NULL REFERENCES users(id),
    api_client_id UUID NULL,
    original_file_name VARCHAR(255) NOT NULL,
    stored_path VARCHAR(512) NULL,
    mime_type VARCHAR(120) NOT NULL,
    size_bytes BIGINT NOT NULL,
    status VARCHAR(32) NOT NULL,
    scan_status VARCHAR(32) NOT NULL,
    scan_details VARCHAR(512) NULL,
    extraction_method VARCHAR(32) NULL,
    extracted_text TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_documents_owner_user_id ON documents (owner_user_id);
CREATE INDEX idx_documents_status ON documents (status);
CREATE INDEX idx_documents_created_at ON documents (created_at DESC);
