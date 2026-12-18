import { supabase } from '@/lib/supabase';
import type { Result } from '@/lib/messages';
import type { PropertyType } from '@/types/listing';
import type { VisitDecision, VisitStatus } from '@/types/visit';
import type { PostgrestError } from '@supabase/supabase-js';

const PHOTO_BUCKET = 'listing-photos';

/** One visit with what the screens need (get_my_visits(): one request for all). */
type VisitSummary = {
  id: string;
  listingId: string | null;
  tenantId: string;
  ownerId: string;
  startsAt: string;
  endsAt: string;
  status: VisitStatus;
  message: string | null;
  statusReason: string | null;
  proposedStartsAt: string | null;
  proposedEndsAt: string | null;
  proposedBy: string | null;
  createdAt: string;
  updatedAt: string;
  iAmOwner: boolean;
  otherUserId: string;
  otherFullName: string;
  otherAvatarUrl: string | null;
  listingTitle: string | null;
  listingPropertyType: PropertyType | null;
  listingCity: string | null;
  listingNeighbourhood: string | null;
  listingMonthlyRent: number | null;
  listingSurfaceArea: number | null;
  listingBedrooms: number | null;
  listingStatus: string | null;
  listingPhotoUrl: string | null;
  reviewAverage: number | null;
  reviewDecision: VisitDecision | null;
};

type VisitAction =
  | 'accept'
  | 'reject'
  | 'propose'
  | 'accept_proposal'
  | 'decline_proposal'
  | 'cancel'
  | 'complete'
  | 'no_show';

type Slot = { startsAt: string; endsAt: string };

type AvailabilityRule = { weekday: number; start: string; end: string };
type AvailabilitySettings = { slotMinutes: number; bufferMinutes: number; rules: AvailabilityRule[]; daysOff: string[] };

type HistoryEntry = { id: string; actorId: string | null; action: string; toStatus: VisitStatus; startsAt: string; note: string | null; createdAt: string };

const REVIEW_CRITERIA = [
  { key: 'cleanliness', label: 'Propreté' },
  { key: 'condition', label: 'État général' },
  { key: 'neighbourhood', label: 'Quartier' },
  { key: 'safety', label: 'Sécurité ressentie' },
  { key: 'brightness', label: 'Luminosité' },
  { key: 'soundproofing', label: 'Isolation sonore' },
  { key: 'equipment', label: 'Équipements' },
  { key: 'value_for_money', label: 'Rapport qualité/prix' },
  { key: 'transport', label: 'Proximité des transports' },
  { key: 'overall', label: 'Impression générale' },
] as const;

type ReviewCriterion = (typeof REVIEW_CRITERIA)[number]['key'];
type VisitReview = {
  ratings: Partial<Record<ReviewCriterion, number>>;
  notes: string;
  pros: string;
  cons: string;
  decision: VisitDecision | null;
};

const STATUS_LABELS: Record<VisitStatus, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  reschedule_requested: 'Report proposé',
  rejected: 'Refusée',
  cancelled: 'Annulée',
  completed: 'Terminée',
  no_show: 'Absence',
};

const DECISION_LABELS: Record<VisitDecision, string> = {
  interested: 'Je suis intéressé',
  thinking: 'Je vais réfléchir',
  not_interested: 'Pas intéressé',
};

/** Booked = the slot is reserved for both people. */
const BOOKED: VisitStatus[] = ['confirmed', 'reschedule_requested'];
const ACTIVE: VisitStatus[] = ['pending', 'confirmed', 'reschedule_requested'];

function toError(error: PostgrestError | null | undefined, fallback: string): string {
  if (error?.code === 'PGRST202' || error?.code === '42P01' || error?.code === '42883') {
    return 'Les visites ne sont pas encore activées sur le serveur.';
  }
  // Messages written for users by the database functions (French).
  if (error && ['22023', '23505', '23P01', 'P0002', '42501'].includes(error.code ?? '')) return error.message;
  if (error?.message?.toLowerCase().includes('network')) return 'Connexion impossible. Vérifiez votre accès à Internet.';
  return fallback;
}

type VisitRow = {
  id: string;
  listing_id: string | null;
  tenant_id: string;
  owner_id: string;
  starts_at: string;
  ends_at: string;
  status: VisitStatus;
  message: string | null;
  status_reason: string | null;
  proposed_starts_at: string | null;
  proposed_ends_at: string | null;
  proposed_by: string | null;
  created_at: string;
  updated_at: string;
  i_am_owner: boolean;
  other_user_id: string;
  other_full_name: string;
  other_avatar_url: string | null;
  listing_title: string | null;
  listing_property_type: string | null;
  listing_city: string | null;
  listing_neighbourhood: string | null;
  listing_monthly_rent: number | string | null;
  listing_surface_area: number | string | null;
  listing_bedrooms: number | null;
  listing_status: string | null;
  listing_photo_path: string | null;
  review_average: number | string | null;
  review_decision: VisitDecision | null;
};

