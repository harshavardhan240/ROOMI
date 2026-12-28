import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Bell,
  BellRing,
  CheckCheck,
  Pause,
  PencilLine,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { AMENITIES, type Gender } from '@roomi/shared'

import { markAllNotificationsReadAction } from '@/actions/notifications'
import { deleteAlertAction, toggleAlertAction } from '@/actions/student'
import { AlertForm } from '@/components/dashboard/alert-form'
import { FeedbackMessage } from '@/components/dashboard/feedback'
import { ConfirmSubmitButton, SubmitButton } from '@/components/dashboard/form-controls'
import { Pagination } from '@/components/dashboard/pagination'
import {
  DashboardPageHeader,
  EmptyState,
  Panel,
  Pill,
  SectionError,
} from '@/components/dashboard/ui'
import { FormMessage } from '@/components/ui/form-message'
import { requireRole } from '@/lib/auth/session'
import {
  firstValue,
  pageRange,
  parsePage,
  readFeedback,
} from '@/lib/dashboard'
import { formatDate, formatRent } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Alerts',
  description: 'Saved searches that watch for new rooms matching your budget, area and amenities.',
}

interface SavedSearchRow {
  id: string
  name: string
  area: string | null
  min_rent: number | null
  max_rent: number | null
  gender: Gender | null
  amenities: string[] | null
  is_active: boolean
  created_at: string
}

interface NotificationRow {
  id: string
  title: string
  body: string
  link: string | null
  is_read: boolean
  created_at: string
}

const ALERT_PAGE_SIZE = 6
const NOTIFICATION_PAGE_SIZE = 8

function alertSummary(search: SavedSearchRow) {
  const parts: string[] = []
  parts.push(search.area ? `Area: ${search.area}` : 'Any area')
  if (search.min_rent || search.max_rent) {
    parts.push(
      `Rent: ${search.min_rent ? formatRent(search.min_rent) : 'Any'} – ${
        search.max_rent ? formatRent(search.max_rent) : 'Any'
      }`,
    )
  } else {
    parts.push('Any budget')
  }
  parts.push(search.gender ? `${search.gender}` : 'Any gender')
  const amenityLabels = (search.amenities ?? [])
    .map((key) => AMENITIES.find((amenity) => amenity.key === key)?.label)
    .filter((label): label is string => Boolean(label))
  if (amenityLabels.length > 0) parts.push(amenityLabels.join(', '))
  return parts
}

