import Link from 'next/link'
import type { ReactNode } from 'react'
import {
  BadgeCheck,
  BellRing,
  LogOut,
  PencilLine,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { ROLE_LABELS } from '@roomi/shared/constants'

import { signOutAction } from '@/actions/auth'
import { ChangePasswordForm } from '@/components/auth/change-password-form'
import { DeleteAccountForm } from '@/components/auth/delete-account-form'
import { UserAvatar } from '@/components/auth/user-avatar'
import { DashboardPageHeader, Panel } from '@/components/dashboard/ui'
import { NotificationPreferencesForm } from '@/components/dashboard/notification-preferences-form'
import { FormMessage } from '@/components/ui/form-message'
import { isOnboardingComplete, type ProfileRecord } from '@/lib/auth/session'
import { formatDate } from '@/lib/format'

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10.5px] uppercase tracking-[0.16em] text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-foreground/90">{value}</dd>
    </div>
  )
}

export function ProfilePanel({
  id,
  icon,
  title,
  description,
  tone = 'accent',
  children,
}: {
  id?: string
  icon?: ReactNode
  title: string
  description?: string
  tone?: 'accent' | 'danger' | 'neutral'
  children: ReactNode
}) {
  const ringClass =
    tone === 'danger'
      ? 'border-danger/35 bg-danger/10 text-danger'
      : tone === 'neutral'
        ? 'border-foreground/15 bg-background/50 text-muted'
        : 'border-accent/30 bg-accent/10 text-accent'
  return (
    <section
      aria-labelledby={id}
      className={`mt-6 rounded-[1.75rem] border bg-surface/85 p-5 sm:p-6 ${
        tone === 'danger' ? 'border-danger/25' : 'border-foreground/10'
      }`}
    >
      <div className="flex items-start gap-3">
        {icon ? (
          <span className={`grid size-11 shrink-0 place-items-center rounded-full border ${ringClass}`}>
            {icon}
          </span>
        ) : null}
        <div>
          <h2
            id={id}
            className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]"
          >
            {title}
          </h2>
          {description ? (
            <p className="mt-1.5 max-w-xl text-sm leading-7 text-muted">{description}</p>
          ) : null}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

export function ProfileSettings({
  profile,
  userId,
  email,
  hasEmailIdentity,
  updated,
  kicker,
  title,
  description,
  collegeName,
  editHref = '/onboarding?edit=1',
  homeHref,
  homeLabel,
  showNotifications = true,
  children,
}: {
  profile: ProfileRecord
  userId: string
  email: string
  hasEmailIdentity: boolean
  updated: boolean
  kicker: string
  title: ReactNode
  description?: ReactNode
  collegeName?: string | null
  editHref?: string
  homeHref: string
  homeLabel?: string
  showNotifications?: boolean
  children?: ReactNode
}) {
  const complete = isOnboardingComplete(profile)
  const roleLabel = ROLE_LABELS[profile.role]
  const displayName = profile.full_name.trim() || email.split('@')[0] || 'Roomi member'

  return (
    <div>
      <DashboardPageHeader
        kicker={kicker}
        title={title}
        description={description}
        actions={
          <Link
            href={homeHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
          >
            {homeLabel ?? 'Back to workspace'}
          </Link>
        }
      />

      {updated ? (
        <FormMessage tone="success" className="mt-6">
          Your details are saved.
        </FormMessage>
      ) : null}

      <Panel className="mt-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <UserAvatar userId={userId} name={displayName} className="size-14 shrink-0 text-base" />
            <div className="min-w-0">
              <h2 className="truncate font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                {displayName}
              </h2>
              <p className="mt-1 truncate text-sm text-muted">{email}</p>
              <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                <BadgeCheck className="size-3" aria-hidden />
                {roleLabel} account
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={editHref}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
            >
              <PencilLine className="size-3.5" aria-hidden />
              Edit details
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/15 px-4 py-2 text-xs font-semibold text-muted transition-colors hover:border-foreground/30 hover:text-foreground"
              >
                <LogOut className="size-3.5" aria-hidden />
                Sign out
              </button>
            </form>
          </div>
        </div>

        {!complete ? (
          <div className="mt-5">
            <FormMessage tone="info">
              Your profile is missing a few details.{' '}
              <Link
                href="/onboarding"
                className="font-semibold text-accent-strong underline underline-offset-4 hover:text-foreground"
              >
                Finish setting it up
              </Link>
              .
            </FormMessage>
          </div>
        ) : null}

        <dl className="mt-6 grid gap-5 border-t border-foreground/10 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label="Phone" value={profile.phone || 'Not added yet'} />
          {profile.role === 'owner' ? (
            <>
              <Detail label="Business" value={profile.business_name || 'Not added yet'} />
              <Detail label="Property area" value={profile.property_area || 'Not added yet'} />
              <Detail
                label="Rooms or properties"
                value={profile.property_count ? String(profile.property_count) : 'Not added yet'}
              />
            </>
          ) : profile.role === 'student' ? (
            <>
              <Detail
                label="College"
                value={collegeName ?? (profile.college_id ? 'Selected college' : 'Not added yet')}
              />
              <Detail label="Year" value={profile.college_year || 'Not added yet'} />
              <Detail label="Branch" value={profile.branch || 'Not added yet'} />
            </>
          ) : (
            <Detail label="Access" value="Admin console" />
          )}
          <Detail label="Member since" value={formatDate(profile.created_at)} />
        </dl>
      </Panel>

      {children}

      {showNotifications ? (
        <ProfilePanel
          id="notification-preferences-heading"
          icon={<BellRing className="size-5" aria-hidden />}
          title="Notification preferences"
          description="Choose which Roomi notifications you want. You can change these at any time."
        >
          <NotificationPreferencesForm preferences={profile.notification_preferences} />
        </ProfilePanel>
      ) : null}

      <ProfilePanel
        id="security-heading"
        icon={<ShieldCheck className="size-5" aria-hidden />}
        title="Change password"
        description={
          hasEmailIdentity
            ? 'Confirm your current password, then choose a new one. Other devices will be signed out.'
            : 'Set a password so you can also sign in with your email address.'
        }
      >
        <ChangePasswordForm hasEmailIdentity={hasEmailIdentity} />
      </ProfilePanel>

      <ProfilePanel
        id="danger-heading"
        tone="danger"
        icon={<ShieldAlert className="size-5" aria-hidden />}
        title="Delete account"
        description="Deleting your account is permanent. Once confirmed, your sign-in and Roomi data are removed straight away and cannot be recovered."
      >
        <div className="rounded-2xl border border-danger/20 bg-danger/[0.06] p-4 text-xs leading-6 text-muted">
          <p className="font-semibold uppercase tracking-[0.14em] text-foreground/90">
            What gets deleted
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Your profile details and sign-in (email and password, or Google).</li>
            <li>
              Your saved rooms, alerts, enquiries, reviews, reports and roommate posts.
            </li>
            <li>
              Any listings you own, along with their photos and related saves, enquiries and
              reviews.
            </li>
          </ul>
          <p className="mt-2">
            Anonymous audit entries are kept with your identity removed. Uploaded photos are
            deleted from storage too.
          </p>
        </div>
        <div className="mt-5">
          <DeleteAccountForm />
        </div>
      </ProfilePanel>
    </div>
  )
}
