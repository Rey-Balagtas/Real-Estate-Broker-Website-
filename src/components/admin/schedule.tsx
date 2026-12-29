"use client"
import { useState } from "react"
import Link from "next/link"
import { CalendarDays, Check, Clock3, List, Pencil, Plus, X } from "lucide-react"
import {
  appointmentKinds,
  appointmentStatuses,
  days,
  priorities,
  taskKinds,
  type Appointment,
  type Task,
} from "@/lib/domain"
import { clockTime, manilaDay, prettyDate, slotOf, slotsFor } from "@/lib/utils"
import { Modal } from "../ui/modal"
import { Calendar } from "../ui/calendar"
import { Button } from "../ui/button"
import { Badge, Panel, Sample, SectionHeader } from "./workspace"
import { EditorActions, Group, useFields, useLinked } from "./fields"
import { RecordTable } from "./table"
import { useAdmin } from "./context"

export function Availability({ close }: { close?: () => void }) {
  const { data, save, busy } = useAdmin()
  const [hours, set] = useState(data.site.hours)
  const [blocked, select] = useState("")
  const numbers = Array.from({ length: 25 }, (_, i) => i)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (
      await save({ table: "website_settings", action: "hours", data: hours, version: data.site.updated_at })
    )
      close?.()
  }
  return (
    <form onSubmit={submit} className="availability stack">
      <p className="note">
        One-hour slots, Asia/Manila. Changes affect new bookings and reschedules. Existing appointments stay
        on your calendar.
      </p>
      <fieldset>
        <legend>Working days</legend>
        <div className="working-days">
          {days.map((day, i) => (
            <button
              key={day}
              type="button"
              aria-label={day}
              aria-pressed={hours.days.includes(i)}
              onClick={() =>
                set({
                  ...hours,
                  days: hours.days.includes(i) ? hours.days.filter((d) => d !== i) : [...hours.days, i],
                })
              }
            >
              {day.slice(0, 3)}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="form-grid">
        {(["start", "end"] as const).map((key) => (
          <label className="field" key={key}>
            {key === "start" ? "Opening hour" : "Closing hour"}
            <select value={hours[key]} onChange={(e) => set({ ...hours, [key]: Number(e.target.value) })}>
              {numbers
                .filter((n) => (key === "start" ? n < 24 : n > 0))
                .map((n) => (
                  <option key={n} value={n}>
                    {clockTime(slotOf(n))}
                    {n === 24 ? " (midnight)" : ""}
                  </option>
                ))}
            </select>
          </label>
        ))}
      </div>
      <div className="block-day">
        <label className="field">
          Unavailable date
          <input type="date" value={blocked} onChange={(e) => select(e.target.value)} />
        </label>
        <Button
          type="button"
          variant="outline"
          disabled={!blocked || hours.blocked.includes(blocked)}
          onClick={() => {
            set({ ...hours, blocked: [...hours.blocked, blocked].sort() })
            select("")
          }}
        >
          Block date
        </Button>
      </div>
      <div className="blocked-days">
        {hours.blocked.map((d) => (
          <button
            type="button"
            key={d}
            onClick={() => set({ ...hours, blocked: hours.blocked.filter((day) => day !== d) })}
          >
            {prettyDate(d)}
            <X size={14} />
          </button>
        ))}
      </div>
      <Button disabled={busy} type="submit">
        Save availability
      </Button>
    </form>
  )
}
function AppointmentEditor({ item, close }: { item?: Appointment; close: () => void }) {
  const { data, save } = useAdmin()
  const { clientOptions, propertyOptions } = useLinked()
  const {
    values: v,
    field: f,
    set,
    patch,
  } = useFields(
    item ?? {
      name: "",
      phone: "",
      email: "",
      property_id: "",
      client_id: "",
      kind: appointmentKinds[1],
      day: "",
      slot: "",
      notes: "",
      status: appointmentStatuses[1] as Appointment["status"],
    },
  )
  const taken = data.appointments.filter(
    (a) => a.id !== item?.id && ["Approved", "Requested"].includes(a.status),
  )
  const slots = slotsFor(v.day, data.site.hours, taken)
  if (item && item.day === v.day && !slots.includes(item.slot)) slots.push(item.slot)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (
      await save({
        action: "save",
        table: "appointments",
        id: item?.id,
        version: item?.updated_at,
        data: { ...v, property_id: v.property_id || null, client_id: v.client_id || null },
      })
    )
      close()
  }
  return (
    <form onSubmit={submit} className="editor">
      {item && (
        <p className="note">
          {item.property_label || "General consultation"} <Sample demo={item.demo} />
        </p>
      )}
      <Group title="Appointment" help="All times use Asia/Manila. Only open time slots can be reserved.">
        {f("kind", "Meeting type", { options: appointmentKinds })}
        {f("status", "Status", { options: appointmentStatuses })}
        <label className="field">
          Date
          <input
            type="date"
            required
            value={v.day}
            onChange={(e) => patch({ day: e.target.value, slot: "" })}
          />
        </label>
        {f("slot", "Time", {
          required: true,
          options: slots.map((slot) => [slot, clockTime(slot)] as const),
          empty: v.day && !slots.length ? "No open times" : "Select a time",
        })}
        {f("property_id", "Property", {
          options: propertyOptions,
          empty: "General consultation",
          full: true,
        })}
      </Group>
      <Group title="Client and notes">
        <label className="field span-full">
          Linked client
          <select
            value={v.client_id || ""}
            onChange={(e) => {
              const c = data.clients.find((c) => c.id === e.target.value)
              if (c) patch({ name: c.name, phone: c.phone, email: c.email, client_id: c.id })
              else set("client_id", "")
            }}
          >
            <option value="">Unlinked</option>
            {clientOptions.map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {f("name", "Client name", { required: true, full: true })}
        {f("phone", "Phone", { required: true, type: "tel" })}
        {f("email", "Email", { type: "email", required: true })}
        {f("notes", "Additional notes", { type: "textarea", full: true })}
      </Group>
      <p className="note">
        Saving updates the broker calendar. Contact the client directly to confirm any change.
      </p>
      <EditorActions record={item} onClose={close} table="appointments" label="Save appointment" />
    </form>
  )
}
export function Appointments({ openId }: { openId?: string }) {
  const { data, save, confirm, busy } = useAdmin()
  const [id, edit] = useState(openId || "")
  const [availability, show] = useState(false)
  const [selected, select] = useState("")
  const [calendar, view] = useState(false)
  const current = data.appointments.find((a) => a.id === id)
  const items = calendar && selected ? data.appointments.filter((a) => a.day === selected) : data.appointments
  async function status(item: Appointment, status: Appointment["status"]) {
    if (
      status === "Cancelled" &&
      !(await confirm({
        title: "Cancel appointment?",
        detail:
          "The " +
          clockTime(item.slot) +
          " slot on " +
          prettyDate(item.day) +
          " will be released. Notify " +
          item.name +
          " directly.",
        danger: true,
        label: "Cancel booking",
      }))
    )
      return
    await save({
      table: "appointments",
      action: "save",
      version: item.updated_at,
      id: item.id,
      data: { ...item, status },
    })
  }
  return (
    <>
      <SectionHeader
        title="Appointments"
        note="Manage viewing requests and consultations in Philippine time."
      >
        <Button variant="outline" onClick={() => show(true)}>
          <Clock3 /> Availability
        </Button>
        <Button onClick={() => edit("new")}>
          <Plus /> Add appointment
        </Button>
      </SectionHeader>
      <Switch active={calendar} change={view} />
      <div className={calendar ? "calendar-list" : ""}>
        {calendar && (
          <CalendarSide
            selected={selected}
            select={select}
            dates={data.appointments.filter((a) => a.status !== "Cancelled").map((a) => a.day)}
          />
        )}
        <RecordTable
          rows={items}
          name="appointments"
          filters={appointmentStatuses}
          group={(a) => a.status}
          columns={[
            {
              title: "When",
              value: (a) => a.day + a.slot,
              render: (a) => (
                <>
                  <strong>{prettyDate(a.day)}</strong>
                  <small>{clockTime(a.slot)} PHT</small>
                </>
              ),
            },
            {
              title: "Client",
              value: (a) => a.name,
              render: (a) => (
                <>
                  <button className="record-link" onClick={() => edit(a.id)}>
                    {a.name}
                  </button>{" "}
                  <Sample demo={a.demo} />
                  <small>{a.phone}</small>
                </>
              ),
            },
            {
              title: "Meeting",
              value: (a) => a.kind,
              render: (a) => (
                <>
                  {a.kind}
                  <small>{a.property_label}</small>
                </>
              ),
            },
            { title: "Status", value: (a) => a.status, render: (a) => <Badge value={a.status} /> },
          ]}
          action={(a) => (
            <>
              {a.status === "Requested" && (
                <button title="Approve request" disabled={busy} onClick={() => status(a, "Approved")}>
                  <Check />
                </button>
              )}
              <button title="Edit or reschedule" onClick={() => edit(a.id)}>
                <Pencil />
              </button>
              {["Requested", "Approved"].includes(a.status) && (
                <button title="Cancel booking" disabled={busy} onClick={() => status(a, "Cancelled")}>
                  <X />
                </button>
              )}
            </>
          )}
        />
      </div>
      <Modal
        title={current ? "Edit or reschedule" : "New appointment"}
        wide
        open={!!id}
        onClose={() => edit("")}
      >
        <AppointmentEditor key={id} item={current} close={() => edit("")} />
      </Modal>
      <Modal title="Booking availability" open={availability} onClose={() => show(false)}>
        <Availability close={() => show(false)} />
      </Modal>
    </>
  )
}
function Switch({ active, change }: { active: boolean; change: (value: boolean) => void }) {
  return (
    <div className="segments mb-5">
      <button aria-pressed={!active} onClick={() => change(false)}>
        <List size={16} />
        List
      </button>
      <button aria-pressed={active} onClick={() => change(true)}>
        <CalendarDays size={16} />
        Calendar
      </button>
    </div>
  )
}
function CalendarSide({
  dates,
  selected,
  select,
}: {
  dates: string[]
  selected: string
  select: (s: string) => void
}) {
  const today = manilaDay()
  return (
    <Panel className="calendar-side">
      <Calendar
        today={today}
        selected={selected}
        select={select}
        marked={(day) => dates.filter((d) => d === day).length}
      />
      <div className="section-row">
        <span>{selected ? prettyDate(selected) : "All dates"}</span>
        {selected && (
          <button className="text-link" onClick={() => select("")}>
            Show all
          </button>
        )}
      </div>
    </Panel>
  )
}
function TaskEditor({ item, day, close }: { item?: Task; day: string; close: () => void }) {
  const { save } = useAdmin()
  const { clientOptions, propertyOptions } = useLinked()
  const { values: v, field: f } = useFields(
    item ?? {
      title: "",
      kind: taskKinds[0],
      priority: priorities[1],
      due: day || manilaDay(),
      completed: false,
      notes: "",
      client_id: "",
      property_id: "",
    },
  )
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (
      await save({
        action: "save",
        table: "tasks",
        id: item?.id,
        version: item?.updated_at,
        data: { ...v, client_id: v.client_id || null, property_id: v.property_id || null },
      })
    )
      close()
  }
  return (
    <form onSubmit={submit} className="editor">
      <Group title="Task details">
        {f("title", "Task title", { full: true, required: true })}
        {f("kind", "Category", { options: taskKinds })}
        {f("priority", "Priority", { options: priorities })}
        {f("due", "Due date", { type: "date", required: true, full: true })}
        {f("client_id", "Client", { options: clientOptions, empty: "No client" })}
        {f("property_id", "Property", { options: propertyOptions, empty: "No property" })}
        {f("notes", "Notes", { type: "textarea", full: true })}
        {f("completed", "Completed", { type: "checkbox" })}
      </Group>
      <EditorActions table="tasks" onClose={close} record={item} remove />
    </form>
  )
}
export function Tasks({ openId }: { openId?: string }) {
  const { data, save, busy } = useAdmin()
  const { clientName, propertyTitle } = useLinked()
  const [id, edit] = useState(openId || "")
  const [calendar, view] = useState(false)
  const [selected, select] = useState("")
  const current = data.tasks.find((t) => t.id === id)
  const today = manilaDay()
  const group = (t: Task) =>
    t.completed ? "Completed" : t.due < today ? "Overdue" : t.due === today ? "Due today" : "Upcoming"
  const tasks = data.tasks.filter((t) => !calendar || !selected || t.due === selected)
  const overdue = data.tasks.filter((t) => group(t) === "Overdue").length
  const followups = [
    ...data.leads
      .filter((l) => !["Lost Lead", "Closed Deal"].includes(l.stage))
      .map((l) => ({ ...l, link: "leads" })),
    ...data.clients.filter((c) => c.status !== "Inactive").map((c) => ({ ...c, link: "clients" })),
  ].filter((r) => r.follow_up && r.follow_up <= today)
  return (
    <>
      <SectionHeader
        title="Tasks"
        note={overdue ? overdue + " overdue tasks need your attention." : "Your reminders and deadlines."}
      >
        <Button onClick={() => edit("new")}>
          <Plus /> Add task
        </Button>
      </SectionHeader>
      <Switch active={calendar} change={view} />
      <div className={calendar ? "calendar-list" : ""}>
        {calendar && (
          <CalendarSide dates={data.tasks.map((t) => t.due)} selected={selected} select={select} />
        )}
        <RecordTable
          name="tasks"
          rows={tasks}
          group={group}
          filters={["Overdue", "Due today", "Upcoming", "Completed"]}
          columns={[
            {
              title: "Task",
              value: (t) => t.title,
              render: (t) => (
                <div className="task-row">
                  <input
                    type="checkbox"
                    aria-label={"Complete " + t.title}
                    key={t.updated_at}
                    defaultChecked={t.completed}
                    disabled={busy}
                    onChange={async (e) => {
                      const checkbox = e.currentTarget
                      if (
                        !(await save({ table: "tasks", action: "toggle", id: t.id, version: t.updated_at }))
                      )
                        checkbox.checked = t.completed
                    }}
                  />
                  <div>
                    <button
                      className={"record-link" + (t.completed ? " line-through" : "")}
                      onClick={() => edit(t.id)}
                    >
                      {t.title}
                    </button>{" "}
                    <Sample demo={t.demo} />
                    <small>{t.kind}</small>
                  </div>
                </div>
              ),
            },
            {
              title: "Linked to",
              value: (t) =>
                [clientName(t.client_id), propertyTitle(t.property_id)].filter(Boolean).join(" · "),
            },
            { title: "Priority", value: (t) => t.priority, render: (t) => <Badge value={t.priority} /> },
            {
              title: "Due",
              value: (t) => t.due,
              render: (t) => (
                <>
                  {prettyDate(t.due)}
                  <small>
                    <Badge value={group(t)} />
                  </small>
                </>
              ),
            },
          ]}
          action={(t) => (
            <button title="Edit task" onClick={() => edit(t.id)}>
              <Pencil />
            </button>
          )}
        />
      </div>
      {followups.length > 0 && (
        <Panel title="Client follow-ups due" className="mt-5">
          {followups.map((v) => (
            <Link href={"/admin/" + v.link + "?open=" + v.id} className="alert-row" key={v.id}>
              {v.name} <Sample demo={v.demo} />
              <span>{prettyDate(v.follow_up)}</span>
            </Link>
          ))}
        </Panel>
      )}
      <Modal title={current ? "Edit task" : "Add task"} open={!!id} wide onClose={() => edit("")}>
        <TaskEditor item={current} day={selected} key={id} close={() => edit("")} />
      </Modal>
    </>
  )
}
