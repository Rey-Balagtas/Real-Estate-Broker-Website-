"use client"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { compact, money } from "@/lib/utils"
import type { Point } from "@/lib/reports"
export function Trend({
  points,
  label,
  currency = false,
  bars = false,
}: {
  points: Point[]
  label: string
  currency?: boolean
  bars?: boolean
}) {
  if (!points.length || points.every((p) => p.value === 0))
    return <div className="chart-empty">No {label.toLowerCase()} recorded in this period.</div>
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="#e7ebf0" strokeDasharray="3 4" />
      <XAxis
        dataKey="name"
        tickLine={false}
        axisLine={false}
        minTickGap={10}
        tick={{ fontSize: 11, fill: "#637284" }}
        dy={6}
      />
      <YAxis
        width={currency ? 64 : 32}
        allowDecimals={currency}
        tickFormatter={currency ? compact : undefined}
        tickLine={false}
        axisLine={false}
        tick={{ fontSize: 11, fill: "#637284" }}
      />
      <Tooltip
        cursor={{ fill: "#10263d08" }}
        formatter={(v) => [currency ? money(Number(v), true) : Number(v), label]}
        contentStyle={{ border: "1px solid #dde2e7", borderRadius: 7, fontSize: 13 }}
      />
    </>
  )
  return (
    <div
      className="trend"
      role="img"
      aria-label={
        label + ". " + points.map((p) => p.name + " " + (currency ? money(p.value) : p.value)).join(", ")
      }
    >
      <ResponsiveContainer width="100%" height={220} minWidth={0}>
        {bars ? (
          <BarChart data={points} margin={{ top: 12, bottom: 4, right: 16, left: 0 }}>
            {axes}
            <Bar
              dataKey="value"
              fill="#c5a572"
              maxBarSize={39}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        ) : (
          <AreaChart data={points} margin={{ top: 12, bottom: 4, right: 18, left: 0 }}>
            {axes}
            <Area
              type="monotone"
              dataKey="value"
              stroke="#173754"
              strokeWidth={2.3}
              dot={{ r: 3, fill: "white" }}
              fill="#e7edf4"
              isAnimationActive={false}
            />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}
export function Ranks({ points, limit = 6 }: { points: Point[]; limit?: number }) {
  const top = Math.max(1, ...points.map((p) => p.value))
  if (!points.length) return <div className="chart-empty">No activity recorded for this period.</div>
  return (
    <div className="ranks">
      {points.slice(0, limit).map(({ name, value }, i) => (
        <div key={name + i}>
          <span>{name}</span>
          <strong>{value}</strong>
          <i>
            <b style={{ width: (100 * value) / top + "%" }} />
          </i>
        </div>
      ))}
    </div>
  )
}
