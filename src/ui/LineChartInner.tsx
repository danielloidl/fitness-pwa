import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatUnit, formatValue } from './format'
import type { LineChartPoint } from './LineChart'

// Wird nur von LineChart lazy geladen (eigener Chunk mit recharts).
export default function LineChartInner({
  data,
  unit,
  area = false,
  maxDecimals = 1,
}: {
  data: LineChartPoint[]
  unit: string
  area?: boolean
  maxDecimals?: number
}) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 200 }}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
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
          // längere Werte (z. B. „1.000,25“) brauchen mehr Platz; ohne maxDecimals bleibt es bei 44
          width={maxDecimals > 1 ? 56 : 44}
          tick={{ fill: 'var(--c-label-2)', fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          domain={['auto', 'auto']}
          tickFormatter={(v) => formatValue(Number(v), { maxDecimals })}
        />
        <Tooltip
          cursor={{ stroke: 'var(--c-label-3)' }}
          formatter={(v) => [formatUnit(Number(v), unit, { maxDecimals }), '']}
          separator=""
          contentStyle={{
            background: 'var(--c-card)',
            border: '0',
            borderRadius: 14,
            color: 'var(--c-label)',
            boxShadow: 'var(--sh-sheet)',
          }}
          labelStyle={{ color: 'var(--c-label-2)' }}
          itemStyle={{ color: 'var(--c-label)' }}
        />
        {area ? (
          <Area type="monotone" dataKey="y" stroke="none" fill="var(--c-accent-soft)" fillOpacity={0.4} tooltipType="none" isAnimationActive={false} activeDot={false} />
        ) : null}
        <Line
          type="monotone"
          dataKey="y"
          stroke="var(--c-accent)"
          strokeWidth={2.5}
          dot={{ r: 3, fill: 'var(--c-accent)', stroke: 'var(--c-card)', strokeWidth: 1.5 }}
          activeDot={{ r: 6 }}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
