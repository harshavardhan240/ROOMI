'use client'

import { useMemo, useState } from 'react'
import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import Link from 'next/link'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ImagePlus,
  Loader2,
  MapPin,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react'
import {
  AMENITIES,
  GENDERS,
  LISTING_PHOTO_LIMITS,
  LISTING_TYPES,
  LISTING_TYPE_LABELS,
  OCCUPANCY_OPTIONS,
  SURROUNDINGS_LIMITS,
  SURROUNDINGS_SUGGESTIONS,
  type AmenityKey,
} from '@roomi/shared/constants'

import { saveListingAction } from '@/actions/listings'
import { buttonClass } from '@/components/dashboard/ui'
import { FieldError, FormField, SelectField, TextareaField, inputClass, labelClass } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { initialActionState } from '@/lib/action-state'
import { cn } from '@/lib/cn'
import {
  LISTING_FORM_STEPS,
  LISTING_FORM_STEP_FIELDS,
  formValuesToDraft,
  validateListingForm,
  validateListingStep,
  type ListingFormStepId,
  type ListingFormValues,
  type ListingPhotoItem,
} from '@/lib/listing-form'
import { listingPhotoUrl } from '@/lib/listings'
import { parseMapsLinkCoordinates } from '@/lib/maps'
import { getBrowserSupabase } from '@/lib/supabase/browser'

export interface ListingFormCollegeOption {
  id: string
  name: string
  city: string
}

const STEP_FIELD_TO_INDEX = new Map<string, number>()
LISTING_FORM_STEPS.forEach((step, index) => {
  for (const field of LISTING_FORM_STEP_FIELDS[step.id]) {
    STEP_FIELD_TO_INDEX.set(field, index)
  }
})
STEP_FIELD_TO_INDEX.set('photos', 5)

async function prepareImage(file: File): Promise<{ blob: Blob; extension: string; contentType: string }> {
  const maxBytes = 1_500_000
  const maxDim = LISTING_PHOTO_LIMITS.maxWidthPx
  const originalExt = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'

  if (file.size <= maxBytes || typeof document === 'undefined') {
    return { blob: file, extension: originalExt, contentType: file.type }
  }

  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return { blob: file, extension: originalExt, contentType: file.type }
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    )
    if (!blob) return { blob: file, extension: originalExt, contentType: file.type }
    return { blob, extension: 'jpg', contentType: 'image/jpeg' }
  } catch {
    return { blob: file, extension: originalExt, contentType: file.type }
  }
}

function StepSubmitButton({
  intent,
  label,
  variant,
}: {
  intent: 'draft' | 'pending'
  label: string
  variant: 'secondary' | 'primary'
}) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      name="intent"
      value={intent}
      disabled={pending}
      className={buttonClass(variant, pending ? 'opacity-70' : '')}
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : intent === 'pending' ? (
        <Send className="size-4" aria-hidden />
      ) : (
        <Check className="size-4" aria-hidden />
      )}
      {label}
    </button>
  )
}

