"use client"

import * as React from "react"
import { ImageIcon, LibraryIcon, LinkIcon, UploadIcon, XIcon } from "lucide-react"
import { toast } from "sonner"

import { MenuItemImage } from "@/components/menu-item-image"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { MediaAsset } from "@/lib/api/types"
import { cn } from "@/lib/utils"

type MediaImageFieldProps = {
  value: string
  onChange: (url: string) => void
  alt?: string
  className?: string
  label?: string
}

export function MediaImageField({
  value,
  onChange,
  alt = "Image",
  className,
  label = "Image",
}: MediaImageFieldProps) {
  const { withAuth } = useApi()
  const [libraryOpen, setLibraryOpen] = React.useState(false)
  const [urlDraft, setUrlDraft] = React.useState(value)
  const [tab, setTab] = React.useState("library")
  const [assets, setAssets] = React.useState<MediaAsset[]>([])
  const [search, setSearch] = React.useState("")
  const [loading, setLoading] = React.useState(false)
  const [uploading, setUploading] = React.useState(false)
  const fileRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    setUrlDraft(value)
  }, [value])

  const loadLibrary = React.useCallback(async () => {
    setLoading(true)
    try {
      const data = await withAuth((token) =>
        api.media.list(token, { search: search.trim() || undefined, limit: 60 })
      )
      setAssets(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load media")
    } finally {
      setLoading(false)
    }
  }, [search, withAuth])

  React.useEffect(() => {
    if (!libraryOpen) return
    void loadLibrary()
  }, [libraryOpen, loadLibrary])

  async function handleUpload(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file")
      return
    }
    setUploading(true)
    try {
      const asset = await withAuth((token) => api.media.upload(token, file))
      onChange(asset.url)
      setLibraryOpen(false)
      toast.success("Image uploaded")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed")
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-foreground">{label}</span>
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-muted-foreground"
            onClick={() => onChange("")}
          >
            <XIcon className="size-3.5" />
            Clear
          </Button>
        ) : null}
      </div>

      {value.trim() ? (
        <MenuItemImage
          src={value.trim()}
          alt={alt}
          className="aspect-video w-full rounded-lg border border-border"
        />
      ) : (
        <div className="flex aspect-video w-full items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 text-muted-foreground">
          <div className="flex flex-col items-center gap-1 text-xs">
            <ImageIcon className="size-5 opacity-60" />
            No image selected
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setTab("upload")
            setLibraryOpen(true)
          }}
        >
          <UploadIcon className="size-3.5" />
          Upload
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setTab("library")
            setLibraryOpen(true)
          }}
        >
          <LibraryIcon className="size-3.5" />
          Library
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setTab("url")
            setLibraryOpen(true)
          }}
        >
          <LinkIcon className="size-3.5" />
          URL
        </Button>
      </div>

      <Dialog open={libraryOpen} onOpenChange={setLibraryOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Choose image</DialogTitle>
            <DialogDescription>
              Upload a new photo, pick from the media library, or paste an external URL.
            </DialogDescription>
          </DialogHeader>

          <Tabs
            value={tab}
            onValueChange={(v: string | null) => {
              if (v) setTab(v)
            }}
            className="gap-3"
          >
            <TabsList variant="line" className="w-full justify-start border-b bg-transparent p-0">
              <TabsTrigger value="library" className="rounded-none data-active:after:bg-[#FF7900]">
                Library
              </TabsTrigger>
              <TabsTrigger value="upload" className="rounded-none data-active:after:bg-[#FF7900]">
                Upload
              </TabsTrigger>
              <TabsTrigger value="url" className="rounded-none data-active:after:bg-[#FF7900]">
                URL
              </TabsTrigger>
            </TabsList>

            <TabsContent value="library" className="space-y-3">
              <Input
                placeholder="Search media…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {loading ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
              ) : assets.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No media yet. Upload an image to get started.
                </p>
              ) : (
                <div className="grid max-h-[360px] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                  {assets.map((asset) => {
                    const selected = value === asset.url
                    return (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => {
                          onChange(asset.url)
                          setLibraryOpen(false)
                        }}
                        className={cn(
                          "overflow-hidden rounded-lg border text-left transition-colors",
                          selected
                            ? "border-[#FF7900] ring-2 ring-[#FF7900]/30"
                            : "border-border hover:border-[#082B60]/40"
                        )}
                      >
                        <MenuItemImage
                          src={asset.url}
                          alt={asset.originalName}
                          className="aspect-square w-full"
                        />
                        <p className="truncate px-1.5 py-1 text-[11px] text-muted-foreground">
                          {asset.originalName}
                        </p>
                      </button>
                    )
                  })}
                </div>
              )}
            </TabsContent>

            <TabsContent value="upload" className="space-y-3">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => void handleUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 px-4 py-10 text-sm text-muted-foreground transition-colors hover:border-[#FF7900]/50 hover:bg-[#FF7900]/5 disabled:opacity-50"
              >
                <UploadIcon className="size-6 opacity-70" />
                {uploading ? "Uploading…" : "Click to choose an image"}
                <span className="text-xs">JPEG, PNG, WebP, or GIF · max 5 MB</span>
              </button>
            </TabsContent>

            <TabsContent value="url" className="space-y-3">
              <Input
                placeholder="https://…"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
              />
              {urlDraft.trim() ? (
                <MenuItemImage
                  src={urlDraft.trim()}
                  alt={alt}
                  className="aspect-video w-full rounded-lg"
                />
              ) : null}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLibraryOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
                  onClick={() => {
                    onChange(urlDraft.trim())
                    setLibraryOpen(false)
                  }}
                >
                  Use URL
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  )
}
