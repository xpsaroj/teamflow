'use client';

import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { apiRequest } from '../auth/auth-api';

export function TaskDelete({
  path,
  fallback,
  title,
}: {
  path: string;
  fallback: string;
  title: string;
}) {
  const router = useRouter();
  return (
    <ConfirmAction
      intent="delete"
      label="Delete task"
      details={
        'Permanently delete “' +
        title +
        '” and its subtasks, checklists, and files?'
      }
      action={async () => {
        await apiRequest('/api' + path, 'DELETE', z.null());
        router.replace(fallback);
        router.refresh();
      }}
    />
  );
}
