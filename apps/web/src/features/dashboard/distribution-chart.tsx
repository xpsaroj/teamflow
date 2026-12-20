'use client';

import { Pie, PieChart } from 'recharts';
import { ViewTabs } from '../../components/ui/view-tabs';

type Segment = { name: string; count: number; fill: string };

function Distribution({ title, data }: { title: string; data: Segment[] }) {
  const total = data.reduce((sum, entry) => sum + entry.count, 0);
  return (
    <section aria-label={title} className="@container">
      <div className="grid items-center justify-items-center gap-5 @min-[18rem]:grid-cols-[auto_minmax(0,1fr)]">
        <div aria-hidden="true" className="relative">
          <PieChart width={140} height={140} accessibilityLayer={false}>
            <Pie
              data={data.filter((entry) => entry.count > 0)}
              nameKey="name"
              dataKey="count"
              startAngle={90}
              endAngle={-270}
              innerRadius={51}
              outerRadius={65}
              stroke="var(--ui-surface)"
              strokeWidth={2}
              isAnimationActive={false}
            />
          </PieChart>
          <div className="absolute inset-0 grid place-content-center text-center text-xs text-quiet">
            <strong className="text-2xl font-extrabold tracking-tight text-ink">
              {total}
            </strong>
            {total === 1 ? 'task' : 'tasks'}
          </div>
        </div>
        <ul
          className="grid w-full gap-2.5 text-sm text-secondary"
          aria-label={title + ' counts'}
        >
          {data.map(({ name, count, fill }) => (
            <li key={name} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-[3px]"
                style={{ backgroundColor: fill }}
              />
              {name}
              <strong className="ml-auto tabular-nums text-ink">{count}</strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
export function DistributionChart({
  statuses,
  priorities,
}: {
  statuses: Segment[];
  priorities: Segment[];
}) {
  return (
    <ViewTabs
      label="Group tasks by"
      compact
      views={[
        {
          title: 'Status',
          panel: <Distribution title="Tasks by status" data={statuses} />,
        },
        {
          title: 'Priority',
          panel: <Distribution title="Tasks by priority" data={priorities} />,
        },
      ]}
    />
  );
}
