import { ChoiceChips } from '@/components/choice-chips';
import { Sheet } from '@/components/messages/sheet';
import { UserAvatar } from '@/components/messages/user-avatar';
import { RatingStars } from '@/components/visits/rating-stars';
import { DayStrip, SlotsLoading, TimeGrid, useSlots } from '@/components/visits/slot-picker';
import { VisitStatusBadge } from '@/components/visits/visit-status-badge';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { openVisitConversation, openVisitDirections } from '@/hooks/use-visit-navigation';
import { formatPrice } from '@/lib/listing-form';
import { dateTimeLabel, durationLabel, timeLabel } from '@/lib/visit-time';
import {
  DECISION_LABELS,
  REVIEW_CRITERIA,
  STATUS_LABELS,
  fetchReview,
  fetchVisitHistory,
  fetchVisitLocation,
  runVisitAction,
  saveReview,
  type HistoryEntry,
  type VisitAction,
  type VisitReview,
} from '@/lib/visits';
import { useVisits } from '@/providers/visits-provider';
import type { VisitDecision } from '@/types/visit';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, CalendarClock, ChevronRight, Home, MapPin, MessageCircle, Navigation } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ACTION_LABELS: Record<string, string> = {
  request: 'Demande envoyée',
  accept: 'Visite confirmée',
  reject: 'Demande refusée',
  propose: 'Nouvel horaire proposé',
  accept_proposal: 'Nouvel horaire accepté',
  decline_proposal: 'Proposition refusée',
  cancel: 'Visite annulée',
  complete: 'Visite effectuée',
  no_show: 'Absence signalée',
};

const EMPTY_REVIEW: VisitReview = { ratings: {}, notes: '', pros: '', cons: '', decision: null };

function Button({ label, onPress, tone = 'muted', busy = false }: { label: string; onPress: () => void; tone?: 'primary' | 'muted' | 'danger'; busy?: boolean }) {
  const bg = { primary: 'bg-primary', muted: 'bg-muted', danger: 'bg-destructive/10' }[tone];
  const fg = { primary: 'text-primary-foreground', muted: 'text-foreground', danger: 'text-destructive' }[tone];
  return (
    <Pressable onPress={onPress} disabled={busy} className={`flex-row items-center justify-center gap-2 rounded-full py-3.5 active:opacity-80 ${bg}`}>
      {busy && <ActivityIndicator />}
      <Text className={`font-semibold ${fg}`}>{label}</Text>
    </Pressable>
  );
}

