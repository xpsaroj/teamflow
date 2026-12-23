'use client';

import { use } from 'react';
import { useResources } from '../../../../../../../../../features/auth/queries';
import { notFound } from 'next/navigation';
import { projectPath } from '../../../../../../../../../features/projects/contracts';
import { projectPeople } from '../../../../../../../../../features/projects/queries';
import { taskPath } from '../../../../../../../../../features/tasks/contracts';
import {
  taskDetail,
  taskLabels,
} from '../../../../../../../../../features/tasks/queries';
import { TaskEditorPage } from '../../../../../../../../../features/tasks/task-editor-page';
import { TaskEditor } from '../../../../../../../../../features/tasks/task-form';

export default function EditTask({
  params,
}: {
  params: Promise<{ teamId: string; projectId: string; taskId: string }>;
}) {
  const { teamId, projectId, taskId } = use(params);
  const path = taskPath(teamId, projectId);
  const detail = path + '/' + taskId;
  const [task, labels, people] = useResources(
    taskDetail(teamId, projectId, taskId),
    taskLabels(path),
    projectPeople(teamId, projectId, { page: 1, limit: 20 }),
  );
  if (!task.canEdit) notFound();
  return (
    <TaskEditorPage heading="Edit task" back={detail} detailBack>
      <TaskEditor
        path={path}
        projectPath={projectPath(teamId, projectId)}
        task={task}
        labels={labels}
        members={people.data}
        hasMore={people.meta.hasNextPage}
      />
    </TaskEditorPage>
  );
}
