'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ChevronDown,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import {
  AMENITIES,
  GENDERS,
  LISTING_TYPES,
  PRICE_LIMITS,
  SORT_OPTIONS,
  type AmenityKey,
  type ListingSort,
  type Role,
} from '@roomi/shared/constants'

import { ListingCard } from '@/components/listings/listing-card'
import { cn } from '@/lib/cn'
import {
  DEFAULT_LISTING_FILTERS,
  buildListingSearchParams,
  hasActiveListingFilters,
  listingFilterChips,
  listingFiltersKey,
  removeListingFilterChip,
  sortAmenities,
  type BrowseListing,
  type ListingFiltersState,
} from '@/lib/listings-filters'
import { parseListingFiltersLenient } from '@/lib/listings-query'

const FIELD_CLASS =
  'min-h-11 w-full rounded-xl border border-foreground/15 bg-background/60 px-3.5 text-sm text-foreground placeholder:text-muted/70 focus-visible:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

const DISTANCE_OPTIONS = [1, 2, 3, 5, 10, 25] as const
const SKELETON_KEYS = ['sk-1', 'sk-2', 'sk-3', 'sk-4', 'sk-5', 'sk-6', 'sk-7', 'sk-8'] as const

interface ListingsApiResponse {
  items: BrowseListing[]
  nextCursor: string | null
  savedIds?: string[]
}

function isListingsApiResponse(value: unknown): value is ListingsApiResponse {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return (
    Array.isArray(record.items) &&
    (record.nextCursor === null || typeof record.nextCursor === 'string') &&
    (record.savedIds === undefined ||
      (Array.isArray(record.savedIds) && record.savedIds.every((id) => typeof id === 'string')))
  )
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function ListingCardSkeleton() {
  return (
    <div
      aria-hidden
      className="overflow-hidden rounded-[1.6rem] border border-foreground/10 bg-surface/80"
    >
      <div className="aspect-[4/3] animate-pulse bg-foreground/[0.07]" />
      <div className="space-y-3.5 p-4 sm:p-[18px]">
        <div className="h-4 w-4/5 animate-pulse rounded-full bg-foreground/[0.09]" />
        <div className="h-3 w-1/2 animate-pulse rounded-full bg-foreground/[0.06]" />
        <div className="flex gap-2">
          <div className="h-6 w-16 animate-pulse rounded-full bg-foreground/[0.06]" />
          <div className="h-6 w-20 animate-pulse rounded-full bg-foreground/[0.06]" />
          <div className="h-6 w-14 animate-pulse rounded-full bg-foreground/[0.06]" />
        </div>
        <div className="flex items-center justify-between border-t border-foreground/10 pt-3.5">
          <div className="h-6 w-24 animate-pulse rounded-full bg-foreground/[0.09]" />
          <div className="h-3 w-20 animate-pulse rounded-full bg-foreground/[0.06]" />
        </div>
      </div>
    </div>
  )
}

function emptyStateSuggestion(filters: ListingFiltersState): string {
  if (filters.q) {
    return `We couldn't find rooms matching “${filters.q}”. Try a shorter search, check the spelling, or remove a filter.`
  }
  if (filters.minRent !== null || filters.maxRent !== null) {
    return 'Try widening your rent range or removing a filter — nearby areas may have more options.'
  }
  if (filters.maxDistanceKm !== null) {
    return 'Try increasing the distance from campus or removing a filter to see more rooms.'
  }
  if (hasActiveListingFilters(filters)) {
    return 'Try removing one or two filters to see more rooms around campus.'
  }
  return 'No approved rooms are live right now. Check back soon, or list your room if you are an owner.'
}

function PriceRangeControl({
  minRent,
  maxRent,
  idPrefix,
  onCommit,
}: {
  minRent: number | null
  maxRent: number | null
  idPrefix: string
  onCommit: (min: number | null, max: number | null) => void
}) {
  const [minInput, setMinInput] = useState(minRent === null ? '' : String(minRent))
  const [maxInput, setMaxInput] = useState(maxRent === null ? '' : String(maxRent))
  const [rangeError, setRangeError] = useState<string | null>(null)

  function commit() {
    const parse = (raw: string): number | null | 'invalid' => {
      const value = raw.trim()
      if (value === '') return null
      if (!/^\d+$/.test(value)) return 'invalid'
      const parsed = Number(value)
      if (!Number.isSafeInteger(parsed) || parsed > PRICE_LIMITS.maxRent) return 'invalid'
      return parsed
    }

    const min = parse(minInput)
    const max = parse(maxInput)
    if (min === 'invalid' || max === 'invalid') {
      setRangeError(`Enter whole rupees up to ${PRICE_LIMITS.maxRent.toLocaleString('en-IN')}.`)
      return
    }
    if (min !== null && max !== null && min > max) {
      setRangeError('Minimum rent cannot be more than maximum rent.')
      return
    }
    setRangeError(null)
    if (min !== minRent || max !== maxRent) onCommit(min, max)
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-medium text-muted">Min rent (₹)</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={PRICE_LIMITS.maxRent}
            step={PRICE_LIMITS.rentStep}
            placeholder="Any"
            value={minInput}
            onChange={(event) => setMinInput(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                commit()
              }
            }}
            aria-invalid={rangeError ? true : undefined}
            aria-describedby={rangeError ? `${idPrefix}-rent-error` : undefined}
            className={FIELD_CLASS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-medium text-muted">Max rent (₹)</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={PRICE_LIMITS.maxRent}
            step={PRICE_LIMITS.rentStep}
            placeholder="Any"
            value={maxInput}
            onChange={(event) => setMaxInput(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                commit()
              }
            }}
            aria-invalid={rangeError ? true : undefined}
            aria-describedby={rangeError ? `${idPrefix}-rent-error` : undefined}
            className={FIELD_CLASS}
          />
        </label>
      </div>
      {rangeError ? (
        <p id={`${idPrefix}-rent-error`} role="alert" className="mt-1.5 text-[11px] text-danger">
          {rangeError}
        </p>
      ) : null}
    </div>
  )
}