export default function VisitDetailsScreen() {
  const { id, action: initialAction } = useLocalSearchParams<{ id: string; action?: 'propose' | 'reject' }>();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const { visits, hasLoadedOnce, refresh, userId } = useVisits();
  const visit = visits.find((item) => item.id === id) ?? null;

  const [history, setHistory] = React.useState<HistoryEntry[]>([]);
  const [address, setAddress] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<VisitAction | null>(null);
  const [isRescheduleOpen, setIsRescheduleOpen] = React.useState(initialAction === 'propose');
  const [reasonFor, setReasonFor] = React.useState<'reject' | 'cancel' | null>(initialAction === 'reject' ? 'reject' : null);
  const [reason, setReason] = React.useState('');
  const [review, setReview] = React.useState<VisitReview>(EMPTY_REVIEW);
  const [reviewSaved, setReviewSaved] = React.useState(false);
  const [isSavingReview, setIsSavingReview] = React.useState(false);

  const isBooked = visit?.status === 'confirmed' || visit?.status === 'reschedule_requested';

  React.useEffect(() => {
    if (!visit) return;
    fetchVisitHistory(visit.id).then((result) => result.ok && setHistory(result.data));
    if (isBooked) fetchVisitLocation(visit.id).then((location) => setAddress(location?.address ?? null));
    else setAddress(null);
  }, [visit, isBooked]);

  React.useEffect(() => {
    if (visit && !visit.iAmOwner && visit.status === 'completed') {
      fetchReview(visit.id).then((saved) => saved && setReview(saved));
    }
  }, [visit]);

  async function act(action: VisitAction, options: { startsAt?: string; reason?: string } = {}) {
    if (!visit || busy) return;
    setBusy(action);
    const result = await runVisitAction(visit.id, action, options);
    setBusy(null);
    if (!result.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      Alert.alert('Visite', result.message);
      return false;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await refresh();
    return true;
  }

  if (!visit) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-background px-10">
        {hasLoadedOnce ? (
          <>
            <Text className="text-center text-base font-semibold text-foreground">Visite introuvable</Text>
            <Button label="Retour" onPress={() => router.back()} />
          </>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
      </View>
    );
  }

  const me = userId ?? '';
  const isFuture = new Date(visit.startsAt).getTime() > Date.now();
  const canOpenListing = !!visit.listingId && (visit.listingStatus === 'published' || visit.iAmOwner);
  const firstName = visit.otherFullName.split(' ')[0];
  const ratingValues = Object.values(review.ratings).filter((value): value is number => typeof value === 'number');
  const average = ratingValues.length ? Math.round((ratingValues.reduce((sum, value) => sum + value, 0) / ratingValues.length) * 10) / 10 : null;

  async function submitReview() {
    if (!visit || isSavingReview) return;
    setIsSavingReview(true);
    const result = await saveReview(visit.id, me, review);
    setIsSavingReview(false);
    if (!result.ok) return Alert.alert('Évaluation', result.message);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setReviewSaved(true);
    refresh();
  }

  function shareDecision(decision: VisitDecision) {
    const text = {
      interested: `Bonjour, suite à la visite de « ${visit?.listingTitle ?? 'votre logement'} », je suis intéressé. Pouvons-nous parler de la suite ?`,
      thinking: `Bonjour, merci pour la visite de « ${visit?.listingTitle ?? 'votre logement'} ». Je prends quelques jours pour réfléchir.`,
      not_interested: `Bonjour, merci pour la visite de « ${visit?.listingTitle ?? 'votre logement'} ». Je ne vais pas donner suite.`,
    }[decision];
    // Opens the chat with an editable draft: nothing is sent without the tenant pressing "send".
    if (visit?.listingId) router.push({ pathname: '/conversation/[id]', params: { id: 'new', listingId: visit.listingId, prefill: text } });
  }

  return (
    <View className="flex-1 bg-background">
      <View style={{ paddingTop: insets.top + 6 }} className="flex-row items-center gap-2 border-b border-border/60 px-3 pb-3">
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/visits'))} hitSlop={8} accessibilityLabel="Retour" className="h-10 w-10 items-center justify-center rounded-full active:bg-muted">
          <ArrowLeft size={22} color={colors.foreground} />
        </Pressable>
        <Text className="flex-1 text-base font-semibold text-foreground">Détails de la visite</Text>
        <VisitStatusBadge status={visit.status} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40, gap: 20 }} keyboardShouldPersistTaps="handled">
        {/* Listing */}
        <Animated.View entering={reduced ? undefined : FadeIn.duration(240)}>
          <Pressable disabled={!canOpenListing} onPress={() => visit.listingId && router.push({ pathname: '/listing/[id]', params: { id: visit.listingId } })} className="flex-row items-center gap-3.5 active:opacity-80">
            {visit.listingPhotoUrl ? (
              <Image source={visit.listingPhotoUrl} style={{ width: 76, height: 76, borderRadius: 18 }} contentFit="cover" />
            ) : (
              <View style={{ width: 76, height: 76, borderRadius: 18 }} className="items-center justify-center bg-secondary">
                <Home size={26} color={colors.primary} />
              </View>
            )}
            <View className="flex-1">
              <Text numberOfLines={2} className="text-base font-semibold text-foreground">
                {visit.listingTitle ?? 'Annonce supprimée'}
              </Text>
              <Text className="text-xs text-muted-foreground">{[visit.listingNeighbourhood, visit.listingCity].filter(Boolean).join(', ')}</Text>
              {visit.listingMonthlyRent != null && <Text className="text-sm font-semibold text-foreground">{formatPrice(visit.listingMonthlyRent)} / mois</Text>}
            </View>
            {canOpenListing && <ChevronRight size={18} color={colors.mutedForeground} />}
          </Pressable>
        </Animated.View>

        {/* When */}
        <Animated.View entering={reduced ? undefined : FadeInDown.duration(260).delay(60)} className="gap-3 rounded-3xl bg-muted p-4">
          <View className="flex-row items-center gap-3">
            <CalendarClock size={20} color={colors.primary} />
            <View className="flex-1">
              <Text className="font-semibold text-foreground">{dateTimeLabel(visit.startsAt)}</Text>
              <Text className="text-xs text-muted-foreground">
                Jusqu’à {timeLabel(visit.endsAt)} · {durationLabel(visit.startsAt, visit.endsAt)}
              </Text>
            </View>
          </View>
          {isBooked && (
            <View className="flex-row items-center gap-3">
              <MapPin size={20} color={colors.primary} />
              <Text className="flex-1 text-sm text-foreground">{address ?? 'Adresse non renseignée par le propriétaire'}</Text>
            </View>
          )}
          {visit.status === 'reschedule_requested' && visit.proposedStartsAt && (
            <View className="rounded-2xl bg-amber-500/10 p-3">
              <Text className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                {visit.proposedBy === me ? 'Vous avez proposé' : `${firstName} propose`} : {dateTimeLabel(visit.proposedStartsAt)}
              </Text>
              <Text className="mt-0.5 text-xs text-amber-700/80 dark:text-amber-400/80">L’horaire actuel reste réservé tant que la proposition n’est pas acceptée.</Text>
            </View>
          )}
          {!!visit.message && <Text className="text-sm italic text-muted-foreground">« {visit.message} »</Text>}
          {!!visit.statusReason && <Text className="text-sm text-muted-foreground">Motif : {visit.statusReason}</Text>}
        </Animated.View>

        {/* Person */}
        <View className="flex-row items-center gap-3">
          <UserAvatar name={visit.otherFullName} avatarUrl={visit.otherAvatarUrl} size={44} />
          <View className="flex-1">
            <Text className="text-xs text-muted-foreground">{visit.iAmOwner ? 'Locataire' : 'Propriétaire'}</Text>
            <Text className="font-semibold text-foreground">{visit.otherFullName}</Text>
          </View>
          <Pressable onPress={() => openVisitConversation(visit)} accessibilityLabel="Message" className="h-11 w-11 items-center justify-center rounded-full bg-muted">
            <MessageCircle size={19} color={colors.foreground} />
          </Pressable>
          {visit.status === 'confirmed' && isFuture && visit.listingId && (
            <Pressable onPress={() => openVisitDirections(visit)} accessibilityLabel="Itinéraire" className="h-11 w-11 items-center justify-center rounded-full bg-primary">
              <Navigation size={18} color={colors.primaryForeground} />
            </Pressable>
          )}
        </View>

        {/* Actions: only those allowed for this role and status (the database checks them again). */}
        <View className="gap-2.5">
          {visit.iAmOwner && visit.status === 'pending' && isFuture && (
            <>
              <Button tone="primary" label="Accepter la visite" busy={busy === 'accept'} onPress={() => act('accept')} />
              <Button label="Proposer un autre horaire" onPress={() => setIsRescheduleOpen(true)} />
              <Button tone="danger" label="Refuser" onPress={() => setReasonFor('reject')} />
            </>
          )}
          {!visit.iAmOwner && visit.status === 'pending' && (
            <>
              <Button label="Modifier l’horaire" onPress={() => setIsRescheduleOpen(true)} />
              <Button tone="danger" label="Annuler ma demande" onPress={() => setReasonFor('cancel')} />
            </>
          )}
          {visit.status === 'reschedule_requested' && visit.proposedBy !== me && (
            <>
              <Button tone="primary" label="Accepter le nouvel horaire" busy={busy === 'accept_proposal'} onPress={() => act('accept_proposal')} />
              <Button label="Garder l’horaire actuel" busy={busy === 'decline_proposal'} onPress={() => act('decline_proposal')} />
            </>
          )}
          {visit.status === 'reschedule_requested' && visit.proposedBy === me && (
            <Button label="Retirer ma proposition" busy={busy === 'decline_proposal'} onPress={() => act('decline_proposal')} />
          )}
          {visit.status === 'confirmed' && isFuture && <Button label="Proposer un autre horaire" onPress={() => setIsRescheduleOpen(true)} />}
          {isBooked && isFuture && <Button tone="danger" label="Annuler la visite" onPress={() => setReasonFor('cancel')} />}
          {isBooked && !isFuture && (
            <>
              <Button tone="primary" label="Marquer comme effectuée" busy={busy === 'complete'} onPress={() => act('complete')} />
              {visit.iAmOwner && (
                <Button
                  label="Signaler une absence"
                  busy={busy === 'no_show'}
                  onPress={() =>
                    Alert.alert('Signaler une absence ?', `${firstName} n’est pas venu à la visite.`, [
                      { text: 'Annuler', style: 'cancel' },
                      { text: 'Signaler', style: 'destructive', onPress: () => act('no_show') },
                    ])
                  }
                />
              )}
            </>
          )}
        </View>

        {/* Private review (tenant, after the visit) */}
        {!visit.iAmOwner && visit.status === 'completed' && (
          <Animated.View entering={reduced ? undefined : FadeInDown.duration(260)} className="gap-3 rounded-3xl border border-border/60 p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-lg font-semibold text-foreground">Mon évaluation</Text>
              <Text className="text-sm font-semibold text-primary">{average != null ? `${average.toString().replace('.', ',')} / 5` : 'Non notée'}</Text>
            </View>
            <Text className="text-xs text-muted-foreground">Privée : visible uniquement par vous, jamais par le propriétaire.</Text>
            {REVIEW_CRITERIA.map((criterion) => (
              <RatingStars
                key={criterion.key}
                label={criterion.label}
                value={review.ratings[criterion.key]}
                onChange={(value) => {
                  setReviewSaved(false);
                  setReview((current) => ({ ...current, ratings: { ...current.ratings, [criterion.key]: value } }));
                }}
              />
            ))}
            {(['pros', 'cons', 'notes'] as const).map((field) => (
              <TextInput
                key={field}
                value={review[field]}
                onChangeText={(text) => {
                  setReviewSaved(false);
                  setReview((current) => ({ ...current, [field]: text }));
                }}
                placeholder={{ pros: 'Points positifs', cons: 'Points négatifs', notes: 'Notes personnelles' }[field]}
                placeholderTextColor={colors.mutedForeground}
                multiline
                className="min-h-[56px] rounded-2xl bg-muted px-4 py-3 text-[15px] text-foreground"
                style={{ textAlignVertical: 'top' }}
              />
            ))}
            <Text className="pt-1 text-sm font-semibold text-foreground">Ma décision</Text>
            <ChoiceChips<VisitDecision>
              value={review.decision ? [review.decision] : []}
              onChange={(decision) => {
                setReviewSaved(false);
                setReview((current) => ({ ...current, decision: current.decision === decision ? null : decision }));
              }}
              options={(Object.keys(DECISION_LABELS) as VisitDecision[]).map((key) => ({ label: DECISION_LABELS[key], value: key }))}
            />
            <Button tone="primary" label={reviewSaved ? 'Enregistrée ✓' : 'Enregistrer mon évaluation'} busy={isSavingReview} onPress={submitReview} />
            {review.decision && reviewSaved && visit.listingId && (
              <Button label="Informer le propriétaire de ma décision" onPress={() => review.decision && shareDecision(review.decision)} />
            )}
          </Animated.View>
        )}

        {/* History */}
        {history.length > 0 && (
          <View className="gap-3">
            <Text className="text-base font-semibold text-foreground">Historique</Text>
            {history.map((entry, index) => (
              <View key={entry.id} className="flex-row gap-3">
                <View className="items-center">
                  <View className={`mt-1 h-2.5 w-2.5 rounded-full ${index === history.length - 1 ? 'bg-primary' : 'bg-muted-foreground/40'}`} />
                  {index < history.length - 1 && <View className="w-px flex-1 bg-border" />}
                </View>
                <View className="flex-1 pb-3">
                  <Text className="text-sm font-medium text-foreground">
                    {ACTION_LABELS[entry.action] ?? STATUS_LABELS[entry.toStatus]}
                    <Text className="text-xs font-normal text-muted-foreground"> · {entry.actorId === me ? 'vous' : firstName}</Text>
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    {dateTimeLabel(entry.createdAt)}
                    {entry.action === 'propose' || entry.action === 'request' ? ` · pour le ${dateTimeLabel(entry.startsAt)}` : ''}
                  </Text>
                  {!!entry.note && <Text className="text-xs italic text-muted-foreground">« {entry.note} »</Text>}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <RescheduleSheet
        visible={isRescheduleOpen}
        listingId={visit.listingId}
        title={!visit.iAmOwner && visit.status === 'pending' ? 'Modifier l’horaire' : 'Proposer un autre horaire'}
        onClose={() => setIsRescheduleOpen(false)}
        onConfirm={async (startsAt) => {
          const done = await act('propose', { startsAt });
          if (done) setIsRescheduleOpen(false);
        }}
        busy={busy === 'propose'}
      />

      <Sheet visible={reasonFor !== null} onClose={() => setReasonFor(null)} title={reasonFor === 'reject' ? 'Refuser la demande' : 'Annuler la visite'}>
        <View className="gap-3 pt-3">
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Motif (facultatif), visible par l’autre personne"
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={500}
            className="min-h-[80px] rounded-2xl bg-muted px-4 py-3 text-[15px] text-foreground"
            style={{ textAlignVertical: 'top' }}
          />
          <Button
            tone="danger"
            label={reasonFor === 'reject' ? 'Refuser la demande' : 'Confirmer l’annulation'}
            busy={busy === 'reject' || busy === 'cancel'}
            onPress={async () => {
              if (!reasonFor) return;
              const done = await act(reasonFor, { reason });
              if (done) {
                setReasonFor(null);
                setReason('');
              }
            }}
          />
        </View>
      </Sheet>
    </View>
  );
}

function RescheduleSheet({
  visible,
  listingId,
  title,
  onClose,
  onConfirm,
  busy,
}: {
  visible: boolean;
  listingId: string | null;
  title: string;
  onClose: () => void;
  onConfirm: (startsAt: string) => void;
  busy: boolean;
}) {
  const slots = useSlots(listingId, visible);
  const [day, setDay] = React.useState<string | null>(null);
  const [startsAt, setStartsAt] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (visible) {
      setDay(null);
      setStartsAt(null);
    }
  }, [visible]);

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View className="gap-4 pb-2 pt-3">
        {!listingId ? (
          <Text className="text-sm text-muted-foreground">L’annonce n’existe plus : impossible de choisir un nouveau créneau.</Text>
        ) : slots.isLoading ? (
          <SlotsLoading />
        ) : (
          <>
            {slots.freeMode && <Text className="text-xs text-muted-foreground">Aucune disponibilité définie : choisissez un horaire, l’autre personne devra l’accepter.</Text>}
            <DayStrip slots={slots} value={day} onChange={(next) => { setDay(next); setStartsAt(null); }} />
            {day && (
              <ScrollView style={{ maxHeight: 260 }} showsVerticalScrollIndicator={false}>
                <TimeGrid slots={slots} day={day} value={startsAt} onChange={setStartsAt} />
              </ScrollView>
            )}
            <Pressable disabled={!startsAt || busy} onPress={() => startsAt && onConfirm(startsAt)} className={`flex-row items-center justify-center gap-2 rounded-full py-4 ${startsAt ? 'bg-primary' : 'bg-muted'}`}>
              {busy && <ActivityIndicator />}
              <Text className={`font-semibold ${startsAt ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                {startsAt ? `Proposer le ${dateTimeLabel(startsAt)}` : 'Choisissez un créneau'}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </Sheet>
  );
}
