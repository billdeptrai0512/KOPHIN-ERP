"use client"

import * as React from "react"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"

function TagInput({
  name,
  placeholder,
  className,
  defaultValue = [],
}: {
  name: string
  placeholder?: string
  className?: string
  defaultValue?: string[]
}) {
  const [tags, setTags] = React.useState<string[]>(defaultValue)
  const [draft, setDraft] = React.useState("")

  function addTag() {
    const value = draft.trim()
    if (value && !tags.includes(value)) setTags((t) => [...t, value])
    setDraft("")
  }

  function removeTag(value: string) {
    setTags((t) => t.filter((tag) => tag !== value))
  }

  return (
    <div className={cn("space-y-2", className)}>
      <input type="hidden" name={name} value={JSON.stringify(tags)} />
      <Input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault()
            addTag()
          }
        }}
        placeholder={placeholder ?? "Nhập thẻ rồi Enter"}
      />
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <Badge key={tag} variant="outline" className="gap-1 pr-1">
              {tag}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                className="rounded-full p-0.5 hover:bg-muted"
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

export { TagInput }
