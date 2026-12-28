import { FormMessage } from '@/components/ui/form-message'
import type { Feedback } from '@/lib/dashboard'

/** Renders a ?notice= / ?error= message from readFeedback(). */
export function FeedbackMessage({ feedback }: { feedback: Feedback | null }) {
  if (!feedback) return null
  return (
    <FormMessage tone={feedback.tone} className="mb-6">
      {feedback.message}
    </FormMessage>
  )
}
