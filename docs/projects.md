# Projects

Open a team and select **Projects** to see current and archived work. Project cards show status, the deadline, and task completion. Open a project to see the task breakdown, dates, and member roster.

| Team role       | Project access                                                                        |
| --------------- | ------------------------------------------------------------------------------------- |
| Admin           | View and manage all projects on the team.                                             |
| Project manager | Create projects and manage the projects they own. View other projects they belong to. |
| Team member     | View projects they belong to.                                                         |

Project management includes editing, archiving, restoring, deleting, and assigning team members. Removing a project member also removes their task assignments. The owner remains a project member while on the team. The API checks both team membership and the persisted project relationship on each request. See [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

Creating a project writes its owner membership, default board columns, and creation activity in the same transaction. Project dates are calendar dates stored in UTC. Progress counts each persisted task or subtask once. The completion percentage is the number in Done divided by the total, with 0% for an empty project.

Archived projects remain visible in the Archived tab. Restore a project to enable edits and member changes. Restoration uses the status saved during archival, with Planning for older archived records. Deleting a project removes its dependent data.
