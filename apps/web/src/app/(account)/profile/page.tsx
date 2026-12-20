import { ProfileForm } from '../../../features/auth/profile-form';
import { requireProfile } from '../../../features/auth/server-session';

export const metadata = { title: 'Profile' };

export default async function ProfilePage() {
  const profile = await requireProfile('/profile');
  return (
    <>
      <h1 className="workspace-title">Profile</h1>
      <section className="rounded-xl border border-line bg-surface p-5 sm:p-7">
        <ProfileForm initial={profile} />
      </section>
    </>
  );
}
