"use client"
import { PieChart, Pie } from "recharts"
import { compact } from "@/lib/utils"
type Slice = { name: string; value: number; fill: string }
export default function LoanChart({
  data,
  selected,
  select,
}: {
  data: Slice[]
  selected: number | null
  select: (n: number | null) => void
}) {
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <div className="payment-chart" aria-label="Payment breakdown">
      <PieChart width={178} height={178}>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={61}
          outerRadius={85}
          startAngle={90}
          endAngle={-270}
          paddingAngle={1}
          stroke="none"
          isAnimationActive={false}
          onMouseEnter={(_, i) => select(i)}
          onMouseLeave={() => select(null)}
          onClick={(_, i) => select(i)}
        />
      </PieChart>
      <span>
        {selected === null || !total ? (
          <>
            <b>{compact(total)}</b>Overall cost
          </>
        ) : (
          <>
            <b>{((data[selected].value / total) * 100).toFixed(1)}%</b>
            {data[selected].name}
          </>
        )}
      </span>
    </div>
  )
}
