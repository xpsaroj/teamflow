import { taskStatus } from '../../database/schema';

const columnNames = {
  BACKLOG: 'Backlog',
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  IN_REVIEW: 'In review',
  DONE: 'Done',
};

export function defaultBoardColumns(boardId: string) {
  return taskStatus.enumValues.map((status, position) => ({
    boardId,
    status,
    position,
    name: columnNames[status],
  }));
}
