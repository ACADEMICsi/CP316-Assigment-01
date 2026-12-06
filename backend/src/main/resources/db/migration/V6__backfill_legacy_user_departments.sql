
-- Revision 3 Sprint 3
-- Backfill legacy user departments

UPDATE users u
SET department_id = (
    SELECT d.id
    FROM departments d
    WHERE LOWER(TRIM(d.name)) = LOWER(TRIM(u.department))
)
WHERE u.department_id IS NULL
  AND u.department IS NOT NULL
  AND EXISTS (
      SELECT 1
      FROM departments d
      WHERE LOWER(TRIM(d.name)) = LOWER(TRIM(u.department))
  );

-- Reassign legacy human uploads to department collections

UPDATE documents d
SET collection_id = (
    SELECT c.id
    FROM users u
    JOIN collections c
        ON c.owner_department_id = u.department_id
    WHERE u.id = d.owner_user_id
      AND c.is_sandbox = FALSE
    ORDER BY c.code ASC
    LIMIT 1
)
WHERE d.collection_id = '22222222-2222-2222-2222-222222222207'
  AND d.api_client_id IS NULL
  AND d.owner_user_id IS NOT NULL
  AND d.created_at < (
      SELECT MIN(created_at)
      FROM collections
  )
  AND EXISTS (
      SELECT 1
      FROM users u
      JOIN collections c
          ON c.owner_department_id = u.department_id
      WHERE u.id = d.owner_user_id
        AND c.is_sandbox = FALSE
  );
