'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Columns3 } from 'lucide-react'

import { buttonClass } from '@/components/dashboard/ui'

export interface CompareOption {
  id: string
  title: string
  area: string
}

const MAX_COMPARE = 3

export function SavedCompareSelector({
  options,
  initialSelected,
}: {
  options: CompareOption[]
  initialSelected: string[]
}) {
  const [selected, setSelected] = useState<string[]>(
    initialSelected.filter((id) => options.some((option) => option.id === id)).slice(0, MAX_COMPARE),
  )

  function toggle(id: string, checked: boolean) {
    setSelected((current) => {
      if (checked) {
        if (current.includes(id) || current.length >= MAX_COMPARE) return current
        return [...current, id]
      }
      return current.filter((value) => value !== id)
    })
  }

  if (options.length < 2) return null

  const compareHref = `/student/saved?compare=${selected.join(',')}#compare`

  return (
    <div className="rounded-[1.5rem] border border-foreground/10 bg-background/40 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold text-foreground/95">
            <Columns3 className="size-4 text-accent" aria-hidden />
            Compare rooms side by side
          </p>
          <p className="mt-1 text-xs text-muted">
            Pick up to {MAX_COMPARE} saved rooms to compare rent, deposit, amenities and distance.
          </p>
        </div>
        <Link
          href={selected.length >= 2 ? compareHref : '#saved-rooms'}
          aria-disabled={selected.length < 2}
          className={buttonClass('secondary', selected.length < 2 ? 'pointer-events-none opacity-50' : '')}
        >
          Compare {selected.length > 0 ? `(${selected.length})` : ''}
        </Link>
      </div>
      <fieldset className="mt-4">
        <legend className="sr-only">Rooms to compare</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((option) => {
            const checked = selected.includes(option.id)
            const disabled = !checked && selected.length >= MAX_COMPARE
            return (
              <label
                key={option.id}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-foreground/15 bg-surface px-4 py-2 text-xs font-medium text-foreground/90 transition-colors has-[:checked]:border-accent/50 has-[:checked]:bg-accent/10 has-[:checked]:text-accent-strong has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={(event) => toggle(option.id, event.target.checked)}
                  className="size-4 accent-[var(--accent)]"
                />
                <span className="max-w-[14rem] truncate">
                  {option.title} <span className="text-muted">· {option.area}</span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}
