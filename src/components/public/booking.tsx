"use client"
import { useReady } from "../ui/use-ready"
import { useState } from "react"
import { Clock3 } from "lucide-react"
import { appointmentKinds, type Schedule, type WorkingHours } from "@/lib/domain"
import { addDays, clockTime, prettyDate, slotsFor } from "@/lib/utils"
import { responseBody } from "@/lib/browser"
import { Calendar } from "../ui/calendar"
import { RequestForm } from "./request-form"
type Availability = { today: string; hours: WorkingHours; taken: Schedule[] }
type Props = {
  initial: Availability
  homes: { id: string; label: string }[]
  id?: string
  mode?: string
  demo: boolean
}
export function Booking({ initial, homes, id, mode, demo }: Props) {
  const ready = useReady()
  const [availability, setAvailability] = useState(initial)
  const { today, hours, taken } = availability
  const [kind, kindChange] = useState(
    appointmentKinds.find((v) => v === mode) ?? (homes.length ? appointmentKinds[0] : appointmentKinds[1]),
  )
  const [property, propertyChange] = useState(homes.find((p) => p.id === id)?.id || "")
  const [day, chooseDay] = useState("")
  const [slot, chooseTime] = useState("")
  const [done, complete] = useState(false)
  const valid = (d: string) => slotsFor(d, hours, taken)
  async function refresh() {
    try {
      const response = await fetch("/api/availability", { cache: "no-store" })
      const updated = await responseBody<Availability>(response)
      setAvailability(updated)
      if (!slotsFor(day, updated.hours, updated.taken).includes(slot)) chooseTime("")
    } catch {}
  }
  const inPerson = kind === appointmentKinds[0]
  return (
    <div className="booking-layout">
      <section className="panel stack calendar-panel" inert={!ready}>
        <h2>Choose a time</h2>
        <fieldset className="form-grid" disabled={done}>
          <label className="field">
            Meeting type
            <select value={kind} onChange={(e) => kindChange(e.target.value as typeof kind)}>
              {appointmentKinds.map((v) => (
                <option disabled={v === appointmentKinds[0] && !homes.length} key={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Property {inPerson ? "" : "(optional)"}
            <select value={property} required={inPerson} onChange={(e) => propertyChange(e.target.value)}>
              <option value="">{inPerson ? "Choose a property" : "General consultation"}</option>
              {homes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        <fieldset disabled={done}>
          <Calendar
            today={today}
            limit={addDays(today, 90)}
            selected={day}
            select={(d) => {
              chooseDay(d)
              chooseTime("")
            }}
            available={(d) => valid(d).length > 0}
          />
          <div className="slot-grid">
            {valid(day).map((v) => (
              <button type="button" key={v} aria-pressed={slot === v} onClick={() => chooseTime(v)}>
                {clockTime(v)}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="inline-icon note">
          <Clock3 size={16} /> One-hour appointments in Philippine time (UTC+8)
        </p>
      </section>
      <section className="panel stack">
        {!done && (
          <>
            <h2>Your details</h2>
            <p className="muted">
              {day && slot
                ? prettyDate(day) + " at " + clockTime(slot) + " PHT"
                : "Select an available date and time."}
            </p>
            {inPerson && !property && <p className="note">Choose a property for an in-person viewing.</p>}
          </>
        )}
        <RequestForm
          demo={demo}
          action="booking"
          property={property}
          booking={day && slot && (!inPerson || property) ? { day, slot, kind } : undefined}
          onConflict={refresh}
          onSuccess={() => complete(true)}
        />
      </section>
    </div>
  )
}
