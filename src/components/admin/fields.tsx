"use client"
import { useState } from "react"
import {
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  GripVertical,
  ImagePlus,
  LoaderCircle,
  Trash2,
  X,
} from "lucide-react"
import { acceptImages, post, smallPhoto } from "@/lib/browser"
import { cn, listText } from "@/lib/utils"
import type { Dated } from "@/lib/domain"
import { Button } from "../ui/button"
import { LocationMap, type Coordinates } from "../public/map"
import { Photo } from "../ui/media"
import { type Change, useAdmin } from "./context"

type Option = string | readonly [string, string]
type Options = {
  type?: "text" | "textarea" | "list" | "number" | "tel" | "date" | "color" | "url" | "email" | "checkbox"
  options?: readonly Option[]
  empty?: string
  required?: boolean
  full?: boolean
  min?: number
  max?: number
  step?: number
  placeholder?: string
  hint?: string
  rows?: number
  readOnly?: boolean
}
export function useFields<T extends object>(initial: T) {
  const [values, write] = useState(initial)
  function set<K extends keyof T>(key: K, value: T[K]) {
    write((old) => ({ ...old, [key]: value }))
  }
  function patch(part: Partial<T>) {
    write((old) => ({ ...old, ...part }))
  }
  function field<K extends keyof T & string>(key: K, label: string, options: Options = {}) {
    const v = values[key]
    const type = options.type || "text"
    const change = (value: unknown) => set(key, value as T[K])
    const props = {
      name: key,
      required: options.required,
      placeholder: options.placeholder,
      readOnly: options.readOnly,
    }
    const scalar = String(v ?? "")
    if (type === "checkbox")
      return (
        <label key={key} className={cn("check", options.full && "span-full")}>
          <input name={key} type="checkbox" checked={!!v} onChange={(e) => change(e.target.checked)} />
          {label}
        </label>
      )
    return (
      <label key={key} className={cn("field", options.full && "span-full")}>
        <span>
          {label}
          {options.required && (
            <span className="required" aria-hidden>
              {" "}
              *
            </span>
          )}
        </span>
        {options.options ? (
          <select {...props} value={scalar} onChange={(e) => change(e.target.value)}>
            {options.empty !== undefined && <option value="">{options.empty}</option>}
            {options.options.map((o) => {
              const [id, text] = typeof o === "string" ? [o, o] : o
              return (
                <option key={id} value={id}>
                  {text}
                </option>
              )
            })}
          </select>
        ) : type === "textarea" ? (
          <textarea
            {...props}
            value={scalar}
            rows={options.rows ?? 3}
            onChange={(e) => change(e.target.value)}
          />
        ) : type === "list" ? (
          <textarea
            {...props}
            defaultValue={Array.isArray(v) ? v.join(", ") : ""}
            rows={options.rows ?? 2}
            onChange={(e) => change(listText(e.target.value))}
          />
        ) : (
          <input
            {...props}
            type={type}
            min={type === "number" ? (options.min ?? 0) : undefined}
            max={options.max}
            step={type === "number" ? (options.step ?? 0.01) : undefined}
            value={scalar}
            onChange={(e) =>
              change(type === "number" && e.target.value !== "" ? e.target.valueAsNumber : e.target.value)
            }
          />
        )}
        {options.hint && <small className="note">{options.hint}</small>}
      </label>
    )
  }
  return { values, set, field, patch }
}
export function Group({
  title,
  help,
  children,
}: {
  title: string
  help?: string
  children: React.ReactNode
}) {
  return (
    <fieldset className="field-group">
      <legend>{title}</legend>
      {help && <p className="note mb-4">{help}</p>}
      <div className="form-grid">{children}</div>
    </fieldset>
  )
}
export function EditorActions({
  onClose,
  record,
  table,
  label = "Save changes",
  remove = false,
  disabled = false,
}: {
  onClose: () => void
  record?: Dated
  table: Change["table"]
  label?: string
  remove?: boolean
  disabled?: boolean
}) {
  const { confirm, save, busy } = useAdmin()
  async function destroy() {
    if (
      record &&
      (await confirm({
        title: "Delete this record?",
        detail: "This action is permanent. Linked history will remain where applicable.",
        label: "Delete",
        danger: true,
      }))
    ) {
      if (await save({ action: "delete", table, id: record.id, version: record.updated_at })) onClose()
    }
  }
  return (
    <div className="editor-actions">
      {remove && record && (
        <button type="button" className="delete-link" disabled={busy} onClick={destroy}>
          <Trash2 size={16} />
          Delete
        </button>
      )}
      <Button type="button" variant="outline" onClick={onClose}>
        Cancel
      </Button>
      <Button disabled={busy || disabled} type="submit">
        {busy ? <LoaderCircle className="animate-spin" /> : <Check />}
        {label}
      </Button>
    </div>
  )
}
export function SampleNotice({
  record,
  table,
  close,
}: {
  record: Dated
  table: "properties" | "testimonials"
  close: () => void
}) {
  const { confirm, save } = useAdmin()
  if (!record.demo) return null
  async function keep() {
    if (
      await confirm({
        title: "Keep this as a verified record?",
        detail:
          "First save your replacements for the sample text and images. Only continue if all the saved details are accurate and you have permission to publish them. This removes the sample label.",
        label: "Keep verified record",
      })
    ) {
      if (await save({ table, action: "convert", id: record.id, version: record.updated_at })) close()
    }
  }
  return (
    <div className="sample-note">
      This sample will be removed during cleanup.{" "}
      <button type="button" onClick={keep}>
        Keep saved record as verified
      </button>
    </div>
  )
}
export function Assets({
  title,
  images,
  change,
  limit = 1,
  cover = false,
  onBusy,
}: {
  title: string
  images: string[]
  change: (urls: string[]) => void
  limit?: number
  cover?: boolean
  onBusy?: (busy: boolean) => void
}) {
  const { notify } = useAdmin()
  const [busy, working] = useState(false)
  const [drag, dragging] = useState<number | null>(null)
  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || [])
    e.target.value = ""
    if (!files.length) return
    if (files.length + (limit === 1 ? 0 : images.length) > limit) {
      notify("Choose at most " + limit + " images in total.", true)
      return
    }
    working(true)
    onBusy?.(true)
    const next = limit === 1 ? [] : images.slice()
    try {
      for (const file of files) {
        const form = new FormData()
        form.append("file", await smallPhoto(file, 2400, 0.9))
        const result = await post<{ url: string }>("/api/admin/upload", form)
        next.push(result.url)
      }
      change(next)
    } catch (e) {
      const successful = next.length - (limit === 1 ? 0 : images.length)
      if (successful > 0) change(next)
      const retry = files[successful]?.name
      notify(
        (retry ? retry + " could not be added. " : "") + (e instanceof Error ? e.message : "Upload failed."),
        true,
      )
    } finally {
      working(false)
      onBusy?.(false)
    }
  }
  function move(from: number, to: number) {
    if (to < 0 || to >= images.length || from === to) return
    const next = images.slice()
    next.splice(to, 0, ...next.splice(from, 1))
    change(next)
  }
  return (
    <div className="asset-picker span-full">
      <div className="asset-top">
        <strong>{title}</strong>
        <label className="upload-button">
          {busy ? <LoaderCircle className="animate-spin" size={15} /> : <ImagePlus size={16} />}
          {busy ? "Uploading…" : images.length && limit === 1 ? "Replace" : "Upload"}
          <input
            aria-label={"Upload " + title}
            className="sr-only"
            type="file"
            accept={acceptImages}
            multiple={limit > 1}
            disabled={busy || (limit > 1 && images.length >= limit)}
            onChange={upload}
          />
        </label>
      </div>
      {!!images.length && (
        <div className="image-sort">
          {images.map((src, index) => (
            <div
              key={src + index}
              className={cn("sort-item", drag === index && "dragging")}
              draggable={!busy && images.length > 1}
              onDragStart={(e) => {
                dragging(index)
                e.dataTransfer.setData("text/plain", String(index))
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (drag !== null) move(drag, index)
                dragging(null)
              }}
              onDragEnd={() => dragging(null)}
            >
              <div className="sort-image">
                <Photo src={src} alt={title + " " + (index + 1)} sizes="155px" />
                {limit > 1 && <GripVertical size={17} />}
                <button
                  type="button"
                  aria-label={"Remove image " + (index + 1)}
                  disabled={busy}
                  onClick={() => change(images.filter((_, i) => i !== index))}
                >
                  <X size={14} />
                </button>
              </div>
              {limit > 1 && (
                <div className="sort-tools">
                  <button
                    type="button"
                    aria-label="Move image left"
                    disabled={!index || busy}
                    onClick={() => move(index, index - 1)}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  {cover ? (
                    <button type="button" disabled={!index || busy} onClick={() => move(index, 0)}>
                      {index ? "Set cover" : "Cover"}
                    </button>
                  ) : (
                    <span>{index + 1}</span>
                  )}
                  <button
                    type="button"
                    aria-label="Move image right"
                    disabled={index === images.length - 1 || busy}
                    onClick={() => move(index, index + 1)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <small className="note">
        {limit > 1 ? "Drag or use the arrows to arrange up to " + limit + " images. " : ""}JPEG, PNG or WebP.
      </small>
    </div>
  )
}
export function PinPicker({ point, change }: { point: Coordinates; change: (point: Coordinates) => void }) {
  const [initial, open] = useState<Coordinates | null>(null)
  const lat = point.latitude,
    lng = point.longitude
  const valid = Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180
  return (
    <div className="span-full pin-picker">
      <button
        type="button"
        className="plain-action"
        aria-expanded={!!initial}
        onClick={() =>
          open(
            initial
              ? null
              : valid
                ? { latitude: lat, longitude: lng }
                : { latitude: 14.5547, longitude: 121.0244 },
          )
        }
      >
        <MapPin size={16} />
        {initial ? "Close map" : "Choose pin on map"}
      </button>
      {initial && (
        <>
          <p className="note">
            Click the map or drag the pin to update the coordinates. You can also enter the numbers above.
          </p>
          <LocationMap
            places={[{ ...initial, title: "Map pin" }]}
            label="Choose a location"
            selection={valid ? point : undefined}
            onPick={change}
          />
        </>
      )}
    </div>
  )
}
export function useLinked() {
  const { data } = useAdmin()
  return {
    propertyOptions: data.properties.map((p) => [p.id, p.title + " · " + p.reference] as const),
    clientOptions: data.clients.map((c) => [c.id, c.name] as const),
    propertyTitle: (id: string | null) => data.properties.find((p) => p.id === id)?.title || "",
    clientName: (id: string | null) => data.clients.find((c) => c.id === id)?.name || "",
  }
}
