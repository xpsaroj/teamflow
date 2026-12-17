'use client';

import { AtSign, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { z } from 'zod';
import {
  AuthButton,
  FormNotice,
  textLink,
} from '../../components/ui/auth-button';
import { apiRequest, errorMessage } from '../auth/auth-api';
import { controlStyle } from '../tasks/task-visuals';
import {
  mentionCandidateSchema,
  mentionTokens,
  type Comment,
  type MentionCandidate,
} from './contracts';

const created = z.object({ id: z.uuid() });
const candidateList = z.array(mentionCandidateSchema);
const activeMention = /(?:^|\s)@([^\n\r{}[\]@]{0,80})$/;

function marker(id: string, name: string, known: Record<string, string>) {
  const existing = Object.entries(known).find(([, value]) => value === id);
  if (existing) return existing[0];
  const label = name.replace(/[{}\r\n]/g, ' ').trim() || 'Project member';
  let key = label;
  for (let count = 2; known[key]; count++)
    key = label + ' (' + String(count) + ')';
  return key;
}

function draft(comment?: Comment) {
  const names: Record<string, string> = {};
  const labels = new Map(
    comment?.mentions.map((person) => [person.id, person.name]),
  );
  const body =
    comment?.body.replace(mentionTokens(), (_token, id: string) => {
      const key = marker(
        id.toLowerCase(),
        labels.get(id.toLowerCase()) ?? 'Former member',
        names,
      );
      names[key] = id.toLowerCase();
      return '@{' + key + '}';
    }) ?? '';
  return { body, names };
}

export function CommentComposer({
  path,
  comment,
  onCancel,
}: {
  path: string;
  comment?: Comment;
  onCancel?: () => void;
}) {
  const [initial] = useState(() => draft(comment));
  const [body, setBody] = useState(initial.body);
  const [names, setNames] = useState(initial.names);
  const [query, setQuery] = useState<string | null>(null);
  const [lookup, setLookup] = useState<{
    query: string;
    data: MentionCandidate[];
    error?: string;
  }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const field = useRef<HTMLTextAreaElement>(null);
  const inputId = useId();

  useEffect(() => {
    if (query === null) return;
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      async function find() {
        try {
          const data = await apiRequest(
            '/api' +
              path +
              '/comments/mentions?search=' +
              encodeURIComponent(query ?? ''),
            'GET',
            candidateList,
          );
          if (!cancelled && query !== null) setLookup({ query, data });
        } catch (failure) {
          if (!cancelled && query !== null)
            setLookup({ query, data: [], error: errorMessage(failure) });
        }
      }
      void find();
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [path, query]);

  function insert(person: MentionCandidate) {
    const end = field.current?.selectionStart ?? body.length;
    const selectionEnd = field.current?.selectionEnd ?? end;
    const head = body.slice(0, end);
    const phrase = activeMention.exec(head);
    const start = phrase ? head.lastIndexOf('@') : end;
    const label = marker(person.id, person.name, names);
    const space = start > 0 && !/\s/.test(head[start - 1] ?? '') ? ' ' : '';
    const inserted = space + '@{' + label + '} ';
    setNames({ ...names, [label]: person.id });
    setBody(body.slice(0, start) + inserted + body.slice(selectionEnd));
    setQuery(null);
    window.requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(
        start + inserted.length,
        start + inserted.length,
      );
    });
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = body
      .trim()
      .replace(/@\{([^{}]+)\}/g, (token: string, key: string) => {
        const id = Object.hasOwn(names, key) ? names[key] : undefined;
        return id ? '@[' + id + ']' : token;
      });
    if (!payload || payload.length > 4000) {
      setError(
        payload
          ? 'Keep the comment under 4,000 characters.'
          : 'Enter a comment.',
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (comment) {
        await apiRequest(
          '/api' + path + '/comments/' + comment.id,
          'PATCH',
          z.null(),
          { body: payload },
        );
        onCancel?.();
        router.refresh();
      } else {
        const result = await apiRequest(
          '/api' + path + '/comments',
          'POST',
          created,
          { body: payload },
        );
        setBody('');
        setNames({});
        setQuery(null);
        router.replace(
          path + '?comment=' + result.id + '#comment-' + result.id,
        );
        router.refresh();
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const suggestions = lookup?.query === query ? lookup : undefined;
  return (
    <form
      className="grid min-w-0 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3"
      onSubmit={(event) => void submit(event)}
    >
      <label htmlFor={inputId} className="text-sm font-medium">
        {comment ? 'Edit comment' : 'Write a comment'}
      </label>
      <textarea
        id={inputId}
        ref={field}
        value={body}
        maxLength={4000}
        rows={3}
        placeholder="Share an update or ask a question"
        className={controlStyle}
        onChange={(event) => {
          const text = event.target.value;
          setBody(text);
          setQuery(
            activeMention.exec(
              text.slice(0, event.target.selectionStart),
            )?.[1] ?? null,
          );
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setQuery(null);
        }}
      />
      {query !== null && (
        <div
          aria-label="Mention suggestions"
          className="grid gap-1.5 rounded-md border border-slate-200 bg-white p-2"
        >
          <label className="grid gap-1 text-xs font-medium">
            Find a teammate
            <input
              type="search"
              value={query}
              maxLength={100}
              className={controlStyle}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && suggestions?.data[0]) {
                  event.preventDefault();
                  insert(suggestions.data[0]);
                } else if (event.key === 'Enter' || event.key === 'Escape') {
                  event.preventDefault();
                  if (event.key === 'Escape') setQuery(null);
                }
              }}
            />
          </label>
          {suggestions?.error ? (
            <FormNotice error={suggestions.error} />
          ) : suggestions ? (
            suggestions.data.length ? (
              <ul className="grid max-h-48 gap-1 overflow-auto">
                {suggestions.data.map((person) => (
                  <li key={person.id} className="min-w-0">
                    <button
                      type="button"
                      className="grid w-full min-w-0 gap-0.5 rounded-md px-2 py-1.5 text-left hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-cyan-800"
                      onClick={() => {
                        insert(person);
                      }}
                    >
                      <span className="text-sm font-medium break-words">
                        {person.name}
                      </span>
                      <span className="text-xs break-all text-slate-600">
                        {person.email}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-1 text-xs text-slate-600">
                No matching project members.
              </p>
            )
          ) : (
            <p role="status" className="p-1 text-xs text-slate-600">
              Finding teammates…
            </p>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <AuthButton disabled={busy} className="gap-2">
          <Send aria-hidden="true" size={15} />{' '}
          {busy ? 'Saving…' : comment ? 'Save comment' : 'Post comment'}
        </AuthButton>
        <button
          type="button"
          className={textLink + ' inline-flex items-center gap-1'}
          aria-expanded={query !== null}
          onClick={() => {
            setQuery(query === null ? '' : null);
          }}
        >
          <AtSign aria-hidden="true" size={15} /> Mention someone
        </button>
        {onCancel && (
          <button
            type="button"
            className={textLink}
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>
        )}
      </div>
      <FormNotice error={error} />
    </form>
  );
}
