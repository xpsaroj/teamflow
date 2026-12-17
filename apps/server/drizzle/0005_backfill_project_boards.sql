INSERT INTO "boards" ("project_id")
SELECT "id" FROM "projects"
ON CONFLICT ("project_id") DO NOTHING;
--> statement-breakpoint
WITH default_columns ("status", "name", "ordinal") AS (
  VALUES
    ('BACKLOG', 'Backlog', 0),
    ('TODO', 'To do', 1),
    ('IN_PROGRESS', 'In progress', 2),
    ('IN_REVIEW', 'In review', 3),
    ('DONE', 'Done', 4)
)
INSERT INTO "board_columns" ("board_id", "status", "name", "position")
SELECT board."id", defaults."status"::task_status, defaults."name",
       current_order."next_position" + (row_number() OVER (
         PARTITION BY board."id" ORDER BY defaults."ordinal"
       ) - 1)::integer
FROM "boards" board
CROSS JOIN default_columns defaults
CROSS JOIN LATERAL (
  SELECT coalesce(max("position") + 1, 0) AS "next_position"
  FROM "board_columns"
  WHERE "board_id" = board."id"
) current_order
WHERE NOT EXISTS (
  SELECT 1 FROM "board_columns"
  WHERE "board_id" = board."id" AND "status" = defaults."status"::task_status
)
ON CONFLICT ("board_id", "status") DO NOTHING;