export function ListingForm({
  ownerId,
  listingId,
  initialValues,
  colleges,
}: {
  ownerId: string
  listingId?: string
  initialValues: ListingFormValues
  colleges: ListingFormCollegeOption[]
}) {
  const [values, setValues] = useState<ListingFormValues>(initialValues)
  const [stepIndex, setStepIndex] = useState(0)
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [tagDraft, setTagDraft] = useState('')
  const [state, formAction] = useActionState(saveListingAction, initialActionState)

  // Server field errors are shown alongside client errors, even if the server
  // rejects a field on another step than the one currently visible.
  const serverFieldErrors = state.status === 'error' ? (state.fieldErrors ?? {}) : {}
  const serverFieldMessages = Array.from(new Set(Object.values(serverFieldErrors).filter(Boolean)))
  const visibleErrors = { ...serverFieldErrors, ...stepErrors }

  const currentStep = LISTING_FORM_STEPS[stepIndex] ?? LISTING_FORM_STEPS[0]!
  const stepId: ListingFormStepId = currentStep.id

  const payload = useMemo(
    () =>
      JSON.stringify({
        ...formValuesToDraft(values),
        ...(listingId ? { listingId } : {}),
        photos: values.photos.map((photo) => photo.path),
      }),
    [values, listingId],
  )

  function patch(patchValues: Partial<ListingFormValues>) {
    setValues((current) => ({ ...current, ...patchValues }))
    setFormError(null)
  }

  function setAmenity(key: AmenityKey, checked: boolean) {
    setValues((current) => ({
      ...current,
      amenities: { ...current.amenities, [key]: checked },
    }))
  }

  function toggleOccupancy(option: (typeof OCCUPANCY_OPTIONS)[number], checked: boolean) {
    setValues((current) => {
      const next = checked
        ? Array.from(new Set([...current.occupancy, option]))
        : current.occupancy.filter((value) => value !== option)
      return { ...current, occupancy: next }
    })
  }

  function goNext() {
    const validation = validateListingStep(values, stepId)
    if (!validation.ok) {
      setStepErrors(validation.errors)
      setFormError('Please fix the highlighted fields before continuing.')
      return
    }
    setStepErrors({})
    setFormError(null)
    setStepIndex((index) => Math.min(index + 1, LISTING_FORM_STEPS.length - 1))
  }

  function goBack() {
    setStepErrors({})
    setFormError(null)
    setStepIndex((index) => Math.max(index - 1, 0))
  }

  function jumpToStep(index: number) {
    setStepErrors({})
    setFormError(null)
    setStepIndex(index)
  }

  function validateBeforeSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (uploading) {
      event.preventDefault()
      setFormError('Wait for the photos to finish uploading.')
      return
    }
    const validation = validateListingForm(values)
    if (!validation.ok) {
      event.preventDefault()
      setStepErrors(validation.errors)
      const firstField = Object.keys(validation.errors)[0]
      const index = firstField ? STEP_FIELD_TO_INDEX.get(firstField) : undefined
      if (typeof index === 'number') setStepIndex(index)
      setFormError('Please fix the highlighted fields before saving.')
      return
    }
    const photoCount = values.photos.length
    if (photoCount > LISTING_PHOTO_LIMITS.maxFiles) {
      event.preventDefault()
      setStepIndex(5)
      setUploadError('Add up to 8 photos.')
      return
    }
  }

  function useMapsLink() {
    const parsed = parseMapsLinkCoordinates(values.mapsLink)
    if (!parsed) {
      setStepErrors((current) => ({
        ...current,
        mapsLink: 'Paste a Google Maps link that contains coordinates (including @lat,lng).',
      }))
      return
    }
    setStepErrors((current) => {
      const next = { ...current }
      delete next.mapsLink
      delete next.latitude
      delete next.longitude
      return next
    })
    patch({ latitude: String(parsed.latitude), longitude: String(parsed.longitude) })
  }

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return
    setUploadError(null)
    const files = Array.from(fileList)
    const remaining = LISTING_PHOTO_LIMITS.maxFiles - values.photos.length
    if (remaining <= 0) {
      setUploadError('You can add up to 8 photos. Remove one to upload another.')
      return
    }
    if (files.length > remaining) {
      setUploadError(`Only ${remaining} more photo${remaining === 1 ? '' : 's'} can be added.`)
    }
    const supabase = getBrowserSupabase()
    if (!supabase) {
      setUploadError('Photo uploads are not available right now. Save the listing and try again later.')
      return
    }

    setUploading(true)
    try {
      const accepted: ListingPhotoItem[] = []
      for (const file of files.slice(0, remaining)) {
        if (!(LISTING_PHOTO_LIMITS.allowedMimeTypes as readonly string[]).includes(file.type)) {
          setUploadError('Use JPG, PNG or WebP photos only.')
          continue
        }
        if (file.size > LISTING_PHOTO_LIMITS.maxBytes) {
          setUploadError('Each photo must be 5 MB or smaller.')
          continue
        }
        const prepared = await prepareImage(file)
        if (prepared.blob.size > LISTING_PHOTO_LIMITS.maxBytes) {
          setUploadError('One photo was still too large after compression. Choose a smaller image.')
          continue
        }
        const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        const path = `${ownerId}/${crypto.randomUUID()}-${suffix}.${prepared.extension}`
        const { error } = await supabase.storage
          .from('listing-photos')
          .upload(path, prepared.blob, { contentType: prepared.contentType, upsert: false })
        if (error) {
          setUploadError('One photo could not be uploaded. Check your connection and try again.')
          continue
        }
        const url = listingPhotoUrl(path) ?? ''
        accepted.push({ path, url, name: file.name })
      }
      if (accepted.length > 0) {
        setValues((current) => ({ ...current, photos: [...current.photos, ...accepted] }))
      }
    } catch {
      setUploadError('Photos could not be uploaded. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  function movePhoto(index: number, direction: -1 | 1) {
    setValues((current) => {
      const target = index + direction
      if (target < 0 || target >= current.photos.length) return current
      const next = [...current.photos]
      const [item] = next.splice(index, 1)
      if (item) next.splice(target, 0, item)
      return { ...current, photos: next }
    })
  }

  function removePhoto(index: number) {
    setValues((current) => ({
      ...current,
      photos: current.photos.filter((_, photoIndex) => photoIndex !== index),
    }))
  }

  function addTag(raw: string) {
    const tag = raw.trim()
    if (!tag) return
    if (tag.length > SURROUNDINGS_LIMITS.maxLength) {
      setStepErrors((current) => ({
        ...current,
        surroundings: `Keep each tag under ${SURROUNDINGS_LIMITS.maxLength} characters.`,
      }))
      return
    }
    if (values.surroundings.some((value) => value.toLowerCase() === tag.toLowerCase())) {
      setTagDraft('')
      return
    }
    if (values.surroundings.length >= SURROUNDINGS_LIMITS.maxTags) {
      setStepErrors((current) => ({
        ...current,
        surroundings: `Add up to ${SURROUNDINGS_LIMITS.maxTags} surrounding tags.`,
      }))
      return
    }
    setStepErrors((current) => {
      const next = { ...current }
      delete next.surroundings
      return next
    })
    patch({ surroundings: [...values.surroundings, tag] })
    setTagDraft('')
  }

  function toggleSuggestedTag(tag: string) {
    if (values.surroundings.includes(tag)) {
      patch({ surroundings: values.surroundings.filter((value) => value !== tag) })
    } else {
      addTag(tag)
    }
  }

  const selectedCollege = colleges.find((college) => college.id === values.collegeId)
  const errorCount = Object.keys(visibleErrors).length

  return (
    <form action={formAction} onSubmit={validateBeforeSubmit} className="space-y-6" noValidate>
      <input type="hidden" name="payload" value={payload} />

      <nav aria-label="Listing form steps" className="rounded-[1.5rem] border border-foreground/10 bg-background/40 p-3">
        <ol className="flex flex-wrap gap-1.5">
          {LISTING_FORM_STEPS.map((step, index) => {
            const active = index === stepIndex
            const done = index < stepIndex
            return (
              <li key={step.id}>
                <button
                  type="button"
                  onClick={() => jumpToStep(index)}
                  aria-current={active ? 'step' : undefined}
                  className={cn(
                    'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold transition-colors',
                    active
                      ? 'border-accent bg-accent text-accent-foreground'
                      : done
                        ? 'border-success/35 bg-success/10 text-success'
                        : 'border-foreground/12 bg-surface/60 text-muted hover:border-foreground/30 hover:text-foreground',
                  )}
                >
                  <span className="font-display text-xs">{String(index + 1).padStart(2, '0')}</span>
                  {step.label}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      {state.status === 'error' && state.message ? (
        <>
          <FormMessage>{state.message}</FormMessage>
          {serverFieldMessages.length > 0 ? (
            <ul className="list-disc space-y-1 rounded-2xl border border-danger/30 bg-danger/10 px-6 py-3 text-sm leading-6 text-danger">
              {serverFieldMessages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
      {formError ? <FormMessage>{formError}</FormMessage> : null}

      <section
        aria-labelledby="listing-form-step-heading"
        className="rounded-[1.75rem] border border-foreground/10 bg-surface/85 p-5 sm:p-7"
      >
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
          Step {stepIndex + 1} of {LISTING_FORM_STEPS.length}
        </p>
        <h2
          id="listing-form-step-heading"
          className="mt-2 font-display text-3xl font-medium leading-tight tracking-[-0.03em]"
        >
          {currentStep.label}
        </h2>

        {stepId === 'basics' ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <SelectField
              id="listing-college"
              name="collegeId"
              label="Nearest college"
              required
              containerClassName="sm:col-span-2"
              value={values.collegeId}
              onChange={(event) => patch({ collegeId: event.target.value })}
              error={visibleErrors.collegeId}
              hint="Students search around their own college. Pick the campus this room is closest to."
            >
              <option value="" disabled>
                Select a college
              </option>
              {colleges.map((college) => (
                <option key={college.id} value={college.id}>
                  {college.name} — {college.city}
                </option>
              ))}
            </SelectField>

            <FormField
              id="listing-title"
              name="title"
              label="Listing title"
              required
              containerClassName="sm:col-span-2"
              minLength={10}
              maxLength={120}
              value={values.title}
              onChange={(event) => patch({ title: event.target.value })}
              error={visibleErrors.title}
              placeholder="e.g. Bright single room 5 minutes from SRM gate"
            />

            <TextareaField
              id="listing-description"
              name="description"
              label="Description"
              required
              containerClassName="sm:col-span-2"
              minLength={40}
              maxLength={4000}
              rows={5}
              value={values.description}
              onChange={(event) => patch({ description: event.target.value })}
              error={visibleErrors.description}
              hint="40 characters minimum. Mention the room, building, water supply and what makes it comfortable."
              placeholder="Describe the room, ventilation, water, who else lives there and anything a student should know before visiting."
            />

            <SelectField
              id="listing-type"
              name="type"
              label="Property type"
              value={values.type}
              onChange={(event) => patch({ type: event.target.value as ListingFormValues['type'] })}
              error={visibleErrors.type}
            >
              {LISTING_TYPES.map((type) => (
                <option key={type} value={type}>
                  {LISTING_TYPE_LABELS[type]}
                </option>
              ))}
            </SelectField>

            <SelectField
              id="listing-gender"
              name="gender"
              label="Who can stay"
              value={values.gender}
              onChange={(event) => patch({ gender: event.target.value as ListingFormValues['gender'] })}
              error={visibleErrors.gender}
            >
              {GENDERS.map((gender) => (
                <option key={gender} value={gender}>
                  {gender}
                </option>
              ))}
            </SelectField>
          </div>
        ) : null}

        {stepId === 'location' ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <FormField
              id="listing-address"
              name="address"
              label="Full address"
              required
              containerClassName="sm:col-span-2"
              minLength={10}
              maxLength={300}
              value={values.address}
              onChange={(event) => patch({ address: event.target.value })}
              error={visibleErrors.address}
              placeholder="Door no, street, landmark, Chennai"
            />
            <FormField
              id="listing-area"
              name="area"
              label="Area"
              required
              minLength={2}
              maxLength={80}
              value={values.area}
              onChange={(event) => patch({ area: event.target.value })}
              error={visibleErrors.area}
              placeholder="Ramapuram"
              hint="Students filter by area, so keep it short."
            />
            <FormField
              id="listing-maps-link"
              name="mapsLink"
              label="Google Maps link (optional)"
              type="url"
              maxLength={500}
              value={values.mapsLink}
              onChange={(event) => patch({ mapsLink: event.target.value })}
              error={visibleErrors.mapsLink}
              placeholder="https://maps.google.com/…"
              hint="Paste a pin link to fill coordinates automatically, or type them below."
            />
            <div className="sm:col-span-2">
              <button type="button" onClick={useMapsLink} className={buttonClass('ghost')}>
                <MapPin className="size-4" aria-hidden />
                Fill coordinates from Maps link
              </button>
            </div>
            <FormField
              id="listing-latitude"
              name="latitude"
              label="Latitude"
              required
              inputMode="decimal"
              value={values.latitude}
              onChange={(event) => patch({ latitude: event.target.value })}
              error={visibleErrors.latitude}
              placeholder="13.0358"
              hint="Between -90 and 90."
            />
            <FormField
              id="listing-longitude"
              name="longitude"
              label="Longitude"
              required
              inputMode="decimal"
              value={values.longitude}
              onChange={(event) => patch({ longitude: event.target.value })}
              error={visibleErrors.longitude}
              placeholder="80.177"
              hint="Between -180 and 180."
            />
          </div>
        ) : null}

        {stepId === 'pricing' ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <FormField
              id="listing-rent"
              name="monthlyRent"
              label="Monthly rent (₹)"
              required
              type="number"
              inputMode="numeric"
              min={500}
              max={300000}
              step={500}
              value={values.monthlyRent}
              onChange={(event) => patch({ monthlyRent: event.target.value })}
              error={visibleErrors.monthlyRent}
              placeholder="9000"
            />
            <FormField
              id="listing-deposit"
              name="deposit"
              label="Security deposit (₹)"
              required
              type="number"
              inputMode="numeric"
              min={0}
              max={2000000}
              step={1000}
              value={values.deposit}
              onChange={(event) => patch({ deposit: event.target.value })}
              error={visibleErrors.deposit}
              placeholder="18000"
              hint="Enter 0 if there is no deposit."
            />
            <FormField
              id="listing-total-beds"
              name="totalBeds"
              label="Total beds or rooms"
              required
              type="number"
              inputMode="numeric"
              min={1}
              max={200}
              value={values.totalBeds}
              onChange={(event) => patch({ totalBeds: event.target.value })}
              error={visibleErrors.totalBeds}
              hint="Used to track occupancy. Vacant beds start equal to this number."
            />

            <fieldset className="sm:col-span-2">
              <legend className={labelClass}>Room sharing options</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {OCCUPANCY_OPTIONS.map((option) => {
                  const id = `occupancy-${option}`
                  return (
                    <label
                      key={option}
                      htmlFor={id}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-foreground/15 bg-background/40 px-4 text-xs font-medium text-foreground/90 transition-colors has-[:checked]:border-accent/50 has-[:checked]:bg-accent/10 has-[:checked]:text-accent-strong"
                    >
                      <input
                        id={id}
                        type="checkbox"
                        checked={values.occupancy.includes(option)}
                        onChange={(event) => toggleOccupancy(option, event.target.checked)}
                        className="size-4 accent-[var(--accent)]"
                      />
                      {option}
                    </label>
                  )
                })}
              </div>
              <FieldError id="listing-occupancy-error" message={visibleErrors.occupancy} />
            </fieldset>
          </div>
        ) : null}

        {stepId === 'amenities' ? (
          <div className="mt-6">
            <fieldset>
              <legend className={labelClass}>Amenities available</legend>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {AMENITIES.map((amenity) => {
                  const id = `amenity-${amenity.key}`
                  return (
                    <label
                      key={amenity.key}
                      htmlFor={id}
                      className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-foreground/12 bg-background/40 px-4 py-3 text-sm text-foreground/90 transition-colors has-[:checked]:border-accent/45 has-[:checked]:bg-accent/[0.08]"
                    >
                      <input
                        id={id}
                        type="checkbox"
                        checked={values.amenities[amenity.key]}
                        onChange={(event) => setAmenity(amenity.key, event.target.checked)}
                        className="size-4 accent-[var(--accent)]"
                      />
                      {amenity.label}
                    </label>
                  )
                })}
              </div>
            </fieldset>
          </div>
        ) : null}

        {stepId === 'rules' ? (
          <div className="mt-6">
            <TextareaField
              id="listing-house-rules"
              name="houseRules"
              label="House rules (optional)"
              maxLength={2000}
              rows={5}
              value={values.houseRules}
              onChange={(event) => patch({ houseRules: event.target.value })}
              error={visibleErrors.houseRules}
              hint="Visitors, quiet hours, smoking, cooking, entry timing."
              placeholder="e.g. Gate closes at 10:30 pm. No smoking inside. Guests allowed in the common area."
            />
          </div>
        ) : null}

        {stepId === 'photos' ? (
          <div className="mt-6 space-y-4">
            <p className="text-sm leading-7 text-muted">
              Add up to {LISTING_PHOTO_LIMITS.maxFiles} photos of the room, bathroom, kitchen and building entrance. JPG,
              PNG or WebP, up to 5 MB each. Large photos are resized on your device before upload.
            </p>
            <label
              htmlFor="listing-photo-input"
              className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-[1.5rem] border border-dashed border-foreground/25 bg-background/40 px-4 py-6 text-center text-sm text-muted transition-colors hover:border-accent/60 hover:text-foreground"
            >
              {uploading ? (
                <Loader2 className="size-5 animate-spin text-accent" aria-hidden />
              ) : (
                <ImagePlus className="size-5 text-accent" aria-hidden />
              )}
              <span>{uploading ? 'Uploading photos…' : 'Tap to choose photos'}</span>
              <span className="text-xs text-muted">
                {values.photos.length} of {LISTING_PHOTO_LIMITS.maxFiles} added
              </span>
              <input
                id="listing-photo-input"
                type="file"
                accept={LISTING_PHOTO_LIMITS.allowedMimeTypes.join(',')}
                multiple
                disabled={uploading || values.photos.length >= LISTING_PHOTO_LIMITS.maxFiles}
                onChange={(event) => {
                  void handleFiles(event.target.files)
                  event.target.value = ''
                }}
                className="sr-only"
              />
            </label>
            {uploadError ? <FormMessage>{uploadError}</FormMessage> : null}
            <FieldError id="listing-photos-error" message={visibleErrors.photos} />

            {values.photos.length > 0 ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {values.photos.map((photo, index) => (
                  <li
                    key={photo.path}
                    className="overflow-hidden rounded-[1.25rem] border border-foreground/10 bg-background/40"
                  >
                    <div className="relative aspect-[4/3] bg-surface-raised">
                      {photo.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={photo.url}
                          alt={`Listing photo ${index + 1}`}
                          className="absolute inset-0 size-full object-cover"
                        />
                      ) : null}
                      <span className="absolute left-3 top-3 rounded-full bg-background/80 px-2.5 py-1 text-[10px] font-semibold text-foreground">
                        {index === 0 ? 'Cover photo' : `Photo ${index + 1}`}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 p-3">
                      <button
                        type="button"
                        onClick={() => movePhoto(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move photo ${index + 1} earlier`}
                        className={buttonClass('ghost', 'min-h-10 px-3')}
                      >
                        <ArrowUp className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePhoto(index, 1)}
                        disabled={index === values.photos.length - 1}
                        aria-label={`Move photo ${index + 1} later`}
                        className={buttonClass('ghost', 'min-h-10 px-3')}
                      >
                        <ArrowDown className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePhoto(index)}
                        className={buttonClass('danger', 'ml-auto min-h-10 px-3.5')}
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl border border-foreground/10 bg-background/30 px-4 py-4 text-xs leading-6 text-muted">
                No photos yet. Listings with clear photos get more genuine enquiries, but you can
                add them later.
              </p>
            )}
          </div>
        ) : null}

        {stepId === 'surroundings' ? (
          <div className="mt-6 space-y-4">
            <p className="text-sm leading-7 text-muted">
              Add up to {SURROUNDINGS_LIMITS.maxTags} nearby landmarks or conveniences students care about.
              Pick from the suggestions or type your own.
            </p>
            <div className="flex flex-wrap gap-2">
              {SURROUNDINGS_SUGGESTIONS.map((tag) => {
                const selected = values.surroundings.includes(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleSuggestedTag(tag)}
                    aria-pressed={selected}
                    className={cn(
                      'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                      selected
                        ? 'border-accent/55 bg-accent/12 text-accent-strong'
                        : 'border-foreground/15 bg-background/40 text-muted hover:border-foreground/30 hover:text-foreground',
                    )}
                  >
                    {selected ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
                    {tag}
                  </button>
                )
              })}
            </div>

            <div>
              <label htmlFor="listing-custom-tag" className={labelClass}>
                Add a custom nearby place
              </label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  id="listing-custom-tag"
                  type="text"
                  maxLength={SURROUNDINGS_LIMITS.maxLength}
                  value={tagDraft}
                  onChange={(event) => setTagDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      addTag(tagDraft)
                    }
                  }}
                  placeholder="e.g. SRM main gate"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => addTag(tagDraft)}
                  disabled={!tagDraft.trim()}
                  className={buttonClass('secondary', 'shrink-0')}
                >
                  <Plus className="size-4" aria-hidden />
                  Add tag
                </button>
              </div>
              <FieldError id="listing-surroundings-error" message={visibleErrors.surroundings} />
            </div>

            {values.surroundings.length > 0 ? (
              <ul className="flex flex-wrap gap-2" aria-label="Selected surroundings tags">
                {values.surroundings.map((tag) => (
                  <li
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 py-1 pl-3.5 pr-1.5 text-xs font-medium text-accent-strong"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => patch({ surroundings: values.surroundings.filter((value) => value !== tag) })}
                      aria-label={`Remove ${tag}`}
                      className="grid size-7 place-items-center rounded-full transition-colors hover:bg-accent/20"
                    >
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {stepId === 'review' ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border border-warning/25 bg-warning/[0.07] px-4 py-3 text-xs leading-6 text-muted">
              When you edit an approved listing, it returns to Roomi review before going live again.
            </div>
            {errorCount > 0 ? (
              <FormMessage>Please fix the {errorCount === 1 ? 'highlighted field' : 'highlighted fields'}.</FormMessage>
            ) : null}

            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4">
                <dt className="text-[10.5px] uppercase tracking-[0.16em] text-muted">Title</dt>
                <dd className="mt-1 break-words text-sm font-medium">{values.title || 'Not added'}</dd>
              </div>
              <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4">
                <dt className="text-[10.5px] uppercase tracking-[0.16em] text-muted">College</dt>
                <dd className="mt-1 break-words text-sm font-medium">
                  {selectedCollege ? `${selectedCollege.name} — ${selectedCollege.city}` : 'Not selected'}
                </dd>
              </div>
              <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4">
                <dt className="text-[10.5px] uppercase tracking-[0.16em] text-muted">Location</dt>
                <dd className="mt-1 break-words text-sm font-medium">
                  {values.area || 'Area not added'}
                  <span className="block text-xs font-normal text-muted">{values.address || 'Address not added'}</span>
                </dd>
              </div>
              <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4">
                <dt className="text-[10.5px] uppercase tracking-[0.16em] text-muted">Rent & deposit</dt>
                <dd className="mt-1 text-sm font-medium">
                  ₹{values.monthlyRent || '0'} / month · deposit ₹{values.deposit || '0'}
                </dd>
              </div>
              <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4">
                <dt className="text-[10.5px] uppercase tracking-[0.16em] text-muted">Type & sharing</dt>
                <dd className="mt-1 text-sm font-medium">
                  {values.type} · {values.gender || 'Any'} · {values.occupancy.join(', ') || 'No sharing selected'}
                </dd>
              </div>
              <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4">
                <dt className="text-[10.5px] uppercase tracking-[0.16em] text-muted">Beds & photos</dt>
                <dd className="mt-1 text-sm font-medium">
                  {values.totalBeds || '1'} total beds · {values.photos.length} photo
                  {values.photos.length === 1 ? '' : 's'} · {values.surroundings.length} surroundings
                </dd>
              </div>
              <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4 sm:col-span-2">
                <dt className="text-[10.5px] uppercase tracking-[0.16em] text-muted">Amenities</dt>
                <dd className="mt-1 text-sm font-medium">
                  {AMENITIES.filter((amenity) => values.amenities[amenity.key])
                    .map((amenity) => amenity.label)
                    .join(', ') || 'No amenities selected'}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap gap-3">
              <StepSubmitButton intent="pending" label={listingId ? 'Submit for review' : 'Submit for review'} variant="primary" />
              <StepSubmitButton intent="draft" label="Save as draft" variant="secondary" />
            </div>
          </div>
        ) : null}

        {stepId !== 'review' ? (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-foreground/10 pt-5">
            <button
              type="button"
              onClick={goBack}
              disabled={stepIndex === 0}
              className={buttonClass('ghost', stepIndex === 0 ? 'opacity-40' : '')}
            >
              <ArrowLeft className="size-4" aria-hidden />
              Back
            </button>
            <div className="flex flex-wrap items-center gap-3">
              <Link href={listingId ? `/owner/listings/${listingId}` : '/owner/listings'} className="text-xs font-medium text-muted underline underline-offset-4 hover:text-foreground">
                Cancel
              </Link>
              <button type="button" onClick={goNext} className={buttonClass('primary')}>
                Continue to{' '}
                {LISTING_FORM_STEPS[Math.min(stepIndex + 1, LISTING_FORM_STEPS.length - 1)]?.label ??
                  'next step'}
                <ArrowRight className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 border-t border-foreground/10 pt-5">
            <button type="button" onClick={goBack} className={buttonClass('ghost')}>
              <ArrowLeft className="size-4" aria-hidden />
              Back to surroundings
            </button>
          </div>
        )}
      </section>

      {uploading ? (
        <p className="text-xs text-muted" role="status" aria-live="polite">
          Uploading photos, please wait before submitting…
        </p>
      ) : null}
    </form>
  )
}
