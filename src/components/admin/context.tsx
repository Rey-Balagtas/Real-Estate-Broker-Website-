"use client"
import { createContext, useContext, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, AlertCircle, X } from "lucide-react"
import type { z } from "zod"
import type { mutationSchema } from "@/lib/validation"
import type { AdminData } from "@/lib/domain"
import { post } from "@/lib/browser"
import { Modal } from "../ui/modal"
import { Button } from "../ui/button"

export type Change = z.infer<typeof mutationSchema>
type Confirmation = { title: string; detail: string; label: string; danger?: boolean }
type Context = {
  data: AdminData
  busy: boolean
  save: (change: Change) => Promise<boolean>
  confirm: (options: Confirmation) => Promise<boolean>
  notify: (message: string, error?: boolean) => void
}
const AdminContext = createContext<Context | null>(null)
export function useAdmin() {
  const value = useContext(AdminContext)
  if (!value) throw Error("Missing broker workspace")
  return value
}
export function AdminProvider({ children, data }: { children: React.ReactNode; data: AdminData }) {
  const router = useRouter()
  const [submitting, setSubmitting] = useState(false)
  const [loading, startTransition] = useTransition()
  const [alert, setAlert] = useState<{ message: string; error: boolean } | null>(null)
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<(ok: boolean) => void>(null)
  const [dialog, open] = useState<Confirmation | null>(null)
  function notify(message: string, error = false) {
    if (timeout.current) clearTimeout(timeout.current)
    setAlert({ message, error })
    timeout.current = setTimeout(() => setAlert(null), error ? 8000 : 4200)
  }
  function confirm(options: Confirmation) {
    open(options)
    return new Promise<boolean>((resolve) => {
      pending.current = resolve
    })
  }
  function resolve(value: boolean) {
    open(null)
    pending.current?.(value)
    pending.current = null
  }
  async function save(change: Change) {
    if (submitting) return false
    setSubmitting(true)
    try {
      const result = await post<{ ok: boolean; message: string }>("/api/admin", change)
      notify(result.message)
      startTransition(() => router.refresh())
      return true
    } catch (e) {
      notify(e instanceof Error ? e.message : "Unable to save. Try again.", true)
      return false
    } finally {
      setSubmitting(false)
    }
  }
  const busy = submitting || loading
  return (
    <AdminContext.Provider value={{ data, busy, save, confirm, notify }}>
      {children}
      {alert && (
        <div className={"toast" + (alert.error ? " danger" : "")} role={alert.error ? "alert" : "status"}>
          {alert.error ? <AlertCircle /> : <CheckCircle2 />}
          <span>{alert.message}</span>
          <button aria-label="Dismiss notification" onClick={() => setAlert(null)}>
            <X size={16} />
          </button>
        </div>
      )}
      <Modal open={!!dialog} title={dialog?.title || "Confirm"} onClose={() => resolve(false)}>
        <p className="muted">{dialog?.detail}</p>
        <div className="actions justify-end mt-6">
          <Button variant="outline" onClick={() => resolve(false)}>
            Cancel
          </Button>
          <Button variant={dialog?.danger ? "danger" : "default"} onClick={() => resolve(true)}>
            {dialog?.label}
          </Button>
        </div>
      </Modal>
    </AdminContext.Provider>
  )
}
