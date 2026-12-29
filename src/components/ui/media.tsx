"use client"
import Image from "next/image"
import { uploadLoader } from "@/lib/image-widths"
import { ImageIcon } from "lucide-react"
import { cn } from "@/lib/utils"
export function Photo({
  src,
  alt,
  sizes = "(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw",
  priority = false,
  className,
  fit = "cover",
  onLoad,
  onError,
}: {
  src?: string
  alt: string
  sizes?: string
  priority?: boolean
  className?: string
  fit?: "cover" | "contain"
  onLoad?: () => void
  onError?: () => void
}) {
  if (!src)
    return (
      <div className="no-image">
        <ImageIcon size={32} />
        <span>Photo coming soon</span>
      </div>
    )
  return (
    <Image
      onLoad={onLoad}
      onError={onError}
      alt={alt}
      src={src}
      fill
      sizes={sizes}
      preload={priority}
      quality={priority ? 85 : 75}
      loader={src.startsWith("/api/media/") ? uploadLoader : undefined}
      style={{ objectFit: fit }}
      className={cn("photo", className)}
    />
  )
}
