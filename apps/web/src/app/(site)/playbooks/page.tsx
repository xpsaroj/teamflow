import { SiteIntro } from '../../../components/layout/site-content';
import { PlaybookPicker } from './playbook-picker';

export const metadata = {
  title: 'Project playbooks',
  description:
    'Ready-to-copy task lists for student presentations, lab reports and campus events.',
};

export default function Playbooks() {
  return (
    <>
      <SiteIntro title="Project playbooks">
        Choose a project and copy its checklist into your meeting notes. Give
        each task an owner and a deadline when your team meets.
      </SiteIntro>
      <PlaybookPicker />
    </>
  );
}
