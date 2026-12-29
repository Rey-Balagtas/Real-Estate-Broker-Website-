"use client"
import { useReady } from "../ui/use-ready"
import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  ChevronDown,
  MapPin,
  Tag,
  Search,
  KeyRound,
  type LucideIcon,
} from "lucide-react"
import { propertyTypes, type Content } from "@/lib/domain"
import { Button } from "@/components/ui/button"
import { Photo } from "@/components/ui/media"

const prices = [
  ["", "Any price"],
  ["0-5000000", "Under ₱5M"],
  ["5000000-10000000", "₱5M – ₱10M"],
  ["10000000-20000000", "₱10M – ₱20M"],
  ["20000000-40000000", "₱20M – ₱40M"],
  ["40000000-", "₱40M and up"],
]
const rents = [
  ["", "Any price"],
  ["0-30000", "Under ₱30K"],
  ["30000-60000", "₱30K – ₱60K"],
  ["60000-100000", "₱60K – ₱100K"],
  ["100000-", "₱100K and up"],
]
function Selector({
  icon: Icon,
  label,
  value,
  onChange,
  options,
}: {
  icon: LucideIcon
  label: string
  value: string
  onChange: (value: string) => void
  options: string[][]
}) {
  return (
    <label className="search-option">
      <span className="search-label">
        <Icon size={19} strokeWidth={1.8} />
        {label}
      </span>
      <span className="search-value">
        {options.find(([id]) => id === value)?.[1]}
        <ChevronDown size={16} />
      </span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Hero({ content, locations }: { content: Content; locations: string[] }) {
  const ready = useReady()
  const [{ index, target, loaded }, setSlide] = useState({ index: 0, target: 0, loaded: [0] })
  function choosePhoto(next: number) {
    setSlide((s) => ({ ...s, target: next, index: s.loaded.includes(next) ? next : s.index }))
  }
  function photoLoaded(i: number) {
    setSlide((s) =>
      s.loaded.includes(i) ? s : { ...s, loaded: [...s.loaded, i], index: s.target === i ? i : s.index },
    )
  }
  const [location, chooseLocation] = useState("")
  const [type, chooseType] = useState("")
  const [range, chooseRange] = useState("")
  const [purpose, choosePurpose] = useState("For Sale")
  const router = useRouter()
  const count = content.hero.length
  function search(e: React.FormEvent) {
    e.preventDefault()
    const [min, max] = range.split("-")
    const params = new URLSearchParams()
    for (const [k, v] of Object.entries({ location, type, purpose, min, max })) if (v) params.set(k, v)
    router.push("/properties?" + params.toString())
  }
  return (
    <section className="hero" aria-label="Property search">
      {content.hero.map((src, i) => (
        <div className={"hero-photo" + (index === i ? " visible-photo" : "")} key={src + i}>
          {(target === i || loaded.includes(i)) && (
            <Photo
              priority={i === 0}
              src={src}
              sizes="100vw"
              alt=""
              onLoad={() => photoLoaded(i)}
              onError={() => setSlide((s) => ({ ...s, target: s.index }))}
            />
          )}
        </div>
      ))}
      <div className="hero-shade" />
      <div className="wrap hero-content">
        <div className="hero-copy">
          <h1>{content.headline}</h1>
          <p>{content.intro}</p>
        </div>
        {count > 1 && (
          <div className="hero-slides" role="group" aria-busy={target !== index} aria-label="Hero photos">
            <span aria-live="polite">
              0{index + 1}
              <i>
                <b style={{ width: ((index + 1) / count) * 100 + "%" }} />
              </i>
              <span>0{count}</span>
            </span>
            <button
              className="round"
              onClick={() => choosePhoto((target + count - 1) % count)}
              aria-label="Previous hero photo"
            >
              <ArrowLeft size={20} />
            </button>
            <button
              className="round"
              onClick={() => choosePhoto((target + 1) % count)}
              aria-label="Next hero photo"
            >
              <ArrowRight size={20} />
            </button>
          </div>
        )}
        <form inert={!ready} onSubmit={search} className="hero-search">
          <Selector
            icon={MapPin}
            label="Location"
            value={location}
            onChange={chooseLocation}
            options={[["", "Any location"], ...locations.map((v) => [v, v])]}
          />
          <Selector
            icon={Building2}
            label="Property Type"
            value={type}
            onChange={chooseType}
            options={[["", "Any type"], ...propertyTypes.map((v) => [v, v])]}
          />
          <Selector
            icon={Tag}
            label="Price Range"
            value={range}
            onChange={chooseRange}
            options={purpose === "For Rent" ? rents : prices}
          />
          <Selector
            icon={KeyRound}
            label="Buy or Rent"
            value={purpose}
            onChange={(v) => {
              choosePurpose(v)
              chooseRange("")
            }}
            options={[
              ["For Sale", "Buy"],
              ["For Rent", "Rent"],
              ["", "Buy or rent"],
            ]}
          />
          <Button size="lg" type="submit">
            <Search size={20} />
            Search Properties
          </Button>
        </form>
      </div>
    </section>
  )
}
