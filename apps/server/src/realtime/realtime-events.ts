import { isUUID } from 'class-validator';

const projectChanges = [
  'task.created',
  'task.updated',
  'task.status',
  'task.deleted',
  'task.assignments',
  'comment.changed',
  'board.changed',
  'project.changed',
] as const;
type ProjectKind = (typeof projectChanges)[number];

export type Subscription = { teamId: string; projectId: string };
export type ProjectChange = {
  kind: ProjectKind;
  projectId: string;
  taskId?: string;
};

export type DatabaseSignal =
  | { scope: 'project'; change: ProjectChange }
  | { scope: 'project-access'; projectId: string }
  | { scope: 'team-access'; teamId: string }
  | { scope: 'notification'; userId: string }
  | { scope: 'session'; userId: string; familyId: string };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function uuid(value: unknown): string | undefined {
  return typeof value === 'string' && isUUID(value)
    ? value.toLowerCase()
    : undefined;
}

export function parseSubscription(value: unknown): Subscription | undefined {
  if (!record(value) || Object.keys(value).length !== 2) return undefined;
  const teamId = uuid(value.teamId);
  const projectId = uuid(value.projectId);
  return teamId && projectId ? { teamId, projectId } : undefined;
}

export function parseSignal(
  payload: string | undefined,
): DatabaseSignal | undefined {
  if (!payload || payload.length > 1024) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(payload);
  } catch {
    return undefined;
  }
  if (!record(value)) return undefined;
  const projectId = uuid(value.projectId);
  const taskId = uuid(value.taskId);
  const teamId = uuid(value.teamId);
  const userId = uuid(value.userId);
  const familyId = uuid(value.familyId);
  switch (value.scope) {
    case 'project': {
      const kind = projectChanges.find((option) => option === value.kind);
      return projectId && kind
        ? { scope: 'project', change: { kind, projectId, taskId } }
        : undefined;
    }
    case 'project-access':
      return projectId ? { scope: 'project-access', projectId } : undefined;
    case 'team-access':
      return teamId ? { scope: 'team-access', teamId } : undefined;
    case 'notification':
      return userId ? { scope: 'notification', userId } : undefined;
    case 'session':
      return userId && familyId
        ? { scope: 'session', userId, familyId }
        : undefined;
    default:
      return undefined;
  }
}
