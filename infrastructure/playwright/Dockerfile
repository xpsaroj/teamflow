FROM mcr.microsoft.com/playwright:v1.66.0-noble
WORKDIR /home/pwuser
USER pwuser
RUN npm install --no-save --no-package-lock --no-audit --no-fund playwright@1.66.0
COPY --chown=pwuser:pwuser scripts/test-client.mjs scripts/teams.e2e.mjs scripts/projects.e2e.mjs scripts/tasks.e2e.mjs scripts/boards.e2e.mjs scripts/collaboration.e2e.mjs scripts/realtime.e2e.mjs scripts/planning.e2e.mjs scripts/appearance.e2e.mjs ./
CMD ["node", "--test", "--test-timeout=120000", "--test-concurrency=3", "teams.e2e.mjs", "projects.e2e.mjs", "tasks.e2e.mjs", "boards.e2e.mjs", "collaboration.e2e.mjs", "realtime.e2e.mjs", "planning.e2e.mjs", "appearance.e2e.mjs"]
