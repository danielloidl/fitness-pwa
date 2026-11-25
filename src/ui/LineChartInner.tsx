import { CartesianGrid, Line, LineChart as RLineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatUnit, formatValue } from './format'
import type { LineChartPoint } from './LineChart'

// Wird nur von LineChart lazy geladen (eigener Chunk mit recharts).
const nf = formatValue

export default function LineChartInner({ data, unit }: { data: LineChartPoint[]; unit: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 200 }}>
      <RLineChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
        <CartesianGrid stroke="var(--c-sep)" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="x"
          tick={{ fill: 'var(--c-label-2)', fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
          tickMargin={8}
          minTickGap={24}
        />
        <YAxis
          width={44}
          tick={{ fill: 'var(--c-label-2)', fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          domain={['auto', 'auto']}
          tickFormatter={nf}
        />
        <Tooltip
          cursor={{ stroke: 'var(--c-label-3)' }}
          formatter={(v) => [formatUnit(Number(v), unit), '']}
          separator=""
          contentStyle={{
            background: 'var(--c-card)',
            border: '0',
            borderRadius: 12,
            color: 'var(--c-label)',
            boxShadow: 'var(--sh-sheet)',
          }}
          labelStyle={{ color: 'var(--c-label-2)' }}
          itemStyle={{ color: 'var(--c-label)' }}
        />
        <Line
          type="monotone"
          dataKey="y"
          stroke="var(--c-accent)"
          strokeWidth={2.5}
          dot={{ r: 3, fill: 'var(--c-accent)', stroke: 'var(--c-card)', strokeWidth: 1.5 }}
          activeDot={{ r: 6 }}
          isAnimationActive={false}
        />
      </RLineChart>
    </ResponsiveContainer>
  )
}
