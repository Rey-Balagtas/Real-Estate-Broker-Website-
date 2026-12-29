import Link from "next/link"
import type { Content } from "@/lib/domain"
import { Photo } from "./ui/media"
import { isEmpty } from "@/lib/utils"
export function Mark() {
  return (
    <svg
      width="48"
      height="49"
      className="brand-mark"
      viewBox="0 0 52 54"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="miter"
      aria-hidden
    >
      <path d="M2 47 26 4l24 43H39L26 23 13 47H2Z" />
      <path d="m8 47 18-33 18 33M18 37h16M21 32h10M16 42h20" />
    </svg>
  )
}
export function Brand({ content: c }: { content: Content }) {
  const words = (isEmpty(c.business) ? "Your Realty" : c.business).trim().split(/\s+/)
  return (
    <Link href="/" className="brand" aria-label={c.logo ? c.business + " home" : undefined}>
      {c.logo ? (
        <span className="brand-image">
          <Photo src={c.logo} alt={c.business} sizes="200px" fit="contain" />
        </span>
      ) : (
        <>
          <Mark />
          <span className="brand-type">
            <span>{words[0]}</span> {words.length > 1 && <small>{words.slice(1).join(" ")}</small>}
          </span>
        </>
      )}
    </Link>
  )
}
