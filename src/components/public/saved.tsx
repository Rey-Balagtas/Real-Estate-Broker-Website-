"use client"
import { useSyncExternalStore } from "react"
import { Heart, Scale } from "lucide-react"
function listen(cb: () => void) {
  window.addEventListener("storage", cb)
  window.addEventListener("broker-saved", cb)
  return () => {
    window.removeEventListener("storage", cb)
    window.removeEventListener("broker-saved", cb)
  }
}
function snapshot(key: string) {
  try {
    return localStorage.getItem("broker:" + key) || "[]"
  } catch {
    return "[]"
  }
}
export function useSaved(key: "favorites" | "compare") {
  const raw = useSyncExternalStore(
    listen,
    () => snapshot(key),
    () => "[]",
  )
  let ids: string[] = []
  try {
    const values = JSON.parse(raw)
    if (Array.isArray(values)) ids = values.filter((v) => typeof v === "string")
  } catch {}
  function save(values: string[]) {
    try {
      localStorage.setItem("broker:" + key, JSON.stringify(values))
      window.dispatchEvent(new Event("broker-saved"))
    } catch {
      window.alert("Please enable browser storage to save properties on this device.")
    }
  }
  function toggle(id: string) {
    if (ids.includes(id)) save(ids.filter((v) => v !== id))
    else if (key === "compare" && ids.length >= 4)
      window.alert("You can compare four properties. Remove one to add another.")
    else save([...ids, id])
  }
  return { ids, toggle, clear: () => save([]) }
}
export function SaveButton({ id, label = false }: { id: string; label?: boolean }) {
  const { ids, toggle } = useSaved("favorites"),
    active = ids.includes(id)
  return (
    <button
      type="button"
      onClick={() => toggle(id)}
      className={label ? "plain-action" : "save-btn round"}
      aria-label={active ? "Remove from favorites" : "Save to favorites"}
      aria-pressed={active}
    >
      <Heart size={19} fill={active ? "currentColor" : "none"} />
      {label && (active ? "Saved" : "Save")}
    </button>
  )
}
export function CompareButton({ id }: { id: string }) {
  const { ids, toggle } = useSaved("compare"),
    active = ids.includes(id)
  return (
    <button type="button" className="plain-action" aria-pressed={active} onClick={() => toggle(id)}>
      <Scale size={17} />
      {active ? "Added" : "Compare"}
    </button>
  )
}
