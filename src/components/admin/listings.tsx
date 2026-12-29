"use client"
import { useState } from "react"
import Link from "next/link"
import {
  Archive,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Pencil,
  Plus,
  Printer,
  Star,
  Trash2,
} from "lucide-react"
import { statuses, furnishings, propertyTypes, purposes, completions, type Listing } from "@/lib/domain"
import { labelOf, money, place } from "@/lib/utils"
import { Button } from "../ui/button"
import { Photo } from "../ui/media"
import { Modal } from "../ui/modal"
import { useAdmin, type Change } from "./context"
import { Assets, EditorActions, Group, PinPicker, SampleNotice, useFields } from "./fields"
import { RecordTable } from "./table"
import { Badge, Sample, SectionHeader } from "./workspace"

function ListingEditor({ item, close }: { item?: Listing; close: () => void }) {
  const { data, busy, save } = useAdmin()
  const [uploads, count] = useState(0)
  const setUpload = (active: boolean) => count((n) => n + (active ? 1 : -1))
  const {
    values: v,
    set,
    field: f,
    patch,
  } = useFields(
    item ?? {
      title: "",
      reference: "",
      price: 0,
      type: propertyTypes[0],
      purpose: purposes[0],
      completion: completions[0],
      description: "",
      status: statuses[0],
      furnishing: furnishings[0],
      published: false,
      featured: false,
      province: "",
      city: "",
      barangay: "",
      address: "",
      latitude: data.site.content.latitude,
      longitude: data.site.content.longitude,
      bedrooms: 0,
      bathrooms: 0,
      parking: 0,
      floor_area: 0,
      lot_area: 0,
      amenities: [] as string[],
      nearby: [] as string[],
      images: [] as string[],
      plans: [] as string[],
      video: "",
      tour: "",
      owner_name: "",
      owner_contact: "",
      agreement: "",
      notes: "",
    },
  )
  const number = { type: "number" as const, required: true }
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (await save({ action: "save", table: "properties", id: item?.id, version: item?.updated_at, data: v }))
      close()
  }
  return (
    <form className="editor" onSubmit={submit}>
      {item?.demo && <SampleNotice record={item} table="properties" close={close} />}
      <Group title="Listing details">
        {f("title", "Property title", { required: true, full: true })}
        {f("reference", "Reference number", {
          required: true,
          placeholder: "RE-2026-001",
          hint: "Use letters, numbers and hyphens.",
        })}
        {f("price", v.purpose === "For Rent" ? "Monthly rent (₱)" : "Asking price (₱)", {
          ...number,
          min: 1,
        })}
        {f("type", "Property type", { options: propertyTypes })}
        {f("purpose", "Listing type", { options: purposes })}
        {f("status", "Status", { options: statuses })}
        {f("completion", "Completion", { options: completions })}
        {f("description", "Description", { required: true, full: true, type: "textarea", rows: 4 })}
        {f("published", "Published on website", { type: "checkbox" })}
        {f("featured", "Featured on homepage", { type: "checkbox" })}
      </Group>
      <Group title="Size and features">
        {f("bedrooms", "Bedrooms", { ...number, step: 1 })}
        {f("bathrooms", "Bathrooms", { ...number, step: 1 })}
        {f("floor_area", "Floor area (m²)", number)}
        {f("lot_area", "Lot area (m²)", number)}
        {f("parking", "Parking spaces", { ...number, step: 1 })}
        {f("furnishing", "Furnishing", { options: furnishings })}
        {f("amenities", "Amenities", {
          full: true,
          type: "list",
          hint: "Separate with commas or new lines.",
        })}
      </Group>
      <Group title="Public location" help="Only include the address and pin that the owner agrees to share.">
        {f("province", "Province or region", { required: true })}
        {f("city", "City or municipality", { required: true })}
        {f("barangay", "Barangay", { required: true })}
        {f("address", "Building or street")}
        {f("latitude", "Latitude", { ...number, min: -90, max: 90, step: 0.000001 })}
        {f("longitude", "Longitude", { ...number, min: -180, max: 180, step: 0.000001 })}
        <PinPicker point={v} change={patch} />
        <a
          href={
            "https://www.openstreetmap.org/?mlat=" +
            v.latitude +
            "&mlon=" +
            v.longitude +
            "#map=16/" +
            v.latitude +
            "/" +
            v.longitude
          }
          target="_blank"
          rel="noopener noreferrer"
          className="plain-action span-full"
        >
          Check map pin <ExternalLink size={15} />
        </a>
        {f("nearby", "Nearby establishments", {
          full: true,
          type: "list",
          hint: "Separate with commas or new lines.",
        })}
      </Group>
      <Group title="Photos and tours">
        <Assets
          title="Property photos"
          limit={24}
          images={v.images}
          change={(urls) => set("images", urls)}
          cover
          onBusy={setUpload}
        />
        <Assets
          title="Floor plans"
          limit={8}
          images={v.plans}
          change={(urls) => set("plans", urls)}
          onBusy={setUpload}
        />
        {f("video", "Video tour URL", {
          type: "url",
          placeholder: "https://",
          hint: "YouTube and Vimeo embed automatically.",
        })}
        {f("tour", "360° tour URL", {
          type: "url",
          placeholder: "https://",
          hint: "Matterport and Kuula embed automatically.",
        })}
      </Group>
      <Group
        title="Private broker information"
        help="Visible only to the signed-in broker. Never printed on brochures."
      >
        {f("owner_name", "Owner name")}
        {f("owner_contact", "Owner contact")}
        {f("agreement", "Commission agreement", { full: true, type: "textarea" })}
        {f("notes", "Internal notes", { full: true, type: "textarea" })}
      </Group>
      <EditorActions
        record={item}
        table="properties"
        onClose={close}
        remove
        label={item ? "Save changes" : "Create listing"}
        disabled={uploads > 0 || busy}
      />
    </form>
  )
}
export function ListingManager({ openId }: { openId?: string }) {
  const { data, save, busy, confirm } = useAdmin()
  const [editing, edit] = useState<string | null>(openId || null)
  const current = data.properties.find((p) => p.id === editing)
  async function action(item: Listing, action: Change["action"]) {
    const confirmation =
      action === "delete"
        ? {
            title: "Delete property?",
            detail:
              "Delete " +
              labelOf(item) +
              " and its gallery? Existing inquiries and transactions will retain their records.",
            label: "Delete",
            danger: true,
          }
        : action === "archive"
          ? {
              title: "Archive this property?",
              detail: "This will remove " + item.title + " from the public website.",
              label: "Archive",
            }
          : action === "publish"
            ? {
                title: item.published ? "Unpublish listing?" : "Publish listing?",
                detail: labelOf(item),
                label: item.published ? "Unpublish" : "Publish",
              }
            : null
    if (confirmation && !(await confirm(confirmation))) return
    await save({ table: "properties", action, id: item.id, version: item.updated_at })
  }
  return (
    <>
      <SectionHeader
        title="Properties"
        note="Manage listings, availability, media, and private owner details."
      >
        <Button onClick={() => edit("new")}>
          <Plus /> Add property
        </Button>
      </SectionHeader>
      <RecordTable
        name="properties"
        rows={data.properties}
        filters={statuses}
        group={(row) => row.status}
        columns={[
          {
            title: "Property",
            value: (p) => labelOf(p),
            render: (p) => (
              <div className="table-listing">
                <div className="thumb">
                  <Photo src={p.images[0]} alt="" sizes="60px" />
                </div>
                <div>
                  <button className="record-link" onClick={() => edit(p.id)}>
                    {p.title}
                  </button>
                  <small>
                    {p.reference} · {place(p)} <Sample demo={p.demo} />
                  </small>
                </div>
              </div>
            ),
          },
          {
            title: "Price",
            value: (p) => p.price,
            render: (p) => (
              <>
                <strong>{money(p.price)}</strong>
                <small>{p.purpose}</small>
              </>
            ),
          },
          { title: "Status", value: (p) => p.status, render: (p) => <Badge value={p.status} /> },
          {
            title: "Visibility",
            value: (p) => (p.published ? "Published" : "Private"),
            render: (p) => (
              <button
                className="inline-icon"
                disabled={busy}
                onClick={() => action(p, "publish")}
                title={p.published ? "Unpublish" : "Publish"}
              >
                {p.published ? <Eye size={15} /> : <EyeOff size={15} />}
                {p.published ? "Published" : "Private"}
              </button>
            ),
          },
        ]}
        action={(p) => (
          <>
            <button
              disabled={busy}
              title="Toggle featured"
              aria-pressed={p.featured}
              onClick={() => action(p, "feature")}
            >
              <Star fill={p.featured ? "#c5a572" : "none"} />
            </button>
            <button title="Edit property" onClick={() => edit(p.id)}>
              <Pencil />
            </button>
            <button title="Duplicate listing" disabled={busy} onClick={() => action(p, "duplicate")}>
              <Copy />
            </button>
            <Link title="Make brochure" href={"/admin/brochures?open=" + p.id}>
              <FileText />
            </Link>
            {p.published && (
              <Link title="View property" href={"/properties/" + p.slug} target="_blank">
                <ExternalLink />
              </Link>
            )}
            {p.status !== "Archived" && (
              <button title="Archive" disabled={busy} onClick={() => action(p, "archive")}>
                <Archive />
              </button>
            )}
            <button title="Delete property" disabled={busy} onClick={() => action(p, "delete")}>
              <Trash2 />
            </button>
          </>
        )}
      />
      <Modal
        wide
        title={current ? "Edit property" : "Add property"}
        open={!!editing}
        onClose={() => edit(null)}
      >
        <ListingEditor key={editing} item={current} close={() => edit(null)} />
      </Modal>
    </>
  )
}
export function Brochures({ openId }: { openId?: string }) {
  const { data, notify } = useAdmin()
  const [id, choose] = useState(openId || data.properties[0]?.id || "")
  const [loaded, ready] = useState(false)
  const current = data.properties.find((p) => p.id === id)
  const url = "/api/brochures/" + id + "?preview=1"
  function print() {
    try {
      const frame = document.querySelector<HTMLIFrameElement>("#brochure-preview")
      if (!frame?.contentWindow) throw Error()
      frame.contentWindow.focus()
      frame.contentWindow.print()
    } catch {
      notify("Open the PDF in a new tab to print with your browser.", true)
    }
  }
  return (
    <>
      <SectionHeader title="Brochure Generator" note="Generate a branded A4 PDF from the saved listing." />
      <section className="admin-panel brochure-layout">
        <div className="stack">
          <label className="field">
            Property
            <select
              value={id}
              onChange={(e) => {
                ready(false)
                choose(e.target.value)
              }}
            >
              {data.properties.map((p) => (
                <option value={p.id} key={p.id}>
                  {labelOf(p)}
                </option>
              ))}
            </select>
          </label>
          {current && (
            <>
              <div>
                <h3>{current.title}</h3>
                <p className="muted">
                  {money(current.price)} · {place(current)}
                </p>
              </div>
              {!current.published && (
                <p className="sample-note">
                  Private draft. Its QR link will work once the listing is published.
                </p>
              )}
              <p className="note">
                Includes up to three photos, specifications, amenities, contact details, and a QR link.
                Private owner and financial details are excluded.
              </p>
              <Button asChild>
                <a href={url + "&download=1"}>
                  <Download /> Download PDF
                </a>
              </Button>
              <Button variant="outline" disabled={!loaded} onClick={print}>
                <Printer /> Print brochure
              </Button>
              <a href={url} className="text-link" target="_blank" rel="noopener noreferrer">
                Open preview <ExternalLink />
              </a>
            </>
          )}
        </div>
        {current ? (
          <iframe
            key={url}
            id="brochure-preview"
            title="Brochure preview"
            src={url + "#toolbar=0"}
            onLoad={() => ready(true)}
          />
        ) : (
          <div className="empty">Create a property to generate its first brochure.</div>
        )}
      </section>
    </>
  )
}
