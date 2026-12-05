-- V5: Developer portal accounts, multi-system developer ownership, and backfill pre-Sprint-2 staff uploads

ALTER TABLE users ADD COLUMN organization_name VARCHAR(150);

ALTER TABLE system_registrations ALTER COLUMN requested_by_user_id DROP NOT NULL;
ALTER TABLE system_registrations ADD COLUMN developer_user_id UUID REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX idx_system_registrations_dev_user ON system_registrations (developer_user_id);

ALTER TABLE api_clients ADD COLUMN developer_user_id UUID REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX idx_api_clients_dev_user ON api_clients (developer_user_id);

-- Reassign pre-Sprint-2 human staff uploads that V4 placed in SANDBOX to their owner's department collection
-- so staff users permanently see their earlier uploaded documents.
UPDATE documents d
SET collection_id = (
    SELECT c.id
    FROM users u
    JOIN collections c ON c.owner_department_id = u.department_id AND c.is_sandbox = FALSE
    WHERE u.id = d.owner_user_id
    ORDER BY c.code ASC
    LIMIT 1
)
WHERE d.collection_id = '22222222-2222-2222-2222-222222222207'
  AND d.api_client_id IS NULL
  AND d.owner_user_id IS NOT NULL
  AND EXISTS (
      SELECT 1
      FROM users u
      JOIN collections c ON c.owner_department_id = u.department_id AND c.is_sandbox = FALSE
      WHERE u.id = d.owner_user_id
  );
