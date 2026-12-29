"use client"
import { useState } from "react"
import { Download, Pencil, Plus } from "lucide-react"
import type { Commission } from "@/lib/domain"
import { commissionFor, labelOf, manilaDay, money, prettyDate } from "@/lib/utils"
import { commissionTotals } from "@/lib/reports"
import { csvDownload } from "@/lib/browser"
import { Button } from "../ui/button"
import { Modal } from "../ui/modal"
import { useAdmin } from "./context"
import { EditorActions, Group, useFields, useLinked } from "./fields"
import { RecordTable } from "./table"
import { Badge, Panel, Sample, SectionHeader } from "./workspace"
import { Trend } from "./charts"

function Transaction({ item, close }: { item?: Commission; close: () => void }) {
  const { data, save } = useAdmin()
  const { propertyOptions, clientOptions } = useLinked()
  const {
    values: v,
    field: f,
    patch,
  } = useFields(
    item ?? {
      property_id: "",
      client_id: "",
      property_label: "",
      name: "",
      price: 0,
      rate: 3,
      split: 0,
      expenses: 0,
      status: "Pending",
      sold_on: manilaDay(),
      payment_due: manilaDay(),
    },
  )
  const { gross, shared, net } = commissionFor(v)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (
      await save({
        action: "save",
        table: "commissions",
        version: item?.updated_at,
        id: item?.id,
        data: { ...v, client_id: v.client_id || null, property_id: v.property_id || null },
      })
    )
      close()
  }
  return (
    <form onSubmit={submit} className="editor">
      <Group
        title="Sale"
        help="Select saved records or enter a historical sale. The names and price are retained with the transaction."
      >
        <label className="field">
          Link property
          <select
            value={v.property_id || ""}
            onChange={(e) => {
              const p = data.properties.find((p) => p.id === e.target.value)
              patch(
                p ? { property_id: p.id, property_label: labelOf(p), price: p.price } : { property_id: "" },
              )
            }}
          >
            <option value="">Unlinked</option>
            {propertyOptions.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Link client
          <select
            value={v.client_id || ""}
            onChange={(e) => {
              const c = data.clients.find((c) => c.id === e.target.value)
              patch(c ? { client_id: c.id, name: c.name } : { client_id: "" })
            }}
          >
            <option value="">Unlinked</option>
            {clientOptions.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {f("property_label", "Property sold", { required: true })}
        {f("name", "Client name", { required: true })}
        {f("price", "Selling price (₱)", { type: "number", min: 1, required: true })}
        {f("rate", "Commission (%)", { type: "number", max: 100, required: true })}
        {f("split", "Share paid to another agent (%)", { type: "number", max: 100, required: true })}
        {f("expenses", "Expenses (₱)", { type: "number", required: true })}
      </Group>
      <div className="commission-summary">
        {[
          ["Gross", gross],
          ["Agent share", shared],
          ["Net commission", net],
        ].map(([key, value]) => (
          <div key={key}>
            {key}
            <strong>{money(+value, true)}</strong>
          </div>
        ))}
      </div>
      <Group title="Payment">
        {f("sold_on", "Transaction date", { required: true, type: "date" })}
        {f("payment_due", "Expected payment date", { type: "date", required: true })}
        {f("status", "Payment status", { options: ["Pending", "Paid"] })}
      </Group>
      <EditorActions onClose={close} table="commissions" record={item} remove label="Save transaction" />
    </form>
  )
}
function exportRow(c: Commission) {
  const { gross, shared, net } = commissionFor(c)
  return {
    Property: c.property_label,
    Client: c.name,
    Price: c.price,
    "Commission %": c.rate,
    Gross: gross,
    "Agent split %": c.split,
    "Paid to agents": shared,
    Expenses: c.expenses,
    Net: net,
    Status: c.status,
    Sale: c.sold_on,
    Due: c.payment_due,
    Data: c.demo ? "Sample" : "Business",
  }
}
export function Commissions({ openId }: { openId?: string }) {
  const { data } = useAdmin()
  const linked = data.commissions.find((c) => c.id === openId)
  const [id, edit] = useState(linked?.id || "")
  const [period, select] = useState((linked?.sold_on || manilaDay()).slice(0, 4))
  const [mode, change] = useState<"year" | "month">("year")
  const [sample, choose] = useState(linked?.demo ?? (data.site.demo && data.commissions.every((c) => c.demo)))
  const records = data.commissions.filter((c) => c.demo === sample && c.sold_on.startsWith(period))
  const current = records.find((c) => c.id === id)
  const totals = commissionTotals(records)
  const today = manilaDay()
  const points = Array.from(
    {
      length:
        mode === "year" ? 12 : new Date(Number(period.slice(0, 4)), Number(period.slice(5)), 0).getDate(),
    },
    (_, i) => {
      const date = period + "-" + String(i + 1).padStart(2, "0")
      const rows = records.filter((c) => c.sold_on.startsWith(date))
      return {
        name: mode === "year" ? prettyDate(date + "-01", { month: "short" }) : String(i + 1),
        value: commissionTotals(rows).net,
      }
    },
  )
  const years = Array.from(
    new Set([manilaDay().slice(0, 4), ...data.commissions.map((c) => c.sold_on.slice(0, 4))]),
  )
    .sort()
    .reverse()
  return (
    <>
      <SectionHeader title="Commissions" note="Track sales, agent splits, expenses, and payments.">
        <Button
          variant="outline"
          disabled={!records.length}
          onClick={() => csvDownload("sales-" + period, records.map(exportRow))}
        >
          <Download />
          Report
        </Button>
        <Button
          onClick={() => {
            choose(false)
            select(manilaDay().slice(0, 4))
            change("year")
            edit("new")
          }}
        >
          <Plus /> Add sale
        </Button>
      </SectionHeader>
      <div className="period-controls">
        {data.site.demo && (
          <select
            className="admin-select"
            aria-label="Financial data source"
            value={sample ? "Sample data" : "Business records"}
            onChange={(e) => choose(e.target.value === "Sample data")}
          >
            <option>Sample data</option>
            <option>Business records</option>
          </select>
        )}
        <div className="segments">
          <button
            aria-pressed={mode === "year"}
            onClick={() => {
              change("year")
              select(period.slice(0, 4))
            }}
          >
            Yearly
          </button>
          <button
            aria-pressed={mode === "month"}
            onClick={() => {
              change("month")
              select(period.length === 7 ? period : period + today.slice(4, 7))
            }}
          >
            Monthly
          </button>
        </div>
        {mode === "year" ? (
          <select
            className="admin-select"
            aria-label="Report year"
            value={period}
            onChange={(e) => select(e.target.value)}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        ) : (
          <input
            className="admin-select"
            aria-label="Report month"
            value={period}
            type="month"
            onChange={(e) => {
              if (e.target.value) select(e.target.value)
            }}
          />
        )}
      </div>
      <div className="metrics financial">
        {[
          ["Sales volume", totals.sales],
          ["Gross commission", totals.gross],
          ["Net earned", totals.earned],
          ["Net pending", totals.pending],
        ].map(([key, value]) => (
          <div className="metric" key={key}>
            <span>{key}</span>
            <strong>{money(+value, true)}</strong>
          </div>
        ))}
      </div>
      <Panel
        title={sample ? "Sample net commissions" : "Net commissions"}
        className="mb-5"
        action={<span className="muted">{period}</span>}
      >
        <Trend points={points} label="Net commissions" currency bars />
      </Panel>
      <RecordTable
        name="transactions"
        rows={records}
        filters={["Pending", "Paid"]}
        group={(v) => v.status}
        exportRow={exportRow}
        columns={[
          {
            title: "Property sold",
            value: (c) => c.property_label,
            render: (c) => (
              <>
                <button className="record-link" onClick={() => edit(c.id)}>
                  {c.property_label}
                </button>{" "}
                <Sample demo={c.demo} />
                <small>{c.name}</small>
              </>
            ),
          },
          {
            title: "Sale",
            value: (c) => c.price,
            render: (c) => (
              <>
                {money(c.price)}
                <small>{prettyDate(c.sold_on)}</small>
              </>
            ),
          },
          {
            title: "Gross",
            value: (c) => commissionFor(c).gross,
            render: (c) => (
              <>
                {money(commissionFor(c).gross, true)}
                <small>{c.rate}% commission</small>
              </>
            ),
          },
          {
            title: "Net",
            value: (c) => commissionFor(c).net,
            render: (c) => <strong>{money(commissionFor(c).net, true)}</strong>,
          },
          {
            title: "Payment",
            value: (c) => c.status,
            render: (c) => (
              <>
                <Badge value={c.status} />
                {c.status === "Pending" && (
                  <small className={c.payment_due < today ? "error-text" : ""}>
                    Due {prettyDate(c.payment_due)}
                  </small>
                )}
              </>
            ),
          },
        ]}
        action={(c) => (
          <button title="Edit transaction" onClick={() => edit(c.id)}>
            <Pencil />
          </button>
        )}
      />
      <Modal title={current ? "Edit sale" : "Record a sale"} open={!!id} wide onClose={() => edit("")}>
        <Transaction item={current} key={id} close={() => edit("")} />
      </Modal>
    </>
  )
}
