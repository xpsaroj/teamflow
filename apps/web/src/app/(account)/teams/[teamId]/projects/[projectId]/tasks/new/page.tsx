'use client';

import { use } from 'react';
import { useResources } from '../../../../../../../../features/auth/queries';
import { notFound } from 'next/navigation';
import { projectPath } from '../../../../../../../../features/projects/contracts';
import {
  projectDetail,
  projectPeople,
} from '../../../../../../../../features/projects/queries';
import { taskPath } from '../../../../../../../../features/tasks/contracts';
import {
  taskDetail,
  taskLabels,
} from '../../../../../../../../features/tasks/queries';
import { TaskEditorPage } from '../../../../../../../../features/tasks/task-editor-page';
import { TaskEditor } from '../../../../../../../../features/tasks/task-form';

export default function NewTask({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
  searchParams: Promise<{ parent?: string | string[] }>;
}) {
  const { teamId, projectId } = use(params);
  const { parent: parentId } = use(searchParams);
  const path = taskPath(teamId, projectId);
  const [project] = useResources(projectDetail(teamId, projectId));
  if (project.status === 'ARCHIVED' || Array.isArray(parentId)) notFound();
  const [labels, people, parent] = useResources(
    taskLabels(path),
    projectPeople(teamId, projectId, { page: 1, limit: 20 }),
    parentId ? taskDetail(teamId, projectId, parentId) : null,
  );
  if (parent?.parentTaskId) notFound();
  return (
    <TaskEditorPage
      heading={parent ? 'New subtask' : 'New task'}
      back={parent ? path + '/' + parent.id : path}
      detailBack={Boolean(parent)}
    >
      {parent && (
        <p className="text-sm text-quiet">
          Parent task <strong className="break-words">{parent.title}</strong>
        </p>
      )}
      <TaskEditor
        path={path}
        projectPath={projectPath(teamId, projectId)}
        parentId={parent?.id}
        labels={labels}
        members={people.data}
        hasMore={people.meta.hasNextPage}
      />
    </TaskEditorPage>
  );
}
