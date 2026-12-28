import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { requireRole } from '@/lib/auth/session'
import { OWNER_NAV, loadDashboardNotifications, viewerDisplayName } from '@/lib/dashboard'

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const { supabase, viewer } = await requireRole('owner', '/owner')
  const { notifications, error } = await loadDashboardNotifications(supabase, viewer.id)

  return (
    <DashboardShell
      role="owner"
      displayName={viewerDisplayName(viewer)}
      email={viewer.email}
      navItems={OWNER_NAV}
      notifications={notifications}
      notificationsError={error}
    >
      {children}
    </DashboardShell>
  )
}
