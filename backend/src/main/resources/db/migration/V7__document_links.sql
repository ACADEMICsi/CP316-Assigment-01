-- Revision 3 Sprint 4: Attach-by-reference links between stored documents and external business records

CREATE TABLE document_links (
    id UUID PRIMARY KEY,
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    system_name VARCHAR(120) NOT NULL,
    record_number VARCHAR(120) NOT NULL,
    note VARCHAR(500) NULL,
    created_by_actor VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_document_links_doc_sys_rec UNIQUE (document_id, system_name, record_number)
);

CREATE INDEX idx_document_links_document_id ON document_links (document_id);
CREATE INDEX idx_document_links_record_number ON document_links (record_number);
