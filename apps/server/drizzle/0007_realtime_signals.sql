CREATE FUNCTION "teamflow_emit_realtime"() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  project_id uuid;
  task_id uuid;
  change_kind text;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'tasks' THEN
      project_id := coalesce(NEW.project_id, OLD.project_id);
      task_id := coalesce(NEW.id, OLD.id);
      IF TG_OP = 'INSERT' THEN
        change_kind := 'task.created';
      ELSIF TG_OP = 'DELETE' THEN
        change_kind := 'task.deleted';
      ELSE
        IF NEW.status IS DISTINCT FROM OLD.status THEN
          change_kind := 'task.status';
        ELSIF ROW(NEW.title, NEW.description, NEW.priority, NEW.start_at, NEW.due_at, NEW.parent_task_id, NEW.created_by_id)
              IS DISTINCT FROM ROW(OLD.title, OLD.description, OLD.priority, OLD.start_at, OLD.due_at, OLD.parent_task_id, OLD.created_by_id) THEN
          change_kind := 'task.updated';
        END IF;
        IF NEW.position IS DISTINCT FROM OLD.position THEN
          PERFORM pg_notify('teamflow_realtime', jsonb_build_object(
            'scope', 'project', 'projectId', project_id, 'kind', 'board.changed'
          )::text);
        END IF;
      END IF;
    WHEN 'task_assignees' THEN
      project_id := coalesce(NEW.project_id, OLD.project_id);
      task_id := coalesce(NEW.task_id, OLD.task_id);
      change_kind := 'task.assignments';
    WHEN 'comments' THEN
      project_id := coalesce(NEW.project_id, OLD.project_id);
      task_id := coalesce(NEW.task_id, OLD.task_id);
      change_kind := 'comment.changed';
    WHEN 'task_labels' THEN
      project_id := coalesce(NEW.project_id, OLD.project_id);
      task_id := coalesce(NEW.task_id, OLD.task_id);
      change_kind := 'task.updated';
    WHEN 'task_checklists', 'task_attachments' THEN
      task_id := coalesce(NEW.task_id, OLD.task_id);
      SELECT task.project_id INTO project_id FROM public.tasks AS task WHERE task.id = task_id;
      change_kind := 'task.updated';
    WHEN 'task_checklist_items' THEN
      SELECT task.project_id, task.id INTO project_id, task_id
      FROM public.task_checklists AS checklist JOIN public.tasks AS task ON task.id = checklist.task_id
      WHERE checklist.id = coalesce(NEW.checklist_id, OLD.checklist_id);
      change_kind := 'task.updated';
    WHEN 'board_columns' THEN
      SELECT board.project_id INTO project_id
      FROM public.boards AS board WHERE board.id = coalesce(NEW.board_id, OLD.board_id);
      change_kind := 'board.changed';
    WHEN 'projects' THEN
      project_id := coalesce(NEW.id, OLD.id);
      IF TG_OP = 'DELETE' OR NEW.created_by_id IS DISTINCT FROM OLD.created_by_id THEN
        PERFORM pg_notify('teamflow_realtime', jsonb_build_object(
          'scope', 'project-access', 'projectId', project_id
        )::text);
      ELSE
        change_kind := 'project.changed';
      END IF;
    WHEN 'project_members' THEN
      PERFORM pg_notify('teamflow_realtime', jsonb_build_object(
        'scope', 'project-access', 'projectId', coalesce(NEW.project_id, OLD.project_id)
      )::text);
    WHEN 'team_members' THEN
      PERFORM pg_notify('teamflow_realtime', jsonb_build_object(
        'scope', 'team-access', 'teamId', coalesce(NEW.team_id, OLD.team_id)
      )::text);
    WHEN 'notifications' THEN
      IF TG_OP <> 'UPDATE' OR NEW.read_at IS DISTINCT FROM OLD.read_at THEN
        PERFORM pg_notify('teamflow_realtime', jsonb_build_object(
          'scope', 'notification', 'userId', coalesce(NEW.recipient_id, OLD.recipient_id)
        )::text);
      END IF;
    WHEN 'refresh_sessions' THEN
      IF (TG_OP = 'UPDATE' AND OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL)
        OR (TG_OP = 'DELETE' AND OLD.revoked_at IS NULL AND OLD.rotated_at IS NULL) THEN
        PERFORM pg_notify('teamflow_realtime', jsonb_build_object(
          'scope', 'session', 'userId', OLD.user_id, 'familyId', OLD.family_id
        )::text);
      END IF;
    ELSE
      RAISE EXCEPTION 'Unsupported real-time trigger table';
  END CASE;

  IF project_id IS NOT NULL AND change_kind IS NOT NULL THEN
    PERFORM pg_notify('teamflow_realtime', jsonb_strip_nulls(jsonb_build_object(
      'scope', 'project', 'projectId', project_id, 'kind', change_kind, 'taskId', task_id
    ))::text);
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "tasks_realtime" AFTER INSERT OR UPDATE OR DELETE ON "tasks"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "task_assignees_realtime" AFTER INSERT OR DELETE ON "task_assignees"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "task_labels_realtime" AFTER INSERT OR DELETE ON "task_labels"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "task_checklists_realtime" AFTER INSERT OR UPDATE OR DELETE ON "task_checklists"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "task_checklist_items_realtime" AFTER INSERT OR UPDATE OR DELETE ON "task_checklist_items"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "task_attachments_realtime" AFTER INSERT OR DELETE ON "task_attachments"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "comments_realtime" AFTER INSERT OR UPDATE OR DELETE ON "comments"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "board_columns_realtime" AFTER INSERT OR UPDATE OR DELETE ON "board_columns"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "projects_realtime" AFTER UPDATE OR DELETE ON "projects"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "project_members_realtime" AFTER INSERT OR DELETE ON "project_members"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "team_members_realtime" AFTER UPDATE OF "role" OR DELETE ON "team_members"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "notifications_realtime" AFTER INSERT OR UPDATE OF "read_at" OR DELETE ON "notifications"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
--> statement-breakpoint
CREATE TRIGGER "refresh_sessions_realtime" AFTER UPDATE OF "revoked_at" OR DELETE ON "refresh_sessions"
FOR EACH ROW EXECUTE FUNCTION "teamflow_emit_realtime"();
