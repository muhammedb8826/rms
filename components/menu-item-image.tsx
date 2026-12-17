"use client"

import * as React from "react"
import { resolveMediaUrl } from "@/lib/api/client"
import { cn } from "@/lib/utils"

// Image positions in the supplied 1672 x 941 desktop design.
const referencePhotos = new Map<string, [number, number]>([
  ["special tibs", [18.9, 47.4]],
  ["beef burger", [39.5, 47.4]],
  ["chicken pizza", [60.1, 47.4]],
  ["firfir", [18.9, 84.6]],
  ["macchiato", [39.5, 84.6]],
  ["fresh juice", [60.1, 84.6]],
])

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

  const showImage = Boolean(resolved) && !failed

  const position = referencePhotos.get(alt.trim().toLowerCase())
  if (!showImage && position) {
    const [x, y] = position
    const lowerRow = y > 50
    return (
      <div role="img" aria-label={alt} className={cn("menu-reference relative overflow-hidden", className)}>
        <span style={{
          backgroundPosition: `${x}% ${y}%`,
          ...(lowerRow && {
            width: "max(100cqw, 165cqh)",
            aspectRatio: "266 / 162",
            backgroundSize: "628.57% auto",
          }),
        }} />
      </div>
    )
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-[#EFF5FC]",
        className
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolved!}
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
