function integer(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(
      `${name} must be an integer between ${String(min)} and ${String(max)}`,
    );
  }
  return value;
}

export function reminderConfiguration() {
  return {
    intervalMs:
      integer('TASK_REMINDER_INTERVAL_SECONDS', 300, 1, 3_600) * 1_000,
    leadDays: integer('TASK_REMINDER_LEAD_DAYS', 2, 0, 30),
  };
}
