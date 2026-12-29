"use client"
import * as Dialog from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"
export function Modal({
  title,
  description,
  open,
  onClose,
  children,
  wide = false,
  className,
}: {
  title: string
  description?: string
  open: boolean
  onClose: () => void
  children: React.ReactNode
  wide?: boolean
  className?: string
}) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content aria-describedby={undefined} className={cn("modal", wide && "modal-wide", className)}>
          <div className="modal-title">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="round" aria-label="Close dialog">
              <X size={19} />
            </Dialog.Close>
          </div>
          {description && <Dialog.Description className="muted mb-5">{description}</Dialog.Description>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
