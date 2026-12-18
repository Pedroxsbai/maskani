import { PressableScale } from '@/components/messages/pressable-scale';
import { UserAvatar } from '@/components/messages/user-avatar';
import { VisitStatusBadge } from '@/components/visits/visit-status-badge';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { formatPrice } from '@/lib/listing-form';
import { dayLabel, dayKeyOf, timeLabel } from '@/lib/visit-time';
import { DECISION_LABELS, type VisitSummary } from '@/lib/visits';
import { Image } from 'expo-image';
import { CalendarClock, Check, Home, MessageCircle, MoreHorizontal, Navigation, RefreshCw, X } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

type VisitCardProps = {
  visit: VisitSummary;
  userId: string;
  onPress: (visit: VisitSummary) => void;
  onMessage: (visit: VisitSummary) => void;
  onDirections: (visit: VisitSummary) => void;
  onAccept: (visit: VisitSummary) => void;
  onReschedule: (visit: VisitSummary) => void;
  onReject: (visit: VisitSummary) => void;
};

function ActionButton({ icon, label, onPress, tone = 'muted' }: { icon: React.ReactNode; label: string; onPress: () => void; tone?: 'primary' | 'muted' | 'danger' }) {
  const classes = {
    primary: 'bg-primary',
    muted: 'bg-muted',
    danger: 'bg-destructive/10',
  }[tone];
  const text = { primary: 'text-primary-foreground', muted: 'text-foreground', danger: 'text-destructive' }[tone];
  return (
    <PressableScale onPress={onPress} scaleTo={0.95} accessibilityRole="button" accessibilityLabel={label} className={`h-10 flex-1 flex-row items-center justify-center gap-1.5 rounded-full ${classes}`}>
      {icon}
      <Text className={`text-[13px] font-semibold ${text}`}>{label}</Text>
    </PressableScale>
  );
}

/** One appointment: listing, date, person, status, and the actions that make sense right now. */
function VisitCardBase({ visit, userId, onPress, onMessage, onDirections, onAccept, onReschedule, onReject }: VisitCardProps) {
  const colors = useThemeColors();
  const facts = [
    [visit.listingNeighbourhood, visit.listingCity].filter(Boolean).join(', '),
    visit.listingSurfaceArea != null ? `${visit.listingSurfaceArea} m²` : null,
    visit.listingBedrooms != null ? `${visit.listingBedrooms} ch.` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const isFuture = new Date(visit.startsAt).getTime() > Date.now();
  const ownerMustAnswer = visit.iAmOwner && visit.status === 'pending' && isFuture;
  const proposalForMe = visit.status === 'reschedule_requested' && visit.proposedBy !== userId;

  return (
    <PressableScale
      onPress={() => onPress(visit)}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={`Visite ${visit.listingTitle ?? ''}, ${dayLabel(dayKeyOf(visit.startsAt))} à ${timeLabel(visit.startsAt)}`}
      className="mx-5 mb-3.5 rounded-3xl border border-border/60 bg-card p-3.5">
      <View className="flex-row gap-3.5">
        {visit.listingPhotoUrl ? (
          <Image source={visit.listingPhotoUrl} style={{ width: 84, height: 84, borderRadius: 18 }} contentFit="cover" transition={150} recyclingKey={visit.id} />
        ) : (
          <View style={{ width: 84, height: 84, borderRadius: 18 }} className="items-center justify-center bg-secondary">
            <Home size={28} color={colors.primary} />
          </View>
        )}
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-start justify-between gap-2">
            <Text numberOfLines={1} className="flex-1 text-[15px] font-semibold text-foreground">
              {visit.listingTitle ?? 'Annonce supprimée'}
            </Text>
            <VisitStatusBadge status={visit.status} />
          </View>
          {!!facts && (
            <Text numberOfLines={1} className="text-xs text-muted-foreground">
              {facts}
            </Text>
          )}
          {visit.listingMonthlyRent != null && (
            <Text className="text-[13px] font-semibold text-foreground">
              {formatPrice(visit.listingMonthlyRent)}
              <Text className="text-xs font-normal text-muted-foreground"> / mois</Text>
            </Text>
          )}
          <View className="mt-1 flex-row items-center gap-1.5">
            <CalendarClock size={13} color={colors.primary} />
            <Text numberOfLines={1} className="flex-1 text-xs font-medium text-foreground">
              {dayLabel(dayKeyOf(visit.startsAt))} · {timeLabel(visit.startsAt)} à {timeLabel(visit.endsAt)}
            </Text>
          </View>
        </View>
      </View>

      {visit.status === 'reschedule_requested' && visit.proposedStartsAt && (
        <View className="mt-3 rounded-2xl bg-amber-500/10 px-3 py-2">
          <Text className="text-xs text-amber-700 dark:text-amber-400">
            {visit.proposedBy === userId ? 'Vous proposez' : `${visit.otherFullName.split(' ')[0]} propose`} : {dayLabel(dayKeyOf(visit.proposedStartsAt))} à{' '}
            {timeLabel(visit.proposedStartsAt)}
          </Text>
        </View>
      )}

      <View className="mt-3 flex-row items-center gap-2.5">
        <UserAvatar name={visit.otherFullName} avatarUrl={visit.otherAvatarUrl} size={28} />
        <Text numberOfLines={1} className="flex-1 text-xs text-muted-foreground">
          {visit.iAmOwner ? 'Locataire' : 'Propriétaire'} : <Text className="text-xs font-medium text-foreground">{visit.otherFullName}</Text>
        </Text>
        {visit.reviewDecision && (
          <View className="rounded-full bg-secondary px-2 py-0.5">
            <Text className="text-[10px] font-semibold text-secondary-foreground">{DECISION_LABELS[visit.reviewDecision]}</Text>
          </View>
        )}
      </View>

      <View className="mt-3 flex-row gap-2">
        {ownerMustAnswer ? (
          <>
            <ActionButton tone="primary" icon={<Check size={15} color={colors.primaryForeground} />} label="Accepter" onPress={() => onAccept(visit)} />
            <ActionButton icon={<RefreshCw size={14} color={colors.foreground} />} label="Reporter" onPress={() => onReschedule(visit)} />
            <ActionButton tone="danger" icon={<X size={15} color={colors.destructive} />} label="Refuser" onPress={() => onReject(visit)} />
          </>
        ) : proposalForMe ? (
          <>
            <ActionButton tone="primary" icon={<Check size={15} color={colors.primaryForeground} />} label="Voir la proposition" onPress={() => onPress(visit)} />
            <ActionButton icon={<MessageCircle size={14} color={colors.foreground} />} label="Message" onPress={() => onMessage(visit)} />
          </>
        ) : (
          <>
            <ActionButton icon={<MessageCircle size={14} color={colors.foreground} />} label="Message" onPress={() => onMessage(visit)} />
            {visit.status === 'confirmed' && isFuture && visit.listingId && (
              <ActionButton icon={<Navigation size={14} color={colors.foreground} />} label="Itinéraire" onPress={() => onDirections(visit)} />
            )}
            <PressableScale onPress={() => onPress(visit)} accessibilityRole="button" accessibilityLabel="Options" className="h-10 w-10 items-center justify-center rounded-full bg-muted">
              <MoreHorizontal size={18} color={colors.foreground} />
            </PressableScale>
          </>
        )}
      </View>
    </PressableScale>
  );
}

const VisitCard = React.memo(VisitCardBase);

export { VisitCard };
