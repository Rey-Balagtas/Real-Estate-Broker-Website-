"use client"
import { useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { addDays, cn, dayOfWeek, prettyDate } from "@/lib/utils"

export function Calendar({
  today,
  selected,
  select,
  available,
  marked,
  limit,
}: {
  today: string
  selected: string
  select: (day: string) => void
  available?: (day: string) => boolean
  marked?: (day: string) => number
  limit?: string
}) {
  const [month, change] = useState((selected || today).slice(0, 7))
  const first = month + "-01"
  const gridStart = addDays(first, -dayOfWeek(first))
  const endMonth = addDays(first, 32).slice(0, 7) + "-01"
  const weeks = Math.ceil((dayOfWeek(first) + Number(addDays(endMonth, -1).slice(8))) / 7)
  return (
    <div className="calendar">
      <div className="cal-title">
        <button
          type="button"
          className="round"
          aria-label="Previous month"
          disabled={!!limit && month <= today.slice(0, 7)}
          onClick={() => change(addDays(first, -1).slice(0, 7))}
        >
          <ChevronLeft size={18} />
        </button>
        <strong aria-live="polite">{prettyDate(first, { month: "long", year: "numeric" })}</strong>
        <button
          type="button"
          className="round"
          aria-label="Next month"
          disabled={!!limit && month >= limit.slice(0, 7)}
          onClick={() => change(endMonth.slice(0, 7))}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="cal-grid">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <span key={d}>{d}</span>
        ))}
        {Array.from({ length: weeks * 7 }, (_, i) => {
          const day = addDays(gridStart, i),
            count = marked?.(day)
          return day.startsWith(month) ? (
            <button
              type="button"
              className={cn(day === today && "today")}
              key={day}
              aria-label={prettyDate(day) + (count ? ", " + count + " scheduled" : "")}
              aria-pressed={selected === day}
              disabled={available && !available(day)}
              data-day={day}
              onClick={() => select(day)}
            >
              {Number(day.slice(-2))}
              {!!count && <i />}
            </button>
          ) : (
            <span key={day} />
          )
        })}
      </div>
    </div>
  )
}
