import { redirect } from 'next/navigation'
import { CameraRentalsAdmin } from '@/components/camera-rentals-admin'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getAdminCameraRentalBookings, getAdminCameraRentals } from '@/lib/rentals'
import { getNotificationsForUser } from '@/lib/notifications'

export default async function AdminCameraRentalsPage() {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />
  const session = await getCurrentSession()
  if (!session?.user) redirect('/sign-in?next=%2Fadmin%2Frentals')
  if (!isAdminEmail(session.user.email)) redirect('/')
  const [rentals, bookings, notifications] = await Promise.all([
    getAdminCameraRentals(),
    getAdminCameraRentalBookings(),
    getNotificationsForUser(session.user.id),
  ])
  return <CameraRentalsAdmin rentals={rentals} bookings={bookings} notifications={notifications} />
}
