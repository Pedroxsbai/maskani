// Statuses stored in public.visits (see supabase/migrations/20261219000000_visits.sql).
type VisitStatus =
  | 'pending'
  | 'confirmed'
  | 'reschedule_requested'
  | 'rejected'
  | 'cancelled'
  | 'completed'
  | 'no_show';

type Visit = {
  id: string;
  listingId: string | null;
  tenantId: string;
  ownerId: string;
  startsAt: string;
  endsAt: string;
  message: string | null;
  status: VisitStatus;
  createdAt: string;
  updatedAt: string;
};

/** Tenant's personal choice after a visit (private). */
type VisitDecision = 'interested' | 'thinking' | 'not_interested';

export type { Visit, VisitDecision, VisitStatus };
