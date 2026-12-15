'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Image from 'next/image';
import { useState, type SubmitEvent } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  AuthButton,
  FormNotice,
  textLink,
} from '../../components/ui/auth-button';
import { FormField } from '../../components/ui/form-field';
import { authRequest, errorMessage } from './auth-api';
import { nameField, profileSchema, type Profile } from './contracts';

const profileInput = z.object({ name: nameField });

export function ProfileForm({ initial }: { initial: Profile }) {
  const [profile, setProfile] = useState(initial);
  const [notice, setNotice] = useState<{ error?: string; success?: string }>(
    {},
  );
  const [updatingPhoto, setUpdatingPhoto] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof profileInput>>({
    defaultValues: { name: initial.name },
    resolver: zodResolver(profileInput),
  });

  const save = handleSubmit(async (input) => {
    try {
      setProfile(await authRequest('me', 'PATCH', profileSchema, input));
      setNotice({ success: 'Profile saved.' });
    } catch (error) {
      setNotice({ error: errorMessage(error) });
    }
  });

  async function updatePhoto(data?: FormData) {
    setUpdatingPhoto(true);
    try {
      setProfile(
        await authRequest(
          'avatar',
          data ? 'POST' : 'DELETE',
          profileSchema,
          data,
        ),
      );
      setNotice({
        success: data ? 'Profile picture updated.' : 'Profile picture removed.',
      });
    } catch (error) {
      setNotice({ error: errorMessage(error) });
    } finally {
      setUpdatingPhoto(false);
    }
  }

  function upload(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get('avatar');
    if (!(file instanceof File) || file.size === 0 || file.size > 1_048_576) {
      setNotice({ error: 'Choose an image up to 1 MB.' });
      return;
    }
    void updatePhoto(data);
    form.reset();
  }

  return (
    <div className="grid gap-5">
      <FormNotice {...notice} />
      <form
        className="grid gap-4"
        onSubmit={(event) => void save(event)}
        noValidate
      >
        <FormField
          id="profile-name"
          label="Name"
          autoComplete="name"
          {...register('name')}
          error={errors.name?.message}
        />
        <dl>
          <dt className="text-sm font-medium">Email</dt>
          <dd className="mt-1 text-sm break-all text-slate-600">
            {profile.email}
          </dd>
        </dl>
        <AuthButton
          disabled={isSubmitting || updatingPhoto}
          className="justify-self-start"
        >
          {isSubmitting ? 'Saving…' : 'Save profile'}
        </AuthButton>
      </form>
      <section className="border-t border-slate-200 pt-5">
        <h2 className="mb-3 text-base font-semibold">Profile picture</h2>
        <div className="flex flex-wrap items-start gap-4">
          {profile.avatarUrl ? (
            <Image
              unoptimized
              src={profile.avatarUrl}
              alt="Your profile picture"
              width={72}
              height={72}
              className="rounded-full"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-18 place-items-center rounded-full bg-slate-200 text-xl font-semibold"
            >
              {profile.name[0]?.toUpperCase()}
            </span>
          )}
          <form className="grid min-w-0 gap-2" onSubmit={upload}>
            <label htmlFor="avatar" className="text-sm font-medium">
              Choose a photo
            </label>
            <input
              id="avatar"
              type="file"
              name="avatar"
              accept="image/jpeg,image/png,image/webp"
              className="w-full max-w-72 text-sm"
              required
            />
            <p className="text-xs text-slate-600">
              JPEG, PNG, or WebP, up to 1 MB.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <AuthButton disabled={updatingPhoto || isSubmitting}>
                {updatingPhoto ? 'Updating…' : 'Upload picture'}
              </AuthButton>
              {profile.avatarUrl && (
                <button
                  type="button"
                  className={textLink}
                  disabled={updatingPhoto || isSubmitting}
                  onClick={() => void updatePhoto()}
                >
                  Remove picture
                </button>
              )}
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
