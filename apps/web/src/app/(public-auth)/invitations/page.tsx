import type { Metadata } from 'next';
import { InvitationResponse } from '../../../features/invitations/invitation-response';

export const metadata: Metadata = {
  title: 'Invitations',
  referrer: 'no-referrer',
};

export default function InvitationsPage() {
  return (
    <>
      <h1 className="mb-5 text-xl font-semibold">Team invitation</h1>
      <InvitationResponse />
    </>
  );
}
