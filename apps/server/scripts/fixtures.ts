import { hash } from 'bcrypt';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '../src/database/schema';

export const developmentPassword = 'Teamflow-Demo-2026!';

const fixtureId = (sequence: number) =>
  `7bdfa7b6-ef52-4d92-b795-${sequence.toString().padStart(12, '0')}`;

export const demo = {
  sahana: fixtureId(1),
  aarav: fixtureId(2),
  tashi: fixtureId(3),
  nima: fixtureId(4),
  designTeam: fixtureId(11),
  fieldTeam: fixtureId(12),
  library: fixtureId(21),
  exhibition: fixtureId(22),
  fieldNotes: fixtureId(23),
  libraryBoard: fixtureId(31),
  exhibitionBoard: fixtureId(32),
  fieldBoard: fixtureId(33),
  brief: fixtureId(41),
  interviews: fixtureId(42),
  findings: fixtureId(43),
  prototype: fixtureId(44),
  accessibility: fixtureId(45),
  walkthrough: fixtureId(46),
  equipment: fixtureId(47),
  researchLabel: fixtureId(51),
  outreachLabel: fixtureId(52),
  interviewChecklist: fixtureId(61),
  interviewComment: fixtureId(71),
} as const;

export async function seedDevelopment(db: NodePgDatabase<typeof schema>) {
  const { sahana, aarav, tashi, nima, designTeam, fieldTeam } = demo;
  const now = Date.now();
  const day = (offset: number) => new Date(now + offset * 86_400_000);
  const accounts = [
    { id: sahana, name: 'Sahana Rai', email: 'sahana@example.test' },
    { id: aarav, name: 'Aarav Shah', email: 'aarav@example.test' },
    { id: tashi, name: 'Tashi Lama', email: 'tashi@example.test' },
    { id: nima, name: 'Nima Gurung', email: 'nima@example.test' },
  ];
  const userValues = await Promise.all(
    accounts.map(async (account) => ({
      ...account,
      passwordHash: await hash(developmentPassword, 12),
    })),
  );

  await db.transaction(async (tx) => {
    await tx
      .insert(schema.users)
      .values(userValues)
      .onConflictDoNothing({ target: schema.users.id });

    await tx
      .insert(schema.teams)
      .values([
        {
          id: designTeam,
          name: 'Campus Design Lab',
          description: 'A student team improving shared spaces on campus.',
          createdById: sahana,
        },
        {
          id: fieldTeam,
          name: 'Field Research Club',
          description: 'A student group documenting local biodiversity.',
          createdById: nima,
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.teamMembers)
      .values([
        { teamId: designTeam, userId: sahana, role: 'ADMIN' },
        { teamId: designTeam, userId: aarav, role: 'PROJECT_MANAGER' },
        { teamId: designTeam, userId: tashi, role: 'TEAM_MEMBER' },
        { teamId: fieldTeam, userId: nima, role: 'ADMIN' },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.projects)
      .values([
        {
          id: demo.library,
          teamId: designTeam,
          createdById: sahana,
          name: 'Library Wayfinding',
          description:
            'Prototype clear signs and accessible routes through the library.',
          status: 'ACTIVE',
          startAt: day(-14),
          dueAt: day(21),
        },
        {
          id: demo.exhibition,
          teamId: designTeam,
          createdById: aarav,
          name: 'Student Work Exhibition',
          description: 'Coordinate submissions and prepare a campus showcase.',
          status: 'PLANNING',
          startAt: day(7),
          dueAt: day(35),
        },
        {
          id: demo.fieldNotes,
          teamId: fieldTeam,
          createdById: nima,
          name: 'Wetland Field Notes',
          description: 'Plan field visits and compile observations.',
          status: 'ACTIVE',
          startAt: day(-4),
          dueAt: day(18),
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.projectMembers)
      .values([
        { projectId: demo.library, teamId: designTeam, userId: sahana },
        { projectId: demo.library, teamId: designTeam, userId: aarav },
        { projectId: demo.library, teamId: designTeam, userId: tashi },
        { projectId: demo.exhibition, teamId: designTeam, userId: aarav },
        { projectId: demo.exhibition, teamId: designTeam, userId: sahana },
        { projectId: demo.fieldNotes, teamId: fieldTeam, userId: nima },
      ])
      .onConflictDoNothing();

    const boards = [
      { id: demo.libraryBoard, projectId: demo.library },
      { id: demo.exhibitionBoard, projectId: demo.exhibition },
      { id: demo.fieldBoard, projectId: demo.fieldNotes },
    ];
    await tx.insert(schema.boards).values(boards).onConflictDoNothing();

    const columnNames = {
      BACKLOG: 'Backlog',
      TODO: 'To do',
      IN_PROGRESS: 'In progress',
      IN_REVIEW: 'In review',
      DONE: 'Done',
    };
    await tx
      .insert(schema.boardColumns)
      .values(
        boards.flatMap(({ id: boardId }) =>
          schema.taskStatus.enumValues.map((status, position) => ({
            boardId,
            status,
            position,
            name: columnNames[status],
          })),
        ),
      )
      .onConflictDoNothing();

    await tx
      .insert(schema.tasks)
      .values([
        {
          id: demo.brief,
          projectId: demo.library,
          createdById: sahana,
          title: 'Agree on the research brief',
          status: 'DONE',
          dueAt: day(-8),
        },
        {
          id: demo.interviews,
          projectId: demo.library,
          createdById: aarav,
          title: 'Interview students using the library',
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          startAt: day(-4),
          dueAt: day(2),
        },
        {
          id: demo.findings,
          projectId: demo.library,
          createdById: tashi,
          title: 'Summarize the observation notes',
          status: 'IN_REVIEW',
          priority: 'URGENT',
          dueAt: day(-1),
        },
        {
          id: demo.prototype,
          projectId: demo.library,
          createdById: sahana,
          title: 'Sketch a first set of signs',
          status: 'TODO',
          dueAt: day(6),
        },
        {
          id: demo.walkthrough,
          projectId: demo.exhibition,
          createdById: aarav,
          title: 'Book an exhibition space walkthrough',
          status: 'BACKLOG',
          priority: 'LOW',
          dueAt: day(14),
        },
        {
          id: demo.equipment,
          projectId: demo.fieldNotes,
          createdById: nima,
          title: 'Check out field equipment',
          status: 'TODO',
          dueAt: day(3),
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.tasks)
      .values({
        id: demo.accessibility,
        projectId: demo.library,
        parentTaskId: demo.prototype,
        createdById: sahana,
        title: 'Check sign contrast and type size',
        status: 'TODO',
        position: 1,
        dueAt: day(6),
      })
      .onConflictDoNothing();

    await tx
      .insert(schema.taskAssignees)
      .values([
        { taskId: demo.interviews, projectId: demo.library, userId: aarav },
        { taskId: demo.interviews, projectId: demo.library, userId: tashi },
        { taskId: demo.findings, projectId: demo.library, userId: tashi },
        { taskId: demo.prototype, projectId: demo.library, userId: sahana },
        { taskId: demo.equipment, projectId: demo.fieldNotes, userId: nima },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.labels)
      .values([
        {
          id: demo.researchLabel,
          projectId: demo.library,
          name: 'Research',
          color: '#0F766E',
        },
        {
          id: demo.outreachLabel,
          projectId: demo.exhibition,
          name: 'Outreach',
          color: '#7C3AED',
        },
      ])
      .onConflictDoNothing();
    await tx
      .insert(schema.taskLabels)
      .values([
        {
          taskId: demo.interviews,
          projectId: demo.library,
          labelId: demo.researchLabel,
        },
        {
          taskId: demo.walkthrough,
          projectId: demo.exhibition,
          labelId: demo.outreachLabel,
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.taskChecklists)
      .values({
        id: demo.interviewChecklist,
        taskId: demo.interviews,
        title: 'Interview preparation',
      })
      .onConflictDoNothing();
    await tx
      .insert(schema.taskChecklistItems)
      .values([
        {
          id: fixtureId(62),
          checklistId: demo.interviewChecklist,
          text: 'Review the questions with the team',
          completed: true,
        },
        {
          id: fixtureId(63),
          checklistId: demo.interviewChecklist,
          text: 'Confirm the meeting times',
          position: 1,
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.comments)
      .values({
        id: demo.interviewComment,
        taskId: demo.interviews,
        projectId: demo.library,
        authorId: aarav,
        body: '@Tashi Please add the elevator route to the interview guide.',
      })
      .onConflictDoNothing();
    await tx
      .insert(schema.commentMentions)
      .values({
        commentId: demo.interviewComment,
        projectId: demo.library,
        userId: tashi,
      })
      .onConflictDoNothing();
    await tx
      .insert(schema.notifications)
      .values({
        recipientId: tashi,
        type: 'COMMENT_MENTION',
        title: 'Aarav mentioned you in a comment',
        resourceType: 'task',
        resourceId: demo.interviews,
        dedupeKey: `comment-mention:${demo.interviewComment}`,
      })
      .onConflictDoNothing();
    await tx
      .insert(schema.activities)
      .values([
        {
          id: fixtureId(81),
          teamId: designTeam,
          projectId: demo.library,
          actorId: sahana,
          action: 'PROJECT_CREATED',
          resourceType: 'project',
          resourceId: demo.library,
          createdAt: day(-14),
        },
        {
          id: fixtureId(82),
          teamId: designTeam,
          projectId: demo.library,
          actorId: aarav,
          action: 'COMMENT_CREATED',
          resourceType: 'comment',
          resourceId: demo.interviewComment,
        },
      ])
      .onConflictDoNothing();
  });
}
