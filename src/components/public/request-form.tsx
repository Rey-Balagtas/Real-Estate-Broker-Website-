"use client"
import { useReady } from "../ui/use-ready"
import { useRef, useState } from "react"
import { useForm } from "react-hook-form"
import Link from "next/link"
import { CircleCheck, LoaderCircle, ArrowRight } from "lucide-react"
import { type RequestData, requestSchema } from "@/lib/validation"
import { type Matching, propertyTypes, contactMethods } from "@/lib/domain"
import { acceptImages, smallPhoto, post } from "@/lib/browser"
import { clockTime, prettyDate } from "@/lib/utils"
import { Button } from "../ui/button"
import { visitorId } from "./analytics"

type FormFields = {
  name: string
  email: string
  phone: string
  message: string
  consent: boolean
  company_website: string
  seller: NonNullable<RequestData["seller"]>
}
type Receipt = { reference: string; delivery: string; property: string; duplicate?: boolean }
type Props = {
  action: RequestData["action"]
  property?: string
  booking?: RequestData["booking"]
  match?: Matching
  onConflict?: () => void
  onSuccess?: () => void
  demo?: boolean
}
const submitLabels = {
  contact: "Send message",
  inquiry: "Send inquiry",
  seller: "Submit for review",
  booking: "Request appointment",
  match: "Send my preferences",
}
export function RequestForm({ action, property, booking, match, onConflict, onSuccess, demo }: Props) {
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<FormFields>()
  const ready = useReady()
  const key = useRef<string | undefined>(undefined)
  const [photos, upload] = useState<File[]>([])
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [error, setError] = useState("")
  const isSeller = action === "seller",
    isBooking = action === "booking"
  async function submit(values: FormFields) {
    setError("")
    try {
      key.current ??= crypto.randomUUID?.()
      const check = requestSchema.safeParse({
        submission_key: key.current,
        ...values,
        action,
        property_id: property || null,
        match,
        booking,
        visitor: visitorId(),
      })
      if (!check.success) throw Error(check.error.issues[0].message)
      let payload: RequestData | FormData = check.data
      if (photos.length) {
        if (photos.length > 5) throw Error("You can attach up to five photos.")
        const data = new FormData()
        data.set("payload", JSON.stringify(payload))
        let size = 0
        for (const file of photos) {
          let compressed = await smallPhoto(file, 1450, 0.81)
          if (compressed.size > 765000) compressed = await smallPhoto(file, 1050, 0.72)
          size += compressed.size
          data.append("photos", compressed)
        }
        if (size > 4000000) throw Error("These photos are too large. Please use fewer photos.")
        payload = data
      }
      const result = await post<Receipt>("/api/requests", payload)
      setReceipt(result)
      onSuccess?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.")
      if (isBooking) onConflict?.()
    }
  }
  if (receipt)
    return (
      <div className="request-success" role="status" tabIndex={-1}>
        <CircleCheck size={42} />
        <h3>
          {isBooking
            ? "Viewing or consultation requested"
            : isSeller
              ? "Submitted for private review"
              : "Your request is saved"}
        </h3>
        <p>
          Reference <strong>{receipt.reference}</strong>
        </p>
        {receipt.property && <p>{receipt.property}</p>}
        {booking && (
          <p>
            {booking.kind} on{" "}
            <strong>
              {prettyDate(booking.day)} at {clockTime(booking.slot)} PHT
            </strong>
            . The time is held pending broker approval.
          </p>
        )}
        {isSeller && (
          <p>Your property and photos remain private. This submission does not create a public listing.</p>
        )}
        {receipt.duplicate && (
          <p className="note">Your earlier request was already saved. This is the original reference.</p>
        )}
        {receipt.delivery === "Pending" && (
          <p className="note">Your request is saved. The broker’s email notification is pending.</p>
        )}
        {receipt.delivery === "Not configured" && (
          <p className="note">Saved in the broker dashboard. Email notifications are not configured.</p>
        )}
        {receipt.delivery === "Failed" && (
          <p className="note">Your information is saved. The email notification failed.</p>
        )}
        {receipt.delivery === "Accepted by Resend" && (
          <p className="note">The broker’s email notification was accepted for sending.</p>
        )}
        <Link className="text-link" href="/properties">
          Explore properties <ArrowRight />
        </Link>
      </div>
    )
  return (
    <form
      method="post"
      action="/api/requests"
      inert={!ready}
      className="form-grid request-form"
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      {demo && <p className="span-full note">Demo mode. Use test information only. Submissions are saved.</p>}
      <label className="field span-full">
        {isSeller ? "Owner name" : "Full name"}
        <input
          {...register("name")}
          placeholder="Juan dela Cruz"
          autoComplete="name"
          minLength={2}
          maxLength={180}
          required
        />
      </label>
      <label className="field">
        Contact number
        <input
          {...register("phone")}
          type="tel"
          autoComplete="tel"
          placeholder="+63 9XX XXX XXXX"
          maxLength={30}
          required
        />
      </label>
      <label className="field">
        Email address
        <input
          {...register("email")}
          type="email"
          placeholder="name@example.com"
          autoComplete="email"
          maxLength={254}
          required
        />
      </label>
      {isSeller && (
        <>
          <label className="field">
            Property type
            <select {...register("seller.type")} required>
              <option value="">Select type</option>
              {propertyTypes.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Location
            <input {...register("seller.location")} required placeholder="Barangay, city, province" />
          </label>
          <label className="field">
            Lot area (m²)
            <input
              {...register("seller.lot_area", { valueAsNumber: true })}
              type="number"
              min="0"
              step=".01"
              required
              placeholder="0 if not applicable"
            />
          </label>
          <label className="field">
            Floor area (m²)
            <input
              {...register("seller.floor_area", { valueAsNumber: true })}
              type="number"
              min="0"
              step=".01"
              required
              placeholder="0 if not applicable"
            />
          </label>
          <label className="field">
            Expected selling price (₱)
            <input
              {...register("seller.expected_price", { valueAsNumber: true })}
              type="number"
              min="1"
              step=".01"
              required
            />
          </label>
          <label className="field">
            Preferred contact method
            <select {...register("seller.contact_method")}>
              {contactMethods.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="field span-full">
            Property description
            <textarea
              {...register("seller.description")}
              rows={4}
              minLength={5}
              maxLength={5000}
              required
              placeholder="Condition, access, improvements and anything else we should know"
            />
          </label>
          <label className="field span-full">
            Property photos (optional)
            <input
              type="file"
              multiple
              accept={acceptImages}
              onChange={(e) => upload(Array.from(e.target.files || []))}
            />
            <span className="note">
              Up to five photos, JPEG, PNG or WebP. Please omit IDs and private documents.
            </span>
          </label>
        </>
      )}
      {!isSeller && (
        <label className="field span-full">
          {isBooking || match ? "Additional notes (optional)" : "Message"}
          <textarea
            {...register("message")}
            rows={3}
            maxLength={5000}
            placeholder={property ? "What would you like to know about this property?" : "How can I help?"}
            required={!booking && !match}
          />
        </label>
      )}
      <label className="form-trap" aria-hidden>
        Company website
        <input {...register("company_website")} tabIndex={-1} autoComplete="off" />
      </label>
      <label className="check span-full">
        <input type="checkbox" {...register("consent")} required />
        <span>
          I agree to the{" "}
          <Link target="_blank" href="/privacy">
            privacy policy
          </Link>{" "}
          and to being contacted about this request.
        </span>
      </label>
      {error && (
        <p role="alert" className="feedback error span-full">
          {error}
        </p>
      )}
      <Button className="span-full" type="submit" disabled={isSubmitting || (isBooking && !booking)}>
        {isSubmitting ? (
          <>
            <LoaderCircle className="animate-spin" />
            Saving…
          </>
        ) : (
          <>
            {submitLabels[action]}
            <ArrowRight />
          </>
        )}
      </Button>
    </form>
  )
}
