import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { requireRole } from '@/lib/auth/session'
import { STUDENT_NAV, loadDashboardNotifications, viewerDisplayName } from '@/lib/dashboard'

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const { supabase, viewer } = await requireRole('student', '/student')
  const { notifications, error } = await loadDashboardNotifications(supabase, viewer.id)

  return (
    <DashboardShell
      role="student"
      displayName={viewerDisplayName(viewer)}
      email={viewer.email}
      navItems={STUDENT_NAV}
      notifications={notifications}
      notificationsError={error}
    >
      {children}
    </DashboardShell>
  )
}
