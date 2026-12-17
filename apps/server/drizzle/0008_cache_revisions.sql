CREATE TABLE "cache_revisions" (
	"scope" text PRIMARY KEY NOT NULL,
	"revision" uuid DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" text
);
--> statement-breakpoint
INSERT INTO "cache_revisions" ("scope")
SELECT 'team:' || "id"::text FROM "teams"
UNION ALL SELECT 'profile-names';
--> statement-breakpoint
CREATE FUNCTION "teamflow_bump_cache_revision"(cache_scope text) RETURNS void
LANGUAGE sql
SET search_path = pg_catalog, public
AS $$
  UPDATE public.cache_revisions
  SET revision = gen_random_uuid(), transaction_id = pg_current_xact_id()::text
  WHERE scope = cache_scope AND transaction_id IS DISTINCT FROM pg_current_xact_id()::text;
$$;
--> statement-breakpoint
CREATE FUNCTION "teamflow_team_cache_lifecycle"() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.cache_revisions (scope) VALUES ('team:' || NEW.id::text);
  ELSIF TG_OP = 'DELETE' THEN
    DELETE FROM public.cache_revisions WHERE scope = 'team:' || OLD.id::text;
  ELSIF NEW.name IS DISTINCT FROM OLD.name THEN
    PERFORM public.teamflow_bump_cache_revision('team:' || NEW.id::text);
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE FUNCTION "teamflow_invalidate_workspace_cache"() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  old_team uuid;
  new_team uuid;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'users' THEN
      PERFORM public.teamflow_bump_cache_revision('profile-names');
      RETURN NULL;
    WHEN 'tasks', 'task_assignees' THEN
      IF TG_OP <> 'INSERT' THEN
        SELECT team_id INTO old_team FROM public.projects WHERE id = OLD.project_id;
      END IF;
      IF TG_OP <> 'DELETE' THEN
        IF TG_OP = 'UPDATE' AND OLD.project_id = NEW.project_id THEN
          new_team := old_team;
        ELSE
          SELECT team_id INTO new_team FROM public.projects WHERE id = NEW.project_id;
        END IF;
      END IF;
    ELSE
      IF TG_OP <> 'INSERT' THEN old_team := OLD.team_id; END IF;
      IF TG_OP <> 'DELETE' THEN new_team := NEW.team_id; END IF;
      IF TG_TABLE_NAME = 'activities' THEN
        IF TG_OP <> 'INSERT' AND OLD.project_id IS NULL THEN old_team := NULL; END IF;
        IF TG_OP <> 'DELETE' AND NEW.project_id IS NULL THEN new_team := NULL; END IF;
      END IF;
  END CASE;

  IF old_team IS NOT NULL THEN
    PERFORM public.teamflow_bump_cache_revision('team:' || old_team::text);
  END IF;
  IF new_team IS NOT NULL AND new_team IS DISTINCT FROM old_team THEN
    PERFORM public.teamflow_bump_cache_revision('team:' || new_team::text);
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "teams_cache_revision"
AFTER INSERT OR UPDATE OF "name" OR DELETE ON "teams"
FOR EACH ROW EXECUTE FUNCTION "teamflow_team_cache_lifecycle"();
--> statement-breakpoint
CREATE TRIGGER "team_members_cache_revision" AFTER INSERT OR UPDATE OR DELETE ON "team_members"
FOR EACH ROW EXECUTE FUNCTION "teamflow_invalidate_workspace_cache"();
--> statement-breakpoint
CREATE TRIGGER "projects_cache_revision" AFTER INSERT OR UPDATE OR DELETE ON "projects"
FOR EACH ROW EXECUTE FUNCTION "teamflow_invalidate_workspace_cache"();
--> statement-breakpoint
CREATE TRIGGER "project_members_cache_revision" AFTER INSERT OR UPDATE OR DELETE ON "project_members"
FOR EACH ROW EXECUTE FUNCTION "teamflow_invalidate_workspace_cache"();
--> statement-breakpoint
CREATE TRIGGER "tasks_cache_revision" AFTER INSERT OR DELETE ON "tasks"
FOR EACH ROW EXECUTE FUNCTION "teamflow_invalidate_workspace_cache"();
--> statement-breakpoint
CREATE TRIGGER "tasks_update_cache_revision" AFTER UPDATE ON "tasks"
FOR EACH ROW
WHEN (ROW(OLD.project_id, OLD.status, OLD.title, OLD.priority, OLD.due_at)
      IS DISTINCT FROM ROW(NEW.project_id, NEW.status, NEW.title, NEW.priority, NEW.due_at))
EXECUTE FUNCTION "teamflow_invalidate_workspace_cache"();
--> statement-breakpoint
CREATE TRIGGER "task_assignees_cache_revision" AFTER INSERT OR UPDATE OR DELETE ON "task_assignees"
FOR EACH ROW EXECUTE FUNCTION "teamflow_invalidate_workspace_cache"();
--> statement-breakpoint
CREATE TRIGGER "activities_cache_revision" AFTER INSERT OR UPDATE OR DELETE ON "activities"
FOR EACH ROW EXECUTE FUNCTION "teamflow_invalidate_workspace_cache"();
--> statement-breakpoint
CREATE TRIGGER "users_name_cache_revision" AFTER UPDATE OF "name" ON "users"
FOR EACH ROW WHEN (OLD.name IS DISTINCT FROM NEW.name)
EXECUTE FUNCTION "teamflow_invalidate_workspace_cache"();
