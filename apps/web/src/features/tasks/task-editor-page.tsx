import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { textLink } from '../../components/ui/auth-button';
import { ProjectPage } from '../projects/project-page';
import type { Project } from '../projects/contracts';

export function TaskEditorPage({
  project,
  heading,
  back,
  detailBack,
  children,
}: {
  project: Project;
  heading: string;
  back: string;
  detailBack?: boolean;
  children: ReactNode;
}) {
  return (
    <ProjectPage project={project} tab="tasks">
      <section className="grid gap-4">
        <Link
          href={back}
          className={textLink + ' inline-flex w-fit items-center gap-2'}
        >
          <ArrowLeft aria-hidden="true" size={16} />{' '}
          {detailBack ? 'Back to task' : 'Back to task list'}
        </Link>
        <h2 className="text-xl font-semibold">{heading}</h2>
        {children}
      </section>
    </ProjectPage>
  );
}