export default async function StudentAlertsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user } = await requireRole('student', '/student/alerts')

  const page = parsePage(firstValue(params.page))
  const notificationPage = parsePage(firstValue(params.npage))
  const { from, to } = pageRange(page, ALERT_PAGE_SIZE)
  const notificationRange = pageRange(notificationPage, NOTIFICATION_PAGE_SIZE)

  const feedback = readFeedback(params, {
    success: {
      enabled: 'Alert turned on. We will notify you when a room matches.',
      paused: 'Alert paused. You can turn it back on any time.',
      deleted: 'Alert deleted.',
    },
    error: {
      invalid: 'That alert could not be found.',
      update: 'We could not update that alert. Please try again.',
      delete: 'We could not delete that alert. Please try again.',
    },
  })

  const [searchesResult, notificationsResult, unreadResult] = await Promise.all([
    supabase
      .from('saved_searches')
      .select('id, name, area, min_rent, max_rent, gender, amenities, is_active, created_at', {
        count: 'exact',
      })
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(from, to),
    supabase
      .from('notifications')
      .select('id, title, body, link, is_read, created_at', { count: 'exact' })
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(notificationRange.from, notificationRange.to),
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_read', false),
  ])

  const searches = (searchesResult.data ?? []) as unknown as SavedSearchRow[]
  const searchTotal = searchesResult.count ?? 0
  const searchTotalPages = Math.max(1, Math.ceil(searchTotal / ALERT_PAGE_SIZE))
  const notifications = (notificationsResult.data ?? []) as unknown as NotificationRow[]
  const notificationTotal = notificationsResult.count ?? 0
  const notificationTotalPages = Math.max(1, Math.ceil(notificationTotal / NOTIFICATION_PAGE_SIZE))
  const unreadCount = unreadResult.count ?? 0

  const pageHref = (target: number, npage?: number) => {
    const next = new URLSearchParams()
    if (target > 1) next.set('page', String(target))
    if (npage && npage > 1) next.set('npage', String(npage))
    const query = next.toString()
    return query ? `/student/alerts?${query}` : '/student/alerts'
  }

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Alerts"
        title={
          <>
            New rooms, <em className="italic text-accent">before you scroll.</em>
          </>
        }
        description="Save the searches you care about. We check every new and updated room against your alerts and notify you when something matches."
      />

      <FeedbackMessage feedback={feedback} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start">
        <div className="space-y-5">
          <Panel>
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
                <Plus className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                  Create an alert
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-muted">
                  Set a budget, area, gender or must-have amenities. All fields except the name
                  are optional.
                </p>
              </div>
            </div>
            <div className="mt-5">
              <AlertForm mode="create" />
            </div>
          </Panel>

          <section aria-labelledby="saved-searches-heading">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2
                id="saved-searches-heading"
                className="font-display text-2xl font-medium leading-tight tracking-[-0.025em]"
              >
                Your alerts
              </h2>
              <span className="text-xs text-muted">
                {searchTotal} alert{searchTotal === 1 ? '' : 's'}
              </span>
            </div>

            {searchesResult.error ? (
              <div className="mt-4">
                <SectionError>
                  We could not load your alerts right now. Refresh the page to try again.
                </SectionError>
              </div>
            ) : searchTotal === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<BellRing className="size-5" aria-hidden />}
                  title="No alerts yet"
                  description="Create your first alert above. A good start is your usual area and the maximum rent you want to pay."
                />
              </div>
            ) : (
              <>
                <ul className="mt-4 space-y-4">
                  {searches.map((search) => (
                    <li key={search.id}>
                      <article className="rounded-[1.5rem] border border-foreground/10 bg-surface/85 p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="break-words font-display text-xl font-medium leading-tight tracking-[-0.02em]">
                                {search.name}
                              </h3>
                              <Pill tone={search.is_active ? 'success' : 'neutral'}>
                                {search.is_active ? 'Active' : 'Paused'}
                              </Pill>
                            </div>
                            <p className="mt-2 text-xs leading-6 text-muted">
                              {alertSummary(search).join(' · ')}
                            </p>
                            <p className="mt-1 text-[11px] text-muted">
                              Created {formatDate(search.created_at)}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <form action={toggleAlertAction}>
                              <input type="hidden" name="searchId" value={search.id} />
                              <input
                                type="hidden"
                                name="active"
                                value={search.is_active ? 'false' : 'true'}
                              />
                              <input type="hidden" name="returnTo" value="/student/alerts" />
                              <SubmitButton
                                variant={search.is_active ? 'ghost' : 'secondary'}
                                pendingLabel="Updating…"
                              >
                                {search.is_active ? (
                                  <>
                                    <Pause className="size-3.5" aria-hidden />
                                    Pause
                                  </>
                                ) : (
                                  <>
                                    <Play className="size-3.5" aria-hidden />
                                    Turn on
                                  </>
                                )}
                              </SubmitButton>
                            </form>
                            <form action={deleteAlertAction}>
                              <input type="hidden" name="searchId" value={search.id} />
                              <input type="hidden" name="returnTo" value="/student/alerts" />
                              <ConfirmSubmitButton
                                variant="danger"
                                confirmMessage={`Delete the alert "${search.name}"?`}
                              >
                                <Trash2 className="size-3.5" aria-hidden />
                                Delete
                              </ConfirmSubmitButton>
                            </form>
                          </div>
                        </div>

                        <details className="mt-4 rounded-2xl border border-foreground/10 bg-background/35 px-4 py-3">
                          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-semibold text-muted hover:text-foreground">
                            <PencilLine className="size-3.5" aria-hidden />
                            Edit alert
                          </summary>
                          <div className="mt-3">
                            <AlertForm
                              mode="edit"
                              initial={{
                                id: search.id,
                                name: search.name,
                                area: search.area ?? '',
                                minRent: search.min_rent ? String(search.min_rent) : '',
                                maxRent: search.max_rent ? String(search.max_rent) : '',
                                gender: search.gender ?? '',
                                amenities: search.amenities ?? [],
                              }}
                            />
                          </div>
                        </details>
                      </article>
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={Math.min(page, searchTotalPages)}
                  totalPages={searchTotalPages}
                  makeHref={(target) => pageHref(target, notificationPage)}
                  ariaLabel="Saved searches pagination"
                />
              </>
            )}
          </section>
        </div>

        <section aria-labelledby="notifications-heading" className="min-w-0">
          <Panel>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
                  <Bell className="size-5" aria-hidden />
                </span>
                <div>
                  <h2
                    id="notifications-heading"
                    className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]"
                  >
                    Notifications
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    {unreadCount > 0
                      ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
                      : 'You are all caught up'}
                  </p>
                </div>
              </div>
              {unreadCount > 0 ? (
                <form action={markAllNotificationsReadAction}>
                  <SubmitButton variant="ghost" pendingLabel="Marking…">
                    <CheckCheck className="size-3.5" aria-hidden />
                    Mark all read
                  </SubmitButton>
                </form>
              ) : null}
            </div>

            {notificationsResult.error ? (
              <div className="mt-5">
                <SectionError>
                  Notifications could not be loaded right now. Refresh to try again.
                </SectionError>
              </div>
            ) : notifications.length === 0 ? (
              <div className="mt-5">
                <FormMessage tone="info">
                  Nothing yet. When a room matches an alert, or an owner updates a listing you
                  care about, it will show up here.
                </FormMessage>
              </div>
            ) : (
              <>
                <ul className="mt-5 space-y-2">
                  {notifications.map((item) => {
                    const content = (
                      <>
                        <span className="flex items-start justify-between gap-3">
                          <span className="text-sm font-medium leading-6 text-foreground/95">
                            {item.title}
                          </span>
                          <span className="shrink-0 text-[10px] text-muted">
                            {formatDate(item.created_at)}
                          </span>
                        </span>
                        <span className="mt-1 block text-xs leading-6 text-muted">
                          {item.body}
                        </span>
                        {!item.is_read ? (
                          <span className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
                            <Sparkles className="size-3" aria-hidden />
                            New
                          </span>
                        ) : null}
                      </>
                    )
                    return (
                      <li key={item.id}>
                        {item.link ? (
                          <Link
                            href={item.link}
                            className="block rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 transition-colors hover:border-accent/40"
                          >
                            {content}
                          </Link>
                        ) : (
                          <div className="rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3">
                            {content}
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
                <Pagination
                  page={Math.min(notificationPage, notificationTotalPages)}
                  totalPages={notificationTotalPages}
                  makeHref={(target) => pageHref(page, target)}
                  ariaLabel="Notifications pagination"
                />
              </>
            )}
          </Panel>
        </section>
      </div>
    </div>
  )
}
