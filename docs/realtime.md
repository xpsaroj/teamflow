# Real-time collaboration

On a project page, TeamFlow subscribes to the project and refreshes the current view when a teammate changes a task, board, assignment, or discussion. The notification bell and inbox refresh when the current account receives or reads a notification. Board refreshes wait for the current drag or save to finish.

In production, Socket.IO connects directly to `wss://api.<APP_DOMAIN>/realtime/socket` through Cloudflare Tunnel and Traefik. Local Docker uses the web origin and a Next.js WebSocket rewrite to NestJS. An external TLS reverse proxy must forward WebSocket upgrades on this path and allow idle connections for longer than the heartbeat interval. [Socket.IO reverse proxy configuration](https://socket.io/docs/v4/reverse-proxy/)

The gateway validates the exact browser origin and the existing HttpOnly access cookie. It checks the session and project membership before subscribing or broadcasting a project event. A connection can join one project room at a time and receives notifications only for its authenticated account. Revoking project access removes the subscription. Revoking a session closes its connections. [OWASP WebSocket security guidance](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html)

PostgreSQL publishes small change signals after the transaction commits. Sockets carry invalidations with resource identifiers. The browser loads current data through the existing authorized HTTP endpoints. The API uses one dedicated listening connection. When the listener or browser reconnects, clients revalidate their current views to pick up missed changes. PostgreSQL and the HTTP API remain the source of truth. [PostgreSQL notification semantics](https://www.postgresql.org/docs/current/sql-notify.html)
