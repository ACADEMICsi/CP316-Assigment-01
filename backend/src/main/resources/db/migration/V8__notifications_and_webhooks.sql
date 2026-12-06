ALTER TABLE api_clients ADD COLUMN webhook_secret_encrypted VARCHAR(512);

CREATE TABLE notification_deliveries (
    id UUID PRIMARY KEY,
    channel VARCHAR(16) NOT NULL,
    document_id UUID NOT NULL,
    api_client_id UUID,
    target VARCHAR(512) NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL,
    http_status INTEGER,
    error_message VARCHAR(512),
    attempt_count INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_notification_deliveries_created_at ON notification_deliveries(created_at DESC);
CREATE INDEX idx_notification_deliveries_api_client ON notification_deliveries(api_client_id, created_at DESC);
