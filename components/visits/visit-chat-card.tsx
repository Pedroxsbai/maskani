import { VisitStatusBadge } from '@/components/visits/visit-status-badge';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { dateTimeLabel } from '@/lib/visit-time';
import { runVisitAction } from '@/lib/visits';
import { useVisits } from '@/providers/visits-provider';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { CalendarClock } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';

/**
 * Visit event in the chat (request, confirmation, new time, refusal, cancellation).
 * The buttons follow the visit's CURRENT status from the shared visits list, so the chat
 * and the "Mes visites" page always agree; the database re-checks every action.
 */
function VisitChatCard({ visitId, body, createdAt }: { visitId: string | null; body: string; createdAt: string }) {
  const colors = useThemeColors();
  const { visits, refresh, userId } = useVisits();
  const visit = visits.find((item) => item.id === visitId) ?? null;
  const [busy, setBusy] = React.useState(false);

  async function accept(action: 'accept' | 'accept_proposal') {
    if (!visit || busy) return;
    setBusy(true);
    const result = await runVisitAction(visit.id, action);
    setBusy(false);
    if (!result.ok) return Alert.alert('Visite', result.message);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    refresh();
  }

  const open = (action?: 'propose') =>
    visitId && router.push({ pathname: '/visit/[id]', params: action ? { id: visitId, action } : { id: visitId } });
  const isFuture = visit ? new Date(visit.startsAt).getTime() > Date.now() : false;
  const ownerCanAnswer = visit?.iAmOwner && visit.status === 'pending' && isFuture;
  const proposalForMe = visit?.status === 'reschedule_requested' && visit.proposedBy !== userId;

  return (
    <View className="my-2 self-center rounded-3xl border border-border/60 bg-card p-4" style={{ width: '88%' }}>
      <View className="flex-row items-center gap-2.5">
        <View className="h-9 w-9 items-center justify-center rounded-full bg-secondary">
          <CalendarClock size={18} color={colors.primary} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-semibold text-foreground">{body.split(' · ')[0]}</Text>
          <Text className="text-[11px] text-muted-foreground">
            {new Date(createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
        {visit && <VisitStatusBadge status={visit.status} />}
      </View>
      {visit && (
        <View className="mt-3 gap-0.5">
          <Text numberOfLines={1} className="text-sm text-foreground">{visit.listingTitle ?? 'Annonce supprimée'}</Text>
          <Text className="text-sm font-medium text-foreground">{dateTimeLabel(visit.startsAt)}</Text>
          {visit.status === 'reschedule_requested' && visit.proposedStartsAt && (
            <Text className="text-xs text-amber-700 dark:text-amber-400">Proposé : {dateTimeLabel(visit.proposedStartsAt)}</Text>
          )}
        </View>
      )}
      <View className="mt-3 flex-row gap-2">
        {ownerCanAnswer ? (
          <>
            <Pressable onPress={() => accept('accept')} className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-primary py-2.5">
              {busy && <ActivityIndicator color={colors.primaryForeground} />}
              <Text className="text-[13px] font-semibold text-primary-foreground">Accepter</Text>
            </Pressable>
            <Pressable onPress={() => open('propose')} className="flex-1 items-center rounded-full bg-muted py-2.5">
              <Text className="text-[13px] font-semibold text-foreground">Autre horaire</Text>
            </Pressable>
          </>
        ) : proposalForMe ? (
          <>
            <Pressable onPress={() => accept('accept_proposal')} className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-primary py-2.5">
              {busy && <ActivityIndicator color={colors.primaryForeground} />}
              <Text className="text-[13px] font-semibold text-primary-foreground">Accepter</Text>
            </Pressable>
            <Pressable onPress={() => open()} className="flex-1 items-center rounded-full bg-muted py-2.5">
              <Text className="text-[13px] font-semibold text-foreground">Voir</Text>
            </Pressable>
          </>
        ) : (
          <Pressable onPress={() => open()} disabled={!visitId} className="flex-1 items-center rounded-full bg-muted py-2.5">
            <Text className="text-[13px] font-semibold text-foreground">Voir la visite</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export { VisitChatCard };
