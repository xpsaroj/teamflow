# Dashboard and calendar

Sign in to open the dashboard. The header and summary cards show total projects, active projects, your assigned, completed, pending and overdue work, and task deadlines coming up in the next seven days. When a project has tasks, select Status or Priority to change the Recharts donut chart. The adjacent list gives exact counts across accessible projects. A new workspace shows team setup guidance. Project progress includes subtasks, alongside recent project activity and a 30-day contribution table with task creation, completions and comments.

Total projects includes archived projects. Operational task statistics, deadline lists, and progress use projects that are currently available for work. A task becomes overdue the day after its due date in UTC. The recent activity and contribution sections describe recorded events, including visible archived projects. [Recharts accessibility and chart configuration](https://recharts.github.io/en-US/api/PieChart/)

The calendar starts the week on Monday. Use **Month**, **Week**, or **Today** to navigate, and choose a project to narrow the view. Tap any date to see its paginated agenda. The calendar includes completed tasks on their due dates, and the 14-day upcoming list shows open tasks. Each calendar item opens its task detail page.

The APIs apply current team and project membership before aggregating or loading task data. PostgreSQL computes the counts in a read-only snapshot. Calendar previews contain up to three tasks per day, with the full count and a separate paginated agenda. The dashboard limits its lists and shows the top 12 team/member pairs by recorded contribution.
