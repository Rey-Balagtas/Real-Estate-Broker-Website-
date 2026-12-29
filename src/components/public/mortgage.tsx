"use client"
import { useReady } from "../ui/use-ready"
import { useState } from "react"
import { ChartPie, ChevronDown, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react"
import dynamic from "next/dynamic"
import { amortize, cn, money } from "@/lib/utils"
const LoanChart = dynamic(() => import("./payment-chart"), {
  ssr: false,
  loading: () => (
    <div className="chart-loading">
      <ChartPie />
    </div>
  ),
})
type Name = "price" | "down" | "rate" | "years"
export function Mortgage({ value = 6500000, compact = false }: { value?: number; compact?: boolean }) {
  const defaults = { price: String(value), down: "20", rate: "7", years: "20" }
  const ready = useReady()
  const [form, setForm] = useState(defaults)
  const [year, setYear] = useState(1)
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const fields: {
    key: Name
    label: string
    unit: string
    min: number
    max: number
    step: number
    sliderStep: number
  }[] = [
    { key: "price", label: "Property price", unit: "₱", min: 1, max: 1e12, step: 0.01, sliderStep: 50000 },
    { key: "down", label: "Down payment", unit: "%", min: 0, max: 100, step: 0.1, sliderStep: 1 },
    { key: "rate", label: "Annual interest rate", unit: "%", min: 0, max: 30, step: 0.01, sliderStep: 0.05 },
    { key: "years", label: "Loan term", unit: "years", min: 1, max: 40, step: 1, sliderStep: 1 },
  ]
  const invalid = fields.some(
    (f) =>
      form[f.key] === "" ||
      Number(form[f.key]) < f.min ||
      Number(form[f.key]) > f.max ||
      (f.key === "years" && !Number.isInteger(+form.years)),
  )
  const { payment, principal, monthly, interest, total, rows } = invalid
    ? amortize(0, 0, 0, 1)
    : amortize(+form.price, +form.down, +form.rate, +form.years)
  const segments = [
    { name: "Down payment", value: payment, fill: "#c5a572" },
    { name: "Loan principal", value: principal, fill: "#10263D" },
    { name: "Total interest", value: interest, fill: "#768da1" },
  ]
  const format = (n: number) => (invalid ? "—" : money(n, true))
  const update = (key: Name, value: string) => {
    setForm({ ...form, [key]: value })
    setYear(1)
  }
  return (
    <div className={cn("mortgage", compact && "mortgage-mini")}>
      <div className="mortgage-panels">
        <div className="mortgage-inputs" inert={!ready}>
          <div className="section-row">
            <h3>Loan details</h3>
            <button
              className="plain-action"
              onClick={() => {
                setForm(defaults)
                setYear(1)
                setSelected(null)
              }}
            >
              <RotateCcw size={15} /> Reset
            </button>
          </div>
          {fields.map(({ key, label, unit, min, max, step, sliderStep }) => (
            <div className="loan-input" key={key}>
              <label>
                <span>{label}</span>
                <span className="loan-value">
                  {key === "price" && unit}
                  <input
                    type="number"
                    min={min}
                    max={max}
                    step={step}
                    aria-label={label}
                    value={form[key]}
                    onChange={(e) => update(key, e.target.value)}
                  />
                  {key !== "price" && unit}
                </span>
              </label>
              <input
                aria-label={label + " slider"}
                type="range"
                min={key === "price" ? 50000 : min}
                max={key === "price" ? Math.max(value * 2, 50000000, +form.price) : max}
                step={sliderStep}
                value={+form[key]}
                onChange={(e) => update(key, e.target.value)}
              />
            </div>
          ))}
          {invalid && (
            <p role="alert" className="error-text">
              Enter a price above zero, 0–100% down, 0–30% interest, and 1–40 whole years.
            </p>
          )}
        </div>
        <div className="mortgage-results">
          <div className="payment-total" aria-live="polite">
            <span>Estimated monthly payment</span>
            <strong>{format(monthly)}</strong>
          </div>
          <div className="breakdown">
            <LoanChart data={segments} selected={selected} select={setSelected} />
            <div className="breakdown-key">
              {segments.map(({ name, value, fill }, i) => (
                <button
                  key={name}
                  aria-pressed={selected === i}
                  onClick={() => setSelected(selected === i ? null : i)}
                >
                  <span>
                    <i style={{ background: fill }} />
                    {name}
                  </span>{" "}
                  <b>{format(value)}</b>
                </button>
              ))}
            </div>
          </div>
          <div className="loan-total">
            <span>Total loan payments</span>
            <strong>{format(total)}</strong>
          </div>
          <div className="loan-total">
            <span>Including down payment</span>
            <strong>{format(total + payment)}</strong>
          </div>
        </div>
      </div>
      <p className="note">
        This is a fixed-rate estimate in Philippine pesos. Actual lender terms may vary. Fees, insurance, and
        taxes are excluded.
      </p>
      <button className="schedule-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        Amortization schedule <ChevronDown size={20} />
      </button>
      {open && !invalid && (
        <div className="repayments">
          <div className="section-row">
            <strong>
              Year {year} of {form.years}
            </strong>
            <div className="actions">
              <button
                className="round"
                disabled={year <= 1}
                aria-label="Previous year"
                onClick={() => setYear(year - 1)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                className="round"
                disabled={year >= +form.years}
                aria-label="Next year"
                onClick={() => setYear(year + 1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <div className="table-frame">
            <table>
              <thead>
                <tr>
                  {["Month", "Payment", "Principal", "Interest", "Balance"].map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice((year - 1) * 12, year * 12).map((row) => (
                  <tr key={row.month}>
                    <td>{row.month}</td>
                    <td>{format(row.payment)}</td>
                    <td>{format(row.principal)}</td>
                    <td>{format(row.interest)}</td>
                    <td>{format(row.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
