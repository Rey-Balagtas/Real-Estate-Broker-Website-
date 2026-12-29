"use client"
import { useState } from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Search } from "lucide-react"
import { csvDownload } from "@/lib/browser"
import { Button } from "../ui/button"

export type Column<T> = {
  title: string
  value: (row: T) => string | number
  render?: (row: T) => React.ReactNode
}
type WithId = { id: string; demo: boolean }
type RecordTableProps<T extends WithId> = {
  rows: T[]
  columns: Column<T>[]
  name: string
  action?: (record: T) => React.ReactNode
  group?: (record: T) => string
  filters?: readonly string[]
  filterLabel?: string
  initial?: string
  toolbar?: React.ReactNode
  exportRow?: (record: T) => Record<string, unknown>
  pageSize?: number
}
export function RecordTable<T extends WithId>({
  rows,
  columns,
  name,
  action,
  group,
  filters,
  filterLabel = "All statuses",
  initial,
  toolbar,
  exportRow,
  pageSize = 12,
}: RecordTableProps<T>) {
  const [search, query] = useState("")
  const [filter, choose] = useState(filters?.includes(initial || "") ? initial : "")
  const [scope, changeScope] = useState(initial === "real" ? "Business" : "All data")
  const [sort, order] = useState({ index: -1, asc: true })
  const [page, go] = useState(0)
  const terms = search.toLowerCase().trim().split(/\s+/)
  const filtered = rows.filter((row) => {
    if (
      (filter && group && group(row) !== filter) ||
      (scope === "Business" && row.demo) ||
      (scope === "Sample" && !row.demo)
    )
      return false
    if (!search.trim()) return true
    const haystack =
      columns
        .map((col) => col.value(row))
        .join(" ")
        .toLowerCase() +
      " " +
      JSON.stringify(row).toLowerCase()
    return terms.every((term) => haystack.includes(term))
  })
  if (sort.index >= 0)
    filtered.sort((a, b) => {
      const left = columns[sort.index].value(a),
        right = columns[sort.index].value(b)
      return (
        (sort.asc ? 1 : -1) *
        (typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right), "en", { numeric: true }))
      )
    })
  const last = Math.max(0, Math.ceil(filtered.length / pageSize) - 1)
  const current = Math.min(page, last)
  function download() {
    csvDownload(
      name,
      filtered.map((row) =>
        exportRow
          ? exportRow(row)
          : {
              ...Object.fromEntries(columns.map((col) => [col.title, col.value(row)])),
              Data: row.demo ? "Sample" : "Business",
            },
      ),
    )
  }
  return (
    <section className="record-table admin-panel">
      <div className="table-tools">
        <label className="admin-search">
          <Search size={17} />
          <input
            type="search"
            placeholder={"Search " + name + "…"}
            aria-label={"Search " + name}
            value={search}
            onChange={(e) => {
              query(e.target.value)
              go(0)
            }}
          />
        </label>
        {filters && (
          <select
            className="admin-select"
            aria-label={"Filter " + name}
            value={filter}
            onChange={(e) => {
              choose(e.target.value)
              go(0)
            }}
          >
            <option value="">{filterLabel}</option>
            {filters.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
        {(rows.some((row) => row.demo) || scope !== "All data") && (
          <select
            className="admin-select"
            aria-label="Data source"
            value={scope}
            onChange={(e) => {
              changeScope(e.target.value)
              go(0)
            }}
          >
            <option>All data</option>
            <option>Business</option>
            <option>Sample</option>
          </select>
        )}
        {toolbar}
        <div className="compact-sort">
          <select
            className="admin-select"
            aria-label="Sort records by"
            value={sort.index}
            onChange={(e) => {
              order({ index: +e.target.value, asc: true })
              go(0)
            }}
          >
            <option value={-1}>Sort by</option>
            {columns.map((column, i) => (
              <option key={column.title} value={i}>
                {column.title}
              </option>
            ))}
          </select>
          <button
            disabled={sort.index < 0}
            aria-label={sort.asc ? "Sort descending" : "Sort ascending"}
            onClick={() => order({ ...sort, asc: !sort.asc })}
          >
            {sort.asc ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
          </button>
        </div>
        <Button variant="outline" size="sm" onClick={download} disabled={!filtered.length}>
          <Download /> Export CSV
        </Button>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((col, i) => {
                const Icon = i === sort.index ? (sort.asc ? ArrowUp : ArrowDown) : ArrowUpDown
                return (
                  <th
                    key={col.title}
                    aria-sort={i === sort.index ? (sort.asc ? "ascending" : "descending") : "none"}
                  >
                    <button
                      onClick={() => {
                        order({ index: i, asc: sort.index !== i || !sort.asc })
                        go(0)
                      }}
                    >
                      {col.title}
                      <Icon size={13} />
                    </button>
                  </th>
                )
              })}
              {action && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(current * pageSize, current * pageSize + pageSize).map((row) => (
              <tr key={row.id}>
                {columns.map((col) => (
                  <td data-label={col.title} key={col.title}>
                    {col.render ? col.render(row) : col.value(row) || "—"}
                  </td>
                ))}
                {action && (
                  <td>
                    <div className="row-actions">{action(row)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && (
        <div className="table-empty">
          {rows.length ? "No matches. Try another filter." : "No " + name + " yet."}
        </div>
      )}
      <div className="table-pages">
        <span>
          {filtered.length} {name}
        </span>
        {last > 0 && (
          <div>
            <button
              className="round"
              disabled={!current}
              aria-label="Previous page"
              onClick={() => go(current - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            {current + 1} / {last + 1}
            <button
              className="round"
              disabled={current >= last}
              aria-label="Next page"
              onClick={() => go(current + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
