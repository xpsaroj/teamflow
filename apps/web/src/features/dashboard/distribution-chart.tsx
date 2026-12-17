'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function DistributionChart({
  title,
  data,
  color,
}: {
  title: string;
  data: { name: string; count: number }[];
  color: string;
}) {
  return (
    <section
      aria-label={title}
      className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5"
    >
      <h2 className="font-semibold">{title}</h2>
      {data.some(({ count }) => count > 0) ? (
        <>
          <div className="h-48 min-w-0">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              initialDimension={{ width: 300, height: 192 }}
            >
              <BarChart
                layout="vertical"
                data={data}
                title={title}
                margin={{ top: 2, right: 14, bottom: 0, left: 0 }}
              >
                <CartesianGrid horizontal={false} stroke="var(--ui-line)" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: 'var(--ui-quiet)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={82}
                  tick={{ fontSize: 12, fill: 'var(--ui-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--ui-muted)' }}
                  contentStyle={{
                    backgroundColor: 'var(--ui-surface)',
                    borderColor: 'var(--ui-line)',
                    borderRadius: 8,
                    color: 'var(--ui-ink)',
                  }}
                  itemStyle={{ color: 'var(--ui-ink)' }}
                />
                <Bar
                  dataKey="count"
                  name="Tasks"
                  fill={color}
                  radius={[0, 4, 4, 0]}
                  maxBarSize={20}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="flex flex-wrap gap-2" aria-label={title + ' counts'}>
            {data.map(({ name, count }) => (
              <li
                className="rounded-md bg-muted px-2 py-1 text-xs text-secondary"
                key={name}
              >
                {name} <strong className="ml-1 tabular-nums">{count}</strong>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="rounded-md bg-subtle p-3 text-sm text-quiet">
          No tasks to chart yet.
        </p>
      )}
    </section>
  );
}
