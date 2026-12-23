'use client';

import { useResources, resource } from '../../../features/auth/queries';
import { dashboardSchema } from '../../../features/dashboard/contracts';
import { DashboardView } from '../../../features/dashboard/dashboard-view';

export default function DashboardPage() {
  const [data] = useResources(resource('/api/dashboard', dashboardSchema));
  return <DashboardView data={data} />;
}
