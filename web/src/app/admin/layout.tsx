import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { requireRole } from '@/lib/auth/session'
import { ADMIN_NAV, loadDashboardNotifications, viewerDisplayName } from '@/lib/dashboard'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, viewer } = await requireRole('admin', '/admin')
  const { notifications, error } = await loadDashboardNotifications(supabase, viewer.id)

  return (
    <DashboardShell
      role="admin"
      displayName={viewerDisplayName(viewer)}
      email={viewer.email}
      navItems={ADMIN_NAV}
      notifications={notifications}
      notificationsError={error}
    >
      {children}
    </DashboardShell>
  )
}
