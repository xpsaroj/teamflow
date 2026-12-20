'use client';

import { MessageSquare } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { AuthButton } from '../../components/ui/auth-button';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { apiRequest } from '../auth/auth-api';
import { TaskAvatar } from '../tasks/task-visuals';
import { Pager } from '../teams/team-layout';
import { CommentComposer } from './comment-composer';
import { mentionTokens, type Comment, type CommentPage } from './contracts';

const when = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

function CommentBody({ comment }: { comment: Comment }) {
  const names = new Map(comment.mentions.map(({ id, name }) => [id, name]));
  return (
    <p className="min-w-0 whitespace-pre-wrap text-sm leading-6 break-words text-secondary">
      {comment.body.split(mentionTokens()).map((piece, index) =>
        index % 2 === 0 ? (
          piece
        ) : (
          <span
            key={index}
            className="rounded bg-accent-faint px-1 font-medium text-accent"
          >
            @{names.get(piece.toLowerCase()) ?? 'Former member'}
          </span>
        ),
      )}
    </p>
  );
}

function CommentCard({
  comment,
  path,
  editable,
}: {
  comment: Comment;
  path: string;
  editable: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  const author = comment.author ?? 'Former member';
  return (
    <li
      id={'comment-' + comment.id}
      className="grid min-w-0 scroll-mt-4 gap-2 rounded-lg border border-line px-3 py-3 target:border-focus target:bg-accent-faint/40"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <TaskAvatar person={{ id: comment.id, name: author }} />
        <span className="min-w-0 text-sm font-semibold break-words">
          {author}
        </span>
        <time dateTime={comment.createdAt} className="text-xs text-quiet">
          {when.format(new Date(comment.createdAt))} UTC
        </time>
        {comment.editedAt && <span className="text-xs text-quiet">Edited</span>}
      </div>
      {editing && editable ? (
        <CommentComposer
          path={path}
          comment={comment}
          onCancel={() => {
            setEditing(false);
          }}
        />
      ) : (
        <>
          <CommentBody comment={comment} />
          {editable && (
            <div className="flex flex-wrap gap-4">
              <AuthButton
                type="button"
                variant="quiet"
                onClick={() => {
                  setEditing(true);
                }}
              >
                Edit comment
              </AuthButton>
              <ConfirmAction
                intent="delete"
                compact
                label="Delete comment"
                details="Permanently delete this comment?"
                action={async () => {
                  await apiRequest(
                    '/api' + path + '/comments/' + comment.id,
                    'DELETE',
                    z.null(),
                  );
                  router.refresh();
                }}
              />
            </div>
          )}
        </>
      )}
    </li>
  );
}

export function TaskDiscussion({
  path,
  page,
  editable,
  query = {},
}: {
  path: string;
  page: CommentPage;
  editable: boolean;
  query?: Record<string, string>;
}) {
  return (
    <section
      id="discussion"
      className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5"
    >
      <h3 className="flex items-center gap-2 font-semibold">
        <MessageSquare size={18} aria-hidden="true" className="text-accent" />{' '}
        Discussion
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-secondary tabular-nums">
          {page.meta.totalItems}
        </span>
      </h3>
      {page.data.length ? (
        <ol aria-label="Task comments" className="grid min-w-0 gap-2">
          {page.data.map((comment) => (
            <CommentCard
              key={comment.id}
              path={path}
              comment={comment}
              editable={editable && comment.canEdit}
            />
          ))}
        </ol>
      ) : (
        <p className="text-sm text-quiet">No comments yet.</p>
      )}
      <Pager
        path={path}
        page={page.meta}
        parameter="discussion"
        search={query}
      />
      {editable && <CommentComposer path={path} />}
    </section>
  );
}
