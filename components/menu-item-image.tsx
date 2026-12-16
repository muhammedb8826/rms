"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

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
  const [failed, setFailed] = React.useState(false)
  const showImage = Boolean(src) && !failed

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
          src={src!}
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
