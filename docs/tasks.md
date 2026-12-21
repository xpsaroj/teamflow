# Project tasks

Open a project and select **Tasks**. The list supports keyword search, status, priority, assignee, label and overdue filters. Results are paginated and ordered by their last update, due date, priority or title. Due dates are calendar dates in UTC. A task becomes overdue the following day and leaves the overdue list once marked Done.

Choose **New task** to set dates, priority, assignees and project labels. Open the task to manage its checklists, files and subtasks, or inspect its activity. Subtasks have their own status and assignees. Tasks and their subtasks both contribute to project progress.

Active project participants can create tasks and edit shared task data. The task creator, project owner and team admins can delete tasks. Removing a task also removes its subtasks, checklist data and files. Archiving a project leaves existing tasks and downloads readable to authorized project participants. It also locks task changes until the project is restored.

Assignments and labels use project-scoped relationships. Task creation, status and priority changes, assignments and deletions write activity within the same database transaction as the task change. Assignment and status changes also persist notifications for other affected users. A project's members can only be assigned while they belong to the project.

Attachments accept PDF, PNG, JPEG, UTF-8 TXT and CSV, up to 5 MiB per file, 10 files per task and 100 MiB per uploader. The API checks extensions and content, and stores file bytes in the private SeaweedFS bucket, with file metadata in PostgreSQL. Downloads require project access and use an attachment disposition and generic content type. The uploader, project owner and team admins can remove files. [OWASP file upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
