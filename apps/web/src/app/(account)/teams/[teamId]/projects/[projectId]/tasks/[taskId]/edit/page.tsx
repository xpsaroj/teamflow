import { notFound } from 'next/navigation';
import { projectPath } from '../../../../../../../../../features/projects/contracts';
import {
  projectDetail,
  projectPeople,
} from '../../../../../../../../../features/projects/queries';
import { taskPath } from '../../../../../../../../../features/tasks/contracts';
import {
  taskDetail,
  taskLabels,
} from '../../../../../../../../../features/tasks/queries';
import { TaskEditorPage } from '../../../../../../../../../features/tasks/task-editor-page';
import { TaskEditor } from '../../../../../../../../../features/tasks/task-form';

export default async function EditTask({
  params,
}: {
  params: Promise<{ teamId: string; projectId: string; taskId: string }>;
}) {
  const { teamId, projectId, taskId } = await params;
  const path = taskPath(teamId, projectId);
  const detail = path + '/' + taskId;
  const [project, task, labels, people] = await Promise.all([
    projectDetail(teamId, projectId, '/tasks/' + taskId + '/edit'),
    taskDetail(teamId, projectId, taskId, '/edit'),
    taskLabels(path, detail + '/edit'),
    projectPeople(teamId, projectId, { page: 1, limit: 20 }),
  ]);
  if (!task.canEdit) notFound();
  return (
    <TaskEditorPage
      project={project}
      heading="Edit task"
      back={detail}
      detailBack
    >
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
