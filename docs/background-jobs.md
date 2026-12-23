# Background jobs

The Compose worker uses the backend image and processes four BullMQ queues. The default concurrency is two jobs per replica for each email queue and one for deadline notifications. The worker health check requires all four consumers to be running.

| Queue                         | Work                                                                                                                              |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `email-verification`          | Checks pending verification requests every three seconds, removes expired ones and sends the latest link or sign-in instructions. |
| `team-invitation-email`       | Polls the PostgreSQL invitation outbox every five seconds and sends eligible invitations over SMTP.                               |
| `password-reset-email`        | Creates a reset token and sends its link over SMTP. The recipient is encrypted in Redis.                                          |
| `task-deadline-notifications` | Runs separate recurring jobs for upcoming and overdue tasks and writes notifications to the inbox.                                |

`TASK_REMINDER_INTERVAL_SECONDS` defaults to 300 and accepts 1–3600. `TASK_REMINDER_LEAD_DAYS` defaults to 2 and accepts 0–30. The upcoming window includes today and the configured number of following UTC calendar days. A task becomes overdue at the start of the UTC day after its due date. Only current assignees of unfinished tasks in projects that are not archived receive reminders. Each job writes up to 500 new notifications. The next scan can pick up the remaining work.

Each schedule uses a shared BullMQ scheduler ID across replicas. PostgreSQL prevents duplicate notifications for the same recipient, task, due date, and reminder type. Changing the date can generate fresh reminders. The inbox and its real-time updates use the existing database notification path. [BullMQ Job Schedulers](https://docs.bullmq.io/guide/job-schedulers/)

Jobs have up to four attempts with exponential backoff starting at two seconds. Successful jobs are removed. BullMQ applies the failure retention limits of one day and 200 jobs per queue when another job fails. Worker logs record the queue, job name, and attempt without including email addresses, tokens, or job payloads. The invitation and verification outboxes also record terminal delivery failures. [BullMQ retry policy](https://docs.bullmq.io/guide/retrying-failing-jobs)

Successful email deliveries are recorded in PostgreSQL. If the process stops after the SMTP server accepts an email and before PostgreSQL records delivery, a retry can send the same message again. Retries reuse its Message-ID and action token.

`make test` starts two worker replicas against isolated PostgreSQL, Redis, and Mailpit containers. The suite checks scheduled delivery, duplicate prevention, retries, and email replay.

## Upgrading the worker

This release upgrades BullMQ from 5.81.6 to 6.9.0 to pick up a [patched cron parser](https://github.com/advisories/GHSA-r9w7-75q6-r884). TeamFlow uses fixed intervals with Job Schedulers. The queue names, scheduler IDs and job payloads stay the same. Worker health reads the Redis connection using the [BullMQ 6 backend API](https://docs.bullmq.io/changelog).

Before upgrading, back up persistent Redis data and record pending and failed job counts. Deploy the API and all workers together using `make prod-up`. Stop any independently managed replicas on the old version before restarting them. Keep the existing Redis volume. Check worker health, verify delivery to an approved mailbox and confirm deadline processing in Grafana after the next scheduled interval. Avoid running a mix of worker versions during a rollback.
