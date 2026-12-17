import { protectedRequest } from '../../../features/auth/server-session';
import { dashboardSchema } from '../../../features/dashboard/contracts';
import { DashboardView } from '../../../features/dashboard/dashboard-view';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const data = await protectedRequest(
    '/api/dashboard',
    dashboardSchema,
    '/dashboard',
  );
  return <DashboardView data={data} />;
}
