"use client"

import * as React from "react"
import { resolveMediaUrl } from "@/lib/api/client"
import { cn } from "@/lib/utils"

const referencePhotos: Record<string, string> = {
  "special tibs": "tibs",
  "beef burger": "burger",
  "chicken pizza": "pizza",
  firfir: "firfir",
  macchiato: "coffee",
  "fresh juice": "juice",
}

type MenuItemImageProps = {
  src?: string | null
  alt: string
  className?: string
  imgClassName?: string
  fallbackClassName?: string
}

export function MenuItemImage({
  src,
  alt,
  className,
  imgClassName,
  fallbackClassName,
}: MenuItemImageProps) {
  const resolved = resolveMediaUrl(src)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    setFailed(false)
  }, [resolved])

  const photo = referencePhotos[alt.trim().toLowerCase()]
  const source =
    resolved && !failed ? resolved : photo ? "/dishes/" + photo + ".jpg" : null
  return (
    <div className={cn("relative overflow-hidden bg-[#EFF5FC]", className)}>
      {source ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={source}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className={cn("size-full object-cover", imgClassName)}
        />
      ) : (
        <div
          className={cn(
            "flex size-full items-center justify-center bg-gradient-to-br from-[#082B60]/10 to-[#FF7900]/15 text-xs font-medium text-[#082B60]/60",
            fallbackClassName
          )}
          aria-hidden
        >
          {alt.slice(0, 1).toUpperCase()}
        </div>
      )}
    </div>
  )
}
