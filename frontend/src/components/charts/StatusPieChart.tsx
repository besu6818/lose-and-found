import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#ef4444', '#8b5cf6', '#14b8a6', '#f97316'];

export function StatusPieChart({
    data,
    nameKey = 'name',
    valueKey = 'count',
}: {
    data: Record<string, unknown>[];
    nameKey?: string;
    valueKey?: string;
}) {
    const series = data.map((entry, index) => ({
        name: String(entry[nameKey] ?? 'Unknown'),
        value: Number(entry[valueKey] ?? 0),
        color: COLORS[index % COLORS.length],
    }));

    if (series.every((entry) => entry.value === 0)) {
        return (
            <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">
                No data yet
            </div>
        );
    }

    return (
        <ResponsiveContainer width="100%" height={260}>
            <PieChart>
                <Pie data={series} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                    {series.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip
                    contentStyle={{
                        borderRadius: '0.5rem',
                        border: '1px solid hsl(var(--border))',
                        background: 'hsl(var(--card))',
                        fontSize: '0.875rem',
                    }}
                />
                <Legend wrapperStyle={{ fontSize: '0.75rem' }} />
            </PieChart>
        </ResponsiveContainer>
    );
}
