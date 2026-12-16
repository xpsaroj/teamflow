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

export default async function NewTask({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
  searchParams: Promise<{ parent?: string | string[] }>;
}) {
  const { teamId, projectId } = await params;
  const { parent: parentId } = await searchParams;
  const path = taskPath(teamId, projectId);
  const project = await projectDetail(teamId, projectId, '/tasks/new');
  if (project.status === 'ARCHIVED' || Array.isArray(parentId)) notFound();
  const [labels, people, parent] = await Promise.all([
    taskLabels(path, path + '/new'),
    projectPeople(teamId, projectId, { page: 1, limit: 20 }),
    parentId ? taskDetail(teamId, projectId, parentId) : null,
  ]);
  if (parent?.parentTaskId) notFound();
  return (
    <TaskEditorPage
      project={project}
      heading={parent ? 'New subtask' : 'New task'}
      back={parent ? path + '/' + parent.id : path}
      detailBack={Boolean(parent)}
    >
      {parent && (
        <p className="text-sm text-slate-600">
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
