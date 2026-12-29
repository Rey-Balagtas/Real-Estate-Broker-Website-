import { inquiryReference } from "../utils"
import { Resend } from "resend"
import { origin, required, emailEnabled } from "./env"
import { transact } from "./database"
import { update } from "./sql"
import type { receive } from "./requests"

export async function notifyBroker(details: Awaited<ReturnType<typeof receive>>) {
  if (!emailEnabled()) return "Not configured"
  let delivery = "Failed"
  try {
    const resend = new Resend(required("RESEND_API_KEY"))
    const { data, error } = await resend.emails.send(
      {
        from: required("RESEND_FROM"),
        to: required("NOTIFY_EMAIL"),
        subject: "New " + details.source.toLowerCase(),
        text: [
          "You have a new " + details.source.toLowerCase() + ".",
          "Reference " + inquiryReference(details.id),
          details.property_label,
          details.booking ? details.booking.day + " " + details.booking.slot + " PHT" : "",
          "Review it securely at " + origin() + "/admin/leads?open=" + details.leadId,
        ]
          .filter(Boolean)
          .join("\n\n"),
      },
      { idempotencyKey: details.id },
    )
    if (data?.id && !error) delivery = "Accepted by Resend"
  } catch {
    delivery = "Failed"
  }
  try {
    await transact((db) => update(db, "inquiries", details.id, { delivery }))
  } catch {
    console.error("Failed to record notification status")
  }
  return delivery
}
