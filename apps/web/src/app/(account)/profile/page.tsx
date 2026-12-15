import { ProfileForm } from '../../../features/auth/profile-form';
import { requireProfile } from '../../../features/auth/server-session';

export default async function ProfilePage() {
  const profile = await requireProfile('/profile');
  return (
    <section className="grid gap-5 rounded-lg border border-slate-200 bg-white p-5 sm:p-7">
      <h1 className="text-xl font-semibold">Profile</h1>
      <ProfileForm initial={profile} />
    </section>
  );
}
