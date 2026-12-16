'use client';

import { Download, FileText, Paperclip, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type SubmitEvent } from 'react';
import { z } from 'zod';
import {
  AuthButton,
  FormNotice,
  textLink,
} from '../../components/ui/auth-button';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { apiRequest, errorMessage } from '../auth/auth-api';
import type { TaskDetail } from './contracts';

function fileSize(size: number) {
  if (size < 1024) return String(size) + ' B';
  if (size < 1024 * 1024) return String(Math.ceil(size / 1024)) + ' KiB';
  return (size / (1024 * 1024)).toFixed(1) + ' MiB';
}

export function TaskFiles({ task, path }: { task: TaskDetail; path: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const api = '/api' + path + '/attachments';

  async function upload(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get('file');
    setError('');
    setSuccess('');
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) {
      setError('Choose a non-empty file up to 5 MiB.');
      return;
    }
    setBusy(true);
    try {
      await apiRequest(api, 'POST', z.object({ id: z.uuid() }), data);
      form.reset();
      setSuccess('Attachment uploaded.');
      router.refresh();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <h3 className="flex items-center gap-2 font-semibold">
        <Paperclip aria-hidden="true" size={18} className="text-cyan-800" />{' '}
        Attachments
      </h3>
      {task.attachments.length ? (
        <ul className="grid divide-y divide-slate-100">
          {task.attachments.map((file) => (
            <li
              key={file.id}
              className="flex flex-wrap items-center gap-3 py-3"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-700">
                <FileText size={17} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium break-words">
                  {file.fileName}
                </p>
                <p className="text-xs text-slate-600">
                  {file.available
                    ? fileSize(file.sizeBytes)
                    : 'File unavailable'}
                </p>
              </div>
              {file.available && (
                <a
                  href={api + '/' + file.id}
                  download={file.fileName}
                  className={textLink + ' inline-flex items-center gap-1.5'}
                >
                  <Download size={15} aria-hidden="true" /> Download{' '}
                  <span className="sr-only">{file.fileName}</span>
                </a>
              )}
              {file.canRemove && (
                <ConfirmAction
                  label="Remove file"
                  details={'Remove “' + file.fileName + '” from this task?'}
                  action={async () => {
                    await apiRequest(api + '/' + file.id, 'DELETE', z.null());
                    router.refresh();
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600">No files attached.</p>
      )}
      {task.canEdit && (
        <form
          onSubmit={(event) => void upload(event)}
          className="grid gap-2 rounded-lg bg-slate-50 p-3"
        >
          <label htmlFor="task-file" className="text-sm font-medium">
            Choose an attachment
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <input
              id="task-file"
              type="file"
              name="file"
              required
              accept=".pdf,.png,.jpg,.jpeg,.txt,.csv"
              aria-describedby="task-file-types"
              className="min-w-0 flex-1 rounded-md text-sm file:mr-2 file:cursor-pointer file:rounded-md file:border-0 file:bg-slate-200 file:px-2.5 file:py-2 file:font-medium"
            />
            <AuthButton disabled={busy} className="gap-2">
              <Upload aria-hidden="true" size={15} />{' '}
              {busy ? 'Uploading…' : 'Upload file'}
            </AuthButton>
          </div>
          <p id="task-file-types" className="text-xs text-slate-600">
            PDF, PNG, JPEG, TXT, or CSV up to 5 MiB.
          </p>
          <FormNotice error={error} success={success} />
        </form>
      )}
    </section>
  );
}