function FilterControls({
  filters,
  idPrefix,
  areaInput,
  onAreaInputChange,
  onAreaCommit,
  onPatch,
}: {
  filters: ListingFiltersState
  idPrefix: string
  areaInput: string
  onAreaInputChange: (value: string) => void
  onAreaCommit: () => void
  onPatch: (patch: Partial<ListingFiltersState>) => void
}) {
  function toggleAmenity(key: AmenityKey) {
    const next = filters.amenities.includes(key)
      ? filters.amenities.filter((item) => item !== key)
      : sortAmenities([...filters.amenities, key])
    onPatch({ amenities: next })
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          Property type
        </p>
        <div className="mt-2.5 grid grid-cols-4 gap-1.5" role="group" aria-label="Property type">
          {[null, ...LISTING_TYPES].map((type) => {
            const active = filters.type === type
            return (
              <button
                key={type ?? 'any'}
                type="button"
                aria-pressed={active}
                onClick={() => onPatch({ type })}
                className={cn(
                  'min-h-11 rounded-xl border px-2 text-xs font-semibold transition',
                  active
                    ? 'border-accent/60 bg-accent/15 text-accent-strong'
                    : 'border-foreground/12 bg-background/40 text-muted hover:border-foreground/25 hover:text-foreground',
                )}
              >
                {type ?? 'Any'}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Gender</p>
        <div className="mt-2.5 grid grid-cols-4 gap-1.5" role="group" aria-label="Gender">
          {[null, ...GENDERS].map((gender) => {
            const active = filters.gender === gender
            return (
              <button
                key={gender ?? 'any'}
                type="button"
                aria-pressed={active}
                onClick={() => onPatch({ gender })}
                className={cn(
                  'min-h-11 rounded-xl border px-2 text-xs font-semibold transition',
                  active
                    ? 'border-accent/60 bg-accent/15 text-accent-strong'
                    : 'border-foreground/12 bg-background/40 text-muted hover:border-foreground/25 hover:text-foreground',
                )}
              >
                {gender ?? 'Any'}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          Monthly rent
        </p>
        <div className="mt-2.5">
          <PriceRangeControl
            key={`${filters.minRent ?? ''}-${filters.maxRent ?? ''}`}
            minRent={filters.minRent}
            maxRent={filters.maxRent}
            idPrefix={idPrefix}
            onCommit={(min, max) => onPatch({ minRent: min, maxRent: max })}
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-area`} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Area / locality
          </span>
          <input
            id={`${idPrefix}-area`}
            type="text"
            value={areaInput}
            onChange={(event) => onAreaInputChange(event.target.value)}
            onBlur={onAreaCommit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                onAreaCommit()
              }
            }}
            maxLength={80}
            placeholder="e.g. Ramapuram"
            className={cn(FIELD_CLASS, 'mt-2.5')}
          />
        </label>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-distance`} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Distance from campus
          </span>
          <div className="relative mt-2.5">
            <select
              id={`${idPrefix}-distance`}
              value={filters.maxDistanceKm ?? ''}
              onChange={(event) =>
                onPatch({
                  maxDistanceKm: event.target.value ? Number(event.target.value) : null,
                })
              }
              className={cn(FIELD_CLASS, 'appearance-none pr-10')}
            >
              <option value="">Any distance</option>
              {DISTANCE_OPTIONS.map((km) => (
                <option key={km} value={km}>
                  Within {km} km
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden
              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
          </div>
        </label>
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          Amenities
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Amenities">
          {AMENITIES.map((amenity) => {
            const active = filters.amenities.includes(amenity.key)
            return (
              <button
                key={amenity.key}
                type="button"
                aria-pressed={active}
                onClick={() => toggleAmenity(amenity.key)}
                className={cn(
                  'min-h-11 rounded-full border px-3.5 text-xs font-medium transition',
                  active
                    ? 'border-accent/60 bg-accent/15 text-accent-strong'
                    : 'border-foreground/12 bg-background/40 text-muted hover:border-foreground/25 hover:text-foreground',
                )}
              >
                {amenity.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="space-y-1 border-t border-foreground/10 pt-4">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground">
          <input
            type="checkbox"
            checked={filters.verifiedOnly}
            onChange={(event) => onPatch({ verifiedOnly: event.target.checked })}
            className="size-5 rounded border-foreground/25 bg-background/60 accent-[var(--color-accent)]"
          />
          Verified rooms only
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground">
          <input
            type="checkbox"
            checked={!filters.availableOnly}
            onChange={(event) => onPatch({ availableOnly: !event.target.checked })}
            className="size-5 rounded border-foreground/25 bg-background/60 accent-[var(--color-accent)]"
          />
          Include unavailable rooms
        </label>
      </div>
    </div>
  )
}

function MobileFilterSheet({
  open,
  onClose,
  children,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
}) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const panel = panelRef.current
    const focusables = () =>
      panel
        ? Array.from(
            panel.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((element) => element.offsetParent !== null)
        : []

    focusables()[0]?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
      previousFocus?.focus()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        aria-label="Close filters"
        onClick={onClose}
        className="absolute inset-0 size-full bg-black/65 backdrop-blur-sm"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-filters-title"
        className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[1.75rem] border-t border-foreground/15 bg-background shadow-[0_-30px_80px_-30px_rgba(0,0,0,0.9)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-foreground/10 px-5 py-4">
          <h2
            id="mobile-filters-title"
            className="font-display text-2xl font-medium tracking-[-0.02em]"
          >
            Filters
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="inline-flex size-11 items-center justify-center rounded-full border border-foreground/15 text-foreground transition hover:border-accent/60 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
        <div className="border-t border-foreground/10 bg-background/95 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-accent-foreground transition hover:bg-dawn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            Show rooms
          </button>
        </div>
      </div>
    </div>
  )
}

export function ListingsBrowser({
  initialFilters,
  initialItems,
  initialNextCursor,
  initialSavedIds,
  initialError = null,
  viewerRole,
}: {
  initialFilters: ListingFiltersState
  initialItems: BrowseListing[]
  initialNextCursor: string | null
  initialSavedIds: string[]
  initialError?: string | null
  viewerRole: Role | null
}) {
  const [filters, setFilters] = useState<ListingFiltersState>(initialFilters)
  const [searchInput, setSearchInput] = useState(initialFilters.q)
  const [areaInput, setAreaInput] = useState(initialFilters.area)
  const [items, setItems] = useState<BrowseListing[]>(initialItems)
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor)
  const [savedIds, setSavedIds] = useState<string[]>(initialSavedIds)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(initialError)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const [retryNonce, setRetryNonce] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)

  const initialKey = useMemo(() => listingFiltersKey(initialFilters), [initialFilters])
  const filtersKey = listingFiltersKey(filters)
  const lastRequestKeyRef = useRef(`${initialKey}#0`)
  const lastWrittenUrlRef = useRef(initialKey)
  const historyModeRef = useRef<'push' | 'replace' | 'none'>('push')
  const abortRef = useRef<AbortController | null>(null)
  const loadMoreAbortRef = useRef<AbortController | null>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const savedSet = useMemo(() => new Set(savedIds), [savedIds])
  const chips = useMemo(() => listingFilterChips(filters), [filters])
  const activeFilterCount = chips.length
  const hasAnyFilter =
    hasActiveListingFilters(filters) || searchInput.trim() !== '' || areaInput.trim() !== ''
  const returnTo = useMemo(() => {
    const query = buildListingSearchParams(filters).toString()
    return query ? `/listings?${query}` : '/listings'
  }, [filters])

  function applyFilters(next: ListingFiltersState, options: { history?: 'push' | 'replace' } = {}) {
    if (listingFiltersKey(next) === filtersKey) return
    historyModeRef.current = options.history ?? 'push'
    setFilters(next)
  }

  function commitPatch(patch: Partial<ListingFiltersState>) {
    applyFilters(
      { ...filters, q: searchInput.trim(), area: areaInput.trim(), ...patch },
      { history: 'push' },
    )
  }

  function commitArea() {
    const nextArea = areaInput.trim()
    if (nextArea === filters.area) return
    applyFilters({ ...filters, q: searchInput.trim(), area: nextArea }, { history: 'push' })
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextQ = searchInput.trim()
    const nextArea = areaInput.trim()
    applyFilters({ ...filters, q: nextQ, area: nextArea }, { history: 'push' })
  }

  function clearSearch() {
    setSearchInput('')
    if (filters.q) applyFilters({ ...filters, q: '' }, { history: 'push' })
  }

  function clearAllFilters() {
    const next: ListingFiltersState = {
      ...DEFAULT_LISTING_FILTERS,
      sort: filters.sort,
      limit: filters.limit,
    }
    setSearchInput('')
    setAreaInput('')
    setLoadMoreError(null)
    applyFilters(next, { history: 'push' })
  }

  function removeChip(chipId: string) {
    if (chipId === 'q') setSearchInput('')
    if (chipId === 'area') setAreaInput('')
    applyFilters(removeListingFilterChip(filters, chipId), { history: 'push' })
  }

  // Debounced text search: 300ms after typing stops, replace the URL without
  // stacking history entries, and let the filters effect cancel in-flight work.
  useEffect(() => {
    const nextQ = searchInput.trim()
    if (nextQ === filters.q) return
    const timer = window.setTimeout(() => {
      historyModeRef.current = 'replace'
      setFilters((previous) => (previous.q === nextQ ? previous : { ...previous, q: nextQ }))
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput, filters.q])

  // Keep the address bar shareable and canonical without full navigation.
  useEffect(() => {
    const query = listingFiltersKey(filters)
    const mode = historyModeRef.current
    historyModeRef.current = 'push'
    if (mode === 'none' || query === lastWrittenUrlRef.current) return
    lastWrittenUrlRef.current = query
    const url = query ? `/listings?${query}` : '/listings'
    if (mode === 'replace') window.history.replaceState(null, '', url)
    else window.history.pushState(null, '', url)
  }, [filters])

  // Resync state when the student uses browser back/forward.
  useEffect(() => {
    function handlePopState() {
      const parsed = parseListingFiltersLenient(new URLSearchParams(window.location.search))
      historyModeRef.current = 'none'
      lastWrittenUrlRef.current = listingFiltersKey(parsed)
      setSearchInput(parsed.q)
      setAreaInput(parsed.area)
      setSheetOpen(false)
      setFilters(parsed)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  // Fetch a fresh first page whenever the canonical filters change. The
  // AbortController cancels any in-flight request for superseded filters.
  useEffect(() => {
    const requestKey = `${listingFiltersKey(filters)}#${retryNonce}`
    if (requestKey === lastRequestKeyRef.current) return
    lastRequestKeyRef.current = requestKey

    loadMoreAbortRef.current?.abort()
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setLoadingMore(false)
    setLoadMoreError(null)
    setError(null)

    const query = listingFiltersKey(filters)
    const url = query ? `/api/listings?${query}` : '/api/listings'

    async function run() {
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        const payload: unknown = await response.json().catch(() => null)
        if (!response.ok) {
          const message =
            payload && typeof payload === 'object' && 'message' in payload
              ? String((payload as { message?: unknown }).message)
              : 'Rooms could not be loaded right now.'
          throw new Error(message)
        }
        if (!isListingsApiResponse(payload)) throw new Error('Unexpected listings response.')
        if (controller.signal.aborted) return
        setItems(payload.items)
        setNextCursor(payload.nextCursor)
        setSavedIds(payload.savedIds ?? [])
        setLoading(false)
      } catch (fetchError) {
        if (controller.signal.aborted || isAbortError(fetchError)) return
        setItems([])
        setNextCursor(null)
        setError(
          fetchError instanceof Error && fetchError.message
            ? fetchError.message
            : 'Rooms could not be loaded right now.',
        )
        setLoading(false)
      }
    }

    void run()
    return () => controller.abort()
  }, [filters, retryNonce])

  useEffect(() => () => loadMoreAbortRef.current?.abort(), [])

  const loadMore = useCallback(async () => {
    if (!nextCursor || loading || loadingMore) return
    loadMoreAbortRef.current?.abort()
    const controller = new AbortController()
    loadMoreAbortRef.current = controller
    setLoadingMore(true)
    setLoadMoreError(null)

    const query = buildListingSearchParams(filters, { cursor: nextCursor }).toString()
    try {
      const response = await fetch(`/api/listings?${query}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })
      const payload: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const message =
          payload && typeof payload === 'object' && 'message' in payload
            ? String((payload as { message?: unknown }).message)
            : 'More rooms could not be loaded right now.'
        throw new Error(message)
      }
      if (!isListingsApiResponse(payload)) throw new Error('Unexpected listings response.')
      if (controller.signal.aborted) return
      setItems((previous) => {
        const seen = new Set(previous.map((item) => item.id))
        return [...previous, ...payload.items.filter((item) => !seen.has(item.id))]
      })
      setNextCursor(payload.nextCursor)
      if (payload.savedIds && payload.savedIds.length > 0) {
        setSavedIds((previous) => Array.from(new Set([...previous, ...(payload.savedIds ?? [])])))
      }
      setLoadingMore(false)
    } catch (fetchError) {
      if (controller.signal.aborted || isAbortError(fetchError)) return
      setLoadMoreError(
        fetchError instanceof Error && fetchError.message
          ? fetchError.message
          : 'More rooms could not be loaded right now.',
      )
      setLoadingMore(false)
    }
  }, [filters, loading, loadingMore, nextCursor])

  // Infinite scroll: load the next cursor page when the sentinel approaches
  // the viewport. The explicit Load more button remains as an accessible fallback.
  useEffect(() => {
    if (!nextCursor || loading || loadingMore || error || loadMoreError) return
    const node = sentinelRef.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore()
      },
      { rootMargin: '320px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [error, items.length, loadMore, loadMoreError, loading, loadingMore, nextCursor])

  const sheetFilterControls = (
    <FilterControls
      filters={filters}
      idPrefix="sheet"
      areaInput={areaInput}
      onAreaInputChange={setAreaInput}
      onAreaCommit={commitArea}
      onPatch={commitPatch}
    />
  )

  return (
    <div>
      <form
        role="search"
        onSubmit={handleSearchSubmit}
        className="relative mx-auto max-w-2xl lg:mx-0"
      >
        <label htmlFor="listings-search" className="sr-only">
          Search rooms by title, area or address
        </label>
        <Search
          aria-hidden
          className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted"
        />
        <input
          id="listings-search"
          type="search"
          name="q"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search by title, area or address…"
          autoComplete="off"
          maxLength={100}
          enterKeyHint="search"
          className="min-h-14 w-full rounded-full border border-foreground/15 bg-surface/90 py-3 pl-12 pr-28 text-sm text-foreground shadow-[0_20px_50px_-38px_rgba(0,0,0,0.9)] placeholder:text-muted/70 focus-visible:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {searchInput ? (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear search"
              className="inline-flex size-11 items-center justify-center rounded-full text-muted transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
          <button
            type="submit"
            className="hidden min-h-11 items-center justify-center rounded-full bg-accent px-4 text-xs font-semibold text-accent-foreground transition hover:bg-dawn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
          >
            Search
          </button>
        </div>
      </form>

      <div className="mt-8 grid gap-8 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <aside className="hidden lg:sticky lg:top-24 lg:block">
          <div className="rounded-[1.6rem] border border-foreground/10 bg-surface/80 p-5 shadow-[0_26px_70px_-52px_rgba(0,0,0,0.9)]">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-medium tracking-[-0.02em]">Filters</h2>
              {hasAnyFilter ? (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-accent-strong transition hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <RotateCcw className="size-3.5" aria-hidden />
                  Clear all
                </button>
              ) : null}
            </div>
            <FilterControls
              filters={filters}
              idPrefix="desktop"
              areaInput={areaInput}
              onAreaInputChange={setAreaInput}
              onAreaCommit={commitArea}
              onPatch={commitPatch}
            />
          </div>
        </aside>

        <div className="min-w-0">
          <h2 className="sr-only">Room results</h2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={sheetOpen}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/20 bg-surface/80 px-4 text-sm font-semibold text-foreground transition hover:border-accent/60 hover:text-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
              >
                <SlidersHorizontal className="size-4" aria-hidden />
                Filters
                {activeFilterCount > 0 ? (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-foreground">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>
              <p aria-live="polite" className="text-xs text-muted sm:text-[13px]">
                {loading
                  ? 'Updating rooms…'
                  : error
                    ? 'Rooms could not be loaded.'
                    : `${items.length} ${items.length === 1 ? 'room' : 'rooms'} shown`}
              </p>
            </div>

            <label className="flex items-center gap-2 text-xs text-muted">
              <span className="whitespace-nowrap">Sort by</span>
              <select
                value={filters.sort}
                onChange={(event) => commitPatch({ sort: event.target.value as ListingSort })}
                aria-label="Sort rooms"
                className="min-h-11 rounded-full border border-foreground/15 bg-surface/90 px-3.5 text-xs font-medium text-foreground focus-visible:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {chips.length > 0 || hasAnyFilter ? (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => removeChip(chip.id)}
                  aria-label={`Remove filter ${chip.label}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3.5 text-xs font-medium text-accent-strong transition hover:border-accent/60 hover:bg-accent/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {chip.label}
                  <X className="size-3.5" aria-hidden />
                </button>
              ))}
              {hasAnyFilter ? (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-muted underline-offset-4 transition hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Clear all
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="mt-6" aria-busy={loading || loadingMore}>
            {loading ? (
              <>
                <p role="status" className="sr-only">
                  Loading rooms…
                </p>
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {SKELETON_KEYS.map((key) => (
                    <ListingCardSkeleton key={key} />
                  ))}
                </div>
              </>
            ) : error && items.length === 0 ? (
              <div
                role="alert"
                className="flex flex-col items-start gap-4 rounded-[1.6rem] border border-danger/30 bg-danger/[0.07] p-6 sm:p-8"
              >
                <span className="grid size-12 place-items-center rounded-full border border-danger/30 bg-danger/10 text-danger">
                  <AlertTriangle className="size-5" aria-hidden />
                </span>
                <div>
                  <h2 className="font-display text-2xl font-medium tracking-[-0.02em]">
                    Rooms could not be loaded
                  </h2>
                  <p className="mt-2 max-w-md text-sm leading-7 text-muted">{error}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setRetryNonce((value) => value + 1)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground transition hover:bg-dawn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <RotateCcw className="size-4" aria-hidden />
                  Try again
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-start gap-4 rounded-[1.6rem] border border-foreground/12 bg-surface/70 p-6 sm:p-8">
                <span className="grid size-12 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
                  <SearchX className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
                    No matches
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-medium tracking-[-0.02em] sm:text-3xl">
                    No rooms match these filters
                  </h2>
                  <p className="mt-2 max-w-lg text-sm leading-7 text-muted">
                    {emptyStateSuggestion(filters)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {hasAnyFilter ? (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground transition hover:bg-dawn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      <RotateCcw className="size-4" aria-hidden />
                      Clear all filters
                    </button>
                  ) : (
                    <Link
                      href="/signup?role=owner"
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground transition hover:bg-dawn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      List your room
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <>
                <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {items.map((listing, index) => (
                    <li key={listing.id} className="min-w-0">
                      <ListingCard
                        listing={listing}
                        saved={savedSet.has(listing.id)}
                        viewerRole={viewerRole}
                        returnTo={returnTo}
                        priority={index < 2}
                      />
                    </li>
                  ))}
                  {loadingMore
                    ? ['more-1', 'more-2', 'more-3'].map((key) => (
                        <li key={key} aria-hidden>
                          <ListingCardSkeleton />
                        </li>
                      ))
                    : null}
                </ul>

                {loadMoreError ? (
                  <div
                    role="alert"
                    className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger/[0.07] px-4 py-3 text-sm text-danger"
                  >
                    <span>{loadMoreError}</span>
                    <button
                      type="button"
                      onClick={() => void loadMore()}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-danger/40 px-4 text-xs font-semibold text-danger transition hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <RotateCcw className="size-3.5" aria-hidden />
                      Retry
                    </button>
                  </div>
                ) : null}

                {nextCursor ? (
                  <div ref={sentinelRef} className="mt-8 flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void loadMore()}
                      disabled={loadingMore}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-foreground/25 bg-surface/80 px-7 text-sm font-semibold text-foreground transition hover:border-accent/60 hover:text-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
                    >
                      {loadingMore ? (
                        <>
                          <Loader2 className="size-4 animate-spin" aria-hidden />
                          Loading more rooms…
                        </>
                      ) : (
                        'Load more rooms'
                      )}
                    </button>
                    <p className="text-[11px] text-muted">
                      Showing {items.length} {items.length === 1 ? 'room' : 'rooms'} · more load as
                      you scroll
                    </p>
                  </div>
                ) : (
                  <p className="mt-8 flex items-center justify-center gap-2 text-xs text-muted">
                    <MapPin className="size-4 text-accent" aria-hidden />
                    That&apos;s every room matching these filters.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <MobileFilterSheet open={sheetOpen} onClose={() => setSheetOpen(false)}>
        {sheetFilterControls}
        {hasAnyFilter ? (
          <button
            type="button"
            onClick={clearAllFilters}
            className="mt-6 inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-accent-strong transition hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            Clear all filters
          </button>
        ) : null}
      </MobileFilterSheet>
    </div>
  )
}
