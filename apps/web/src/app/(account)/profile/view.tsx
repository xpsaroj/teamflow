'use client';

import { useResources, profileQuery } from '../../../features/auth/queries';
import { ProfileForm } from '../../../features/auth/profile-form';

export default function ProfilePage() {
  const [profile] = useResources(profileQuery);
  return (
    <>
      <h1 className="workspace-title">Profile</h1>
      <section className="rounded-xl border border-line bg-surface p-5 sm:p-7">
        <ProfileForm initial={profile} />
      </section>
    </>
  );
}