const num = (value: number | string | null) => (value === null || value === undefined ? null : Number(value));

function toSummary(row: VisitRow): VisitSummary {
  return {
    id: row.id,
    listingId: row.listing_id,
    tenantId: row.tenant_id,
    ownerId: row.owner_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    message: row.message,
    statusReason: row.status_reason,
    proposedStartsAt: row.proposed_starts_at,
    proposedEndsAt: row.proposed_ends_at,
    proposedBy: row.proposed_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    iAmOwner: row.i_am_owner,
    otherUserId: row.other_user_id,
    otherFullName: row.other_full_name?.trim() || 'Utilisateur',
    otherAvatarUrl: row.other_avatar_url,
    listingTitle: row.listing_title,
    listingPropertyType: (row.listing_property_type as PropertyType | null) ?? null,
    listingCity: row.listing_city,
    listingNeighbourhood: row.listing_neighbourhood,
    listingMonthlyRent: num(row.listing_monthly_rent),
    listingSurfaceArea: num(row.listing_surface_area),
    listingBedrooms: row.listing_bedrooms,
    listingStatus: row.listing_status,
    listingPhotoUrl: row.listing_photo_path
      ? supabase.storage.from(PHOTO_BUCKET).getPublicUrl(row.listing_photo_path).data.publicUrl
      : null,
    reviewAverage: num(row.review_average),
    reviewDecision: row.review_decision,
  };
}

async function fetchVisits(): Promise<Result<VisitSummary[]>> {
  const { data, error } = await supabase.rpc('get_my_visits');
  if (error) return { ok: false, message: toError(error, 'Impossible de charger vos visites.') };
  return { ok: true, data: ((data ?? []) as VisitRow[]).map(toSummary) };
}

async function fetchAvailableSlots(listingId: string, fromDay: string, days = 21): Promise<Result<Slot[]>> {
  const { data, error } = await supabase.rpc('get_available_slots', { p_listing_id: listingId, p_from: fromDay, p_days: days });
  if (error) return { ok: false, message: toError(error, 'Impossible de charger les créneaux.') };
  return {
    ok: true,
    data: ((data ?? []) as { starts_at: string; ends_at: string }[]).map((row) => ({ startsAt: row.starts_at, endsAt: row.ends_at })),
  };
}

async function requestVisit(listingId: string, startsAt: string, message: string): Promise<Result<string>> {
  const { data, error } = await supabase.rpc('request_visit', {
    p_listing_id: listingId,
    p_starts_at: startsAt,
    p_message: message.trim() || null,
  });
  if (error || !data) return { ok: false, message: toError(error, 'La demande n’a pas pu être envoyée.') };
  return { ok: true, data: data as string };
}

async function runVisitAction(
  visitId: string,
  action: VisitAction,
  options: { startsAt?: string; reason?: string } = {}
): Promise<Result<null>> {
  const { error } = await supabase.rpc('visit_action', {
    p_visit_id: visitId,
    p_action: action,
    p_starts_at: options.startsAt ?? null,
    p_reason: options.reason?.trim() || null,
  });
  if (error) return { ok: false, message: toError(error, 'L’action n’a pas pu être enregistrée.') };
  return { ok: true, data: null };
}

async function fetchVisitHistory(visitId: string): Promise<Result<HistoryEntry[]>> {
  const { data, error } = await supabase
    .from('visit_status_history')
    .select('id, actor_id, action, to_status, starts_at, note, created_at')
    .eq('visit_id', visitId)
    .order('created_at', { ascending: true });
  if (error) return { ok: false, message: toError(error, 'Historique indisponible.') };
  return {
    ok: true,
    data: (data ?? []).map((row) => ({
      id: row.id as string,
      actorId: row.actor_id as string | null,
      action: row.action as string,
      toStatus: row.to_status as VisitStatus,
      startsAt: row.starts_at as string,
      note: row.note as string | null,
      createdAt: row.created_at as string,
    })),
  };
}

/** Exact place of a booked visit (null when not allowed or not set by the owner). */
async function fetchVisitLocation(
  visitId: string
): Promise<{ latitude: number | null; longitude: number | null; address: string | null } | null> {
  const { data } = await supabase.rpc('get_visit_location', { p_visit_id: visitId });
  const row = ((data ?? []) as { latitude: number | null; longitude: number | null; exact_address: string | null }[])[0];
  if (!row) return null;
  return { latitude: row.latitude, longitude: row.longitude, address: row.exact_address };
}

async function fetchReview(visitId: string): Promise<VisitReview | null> {
  const { data } = await supabase.from('visit_reviews').select('*').eq('visit_id', visitId).maybeSingle();
  if (!data) return null;
  const ratings: VisitReview['ratings'] = {};
  for (const { key } of REVIEW_CRITERIA) {
    const value = (data as Record<string, unknown>)[key];
    if (typeof value === 'number') ratings[key] = value;
  }
  return {
    ratings,
    notes: (data.notes as string | null) ?? '',
    pros: (data.pros as string | null) ?? '',
    cons: (data.cons as string | null) ?? '',
    decision: (data.decision as VisitDecision | null) ?? null,
  };
}

async function saveReview(visitId: string, tenantId: string, review: VisitReview): Promise<Result<null>> {
  const row: Record<string, unknown> = {
    visit_id: visitId,
    tenant_id: tenantId,
    notes: review.notes.trim() || null,
    pros: review.pros.trim() || null,
    cons: review.cons.trim() || null,
    decision: review.decision,
    updated_at: new Date().toISOString(),
  };
  // A criterion left empty stays NULL: it is "not rated", never 0.
  for (const { key } of REVIEW_CRITERIA) row[key] = review.ratings[key] ?? null;
  const { error } = await supabase.from('visit_reviews').upsert(row, { onConflict: 'visit_id' });
  if (error) return { ok: false, message: toError(error, 'L’évaluation n’a pas pu être enregistrée.') };
  return { ok: true, data: null };
}

async function fetchAvailability(ownerId: string): Promise<Result<AvailabilitySettings>> {
  const [settings, rules, daysOff] = await Promise.all([
    supabase.from('visit_settings').select('slot_minutes, buffer_minutes').eq('owner_id', ownerId).maybeSingle(),
    supabase.from('visit_availability').select('weekday, start_time, end_time').eq('owner_id', ownerId).order('weekday'),
    supabase.from('visit_availability_exceptions').select('day').eq('owner_id', ownerId).order('day'),
  ]);
  const error = settings.error ?? rules.error ?? daysOff.error;
  if (error) return { ok: false, message: toError(error, 'Impossible de charger vos disponibilités.') };
  return {
    ok: true,
    data: {
      slotMinutes: (settings.data?.slot_minutes as number | undefined) ?? 30,
      bufferMinutes: (settings.data?.buffer_minutes as number | undefined) ?? 0,
      rules: (rules.data ?? []).map((row) => ({
        weekday: row.weekday as number,
        start: String(row.start_time).slice(0, 5),
        end: String(row.end_time).slice(0, 5),
      })),
      daysOff: (daysOff.data ?? []).map((row) => String(row.day)),
    },
  };
}

async function saveAvailability(slotMinutes: number, bufferMinutes: number, rules: AvailabilityRule[]): Promise<Result<null>> {
  const { error } = await supabase.rpc('save_visit_availability', {
    p_slot_minutes: slotMinutes,
    p_buffer_minutes: bufferMinutes,
    p_rules: rules,
  });
  if (error) return { ok: false, message: toError(error, 'Vos disponibilités n’ont pas pu être enregistrées.') };
  return { ok: true, data: null };
}

async function setDayOff(ownerId: string, day: string, off: boolean): Promise<Result<null>> {
  const { error } = off
    ? await supabase.from('visit_availability_exceptions').insert({ owner_id: ownerId, day })
    : await supabase.from('visit_availability_exceptions').delete().eq('owner_id', ownerId).eq('day', day);
  if (error) return { ok: false, message: toError(error, 'La journée n’a pas pu être modifiée.') };
  return { ok: true, data: null };
}

/** Visits that wait for the signed-in user (badge on the Visites tab). */
function needsMyAction(visit: VisitSummary, userId: string): boolean {
  if (visit.status === 'pending') return visit.iAmOwner && new Date(visit.startsAt).getTime() > Date.now();
  if (visit.status === 'reschedule_requested') return visit.proposedBy !== userId;
  return false;
}

export {
  ACTIVE,
  BOOKED,
  DECISION_LABELS,
  REVIEW_CRITERIA,
  STATUS_LABELS,
  fetchAvailability,
  fetchAvailableSlots,
  fetchReview,
  fetchVisitHistory,
  fetchVisitLocation,
  fetchVisits,
  needsMyAction,
  requestVisit,
  runVisitAction,
  saveAvailability,
  saveReview,
  setDayOff,
};
export type { AvailabilityRule, AvailabilitySettings, HistoryEntry, ReviewCriterion, Slot, VisitAction, VisitReview, VisitSummary };
