import { ChoiceChips } from '@/components/choice-chips';
import { PressableScale } from '@/components/messages/pressable-scale';
import { Sheet } from '@/components/messages/sheet';
import { EmptyVisitsState } from '@/components/visits/empty-visits-state';
import { MonthlyCalendarSheet } from '@/components/visits/monthly-calendar-sheet';
import { NextVisitCard } from '@/components/visits/next-visit-card';
import { VisitCard } from '@/components/visits/visit-card';
import { VisitFilters, type StatusFilter } from '@/components/visits/visit-filters';
import { VisitSkeleton } from '@/components/visits/visit-skeleton';
import { WeeklyCalendar } from '@/components/visits/weekly-calendar';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useVisitNavigation } from '@/hooks/use-visit-navigation';
import { fetchOwnerAccess } from '@/lib/listings';
import { addDays, dayKeyOf, dayLabel, monthLabel, startOfWeek, todayKey } from '@/lib/visit-time';
import { BOOKED, runVisitAction, type VisitSummary } from '@/lib/visits';
import { useVisits } from '@/providers/visits-provider';
import { useSession } from '@/providers/session-provider';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { CalendarDays, ChevronRight, Clock4, History, Layers, SlidersHorizontal } from 'lucide-react-native';
import * as React from 'react';
import { Alert, Pressable, RefreshControl, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Role = 'owner' | 'tenant';
type View_ = 'upcoming' | 'history';

const BOTTOM_SPACE = 130;

function HeaderButton({ icon, label, onPress, active = false }: { icon: React.ReactNode; label: string; onPress: () => void; active?: boolean }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} className={`h-11 w-11 items-center justify-center rounded-full ${active ? 'bg-primary' : 'bg-muted'}`}>
      {icon}
    </PressableScale>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View className="flex-1 rounded-2xl bg-muted px-3 py-3">
      <Text className="text-xl font-bold text-foreground">{value}</Text>
      <Text numberOfLines={2} className="text-[11px] leading-4 text-muted-foreground">
        {label}
      </Text>
    </View>
  );
}

export default function VisitsScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const { session } = useSession();
  const { visits, status, error, hasLoadedOnce, refresh, userId } = useVisits();
  const { openVisit, openVisitConversation, openVisitDirections } = useVisitNavigation();

  const [ownerMode, setOwnerMode] = React.useState(false);
  const [role, setRole] = React.useState<Role>('tenant');
  const [view, setView] = React.useState<View_>('upcoming');
  const today = todayKey();
  const [selectedDay, setSelectedDay] = React.useState<string | null>(null);
  const [weekStart, setWeekStart] = React.useState(startOfWeek(today));
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');
  const [listingFilter, setListingFilter] = React.useState<string | null>(null);
  const [isMonthOpen, setIsMonthOpen] = React.useState(false);
  const [isFilterOpen, setIsFilterOpen] = React.useState(false);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  // Bumped when the next visit's time is reached, so the card moves on to the following one.
  const [tick, forceTick] = React.useReducer((count: number) => count + 1, 0);

  useFocusEffect(
    React.useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      fetchOwnerAccess(userId).then((result) => {
        if (cancelled || !result.ok) return;
        setOwnerMode(result.data.ownerModeEnabled);
        if (!result.data.ownerModeEnabled) setRole('tenant');
      });
      refresh();
      return () => {
        cancelled = true;
      };
    }, [userId, refresh])
  );

  // Owner mode on: start on the owner side the first time.
  const roleChosen = React.useRef(false);
  React.useEffect(() => {
    if (ownerMode && !roleChosen.current) {
      roleChosen.current = true;
      setRole('owner');
    }
  }, [ownerMode]);

  const roleVisits = React.useMemo(() => visits.filter((visit) => visit.iAmOwner === (role === 'owner')), [visits, role]);

  const markers = React.useMemo(() => {
    const map: Record<string, VisitSummary['status'][]> = {};
    for (const visit of roleVisits) (map[dayKeyOf(visit.startsAt)] ??= []).push(visit.status);
    return map;
  }, [roleVisits]);

  const now = Date.now();
  const nextVisit = React.useMemo(() => {
    const from = Date.now() + tick * 0; // recomputed when tick changes
    return (
      roleVisits
        .filter((visit) => BOOKED.includes(visit.status) && new Date(visit.startsAt).getTime() > from)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0] ?? null
    );
  }, [roleVisits, tick]);

  const thisWeek = startOfWeek(today);
  const inThisWeek = (visit: VisitSummary) => {
    const key = dayKeyOf(visit.startsAt);
    return key >= thisWeek && key <= addDays(thisWeek, 6);
  };
  const weekCount = roleVisits.filter((visit) => inThisWeek(visit) && ['pending', ...BOOKED].includes(visit.status)).length;
  const stats = {
    pending: roleVisits.filter((visit) => visit.status === 'pending' && new Date(visit.startsAt).getTime() > now).length,
    today: roleVisits.filter((visit) => BOOKED.includes(visit.status) && dayKeyOf(visit.startsAt) === today).length,
    week: roleVisits.filter((visit) => BOOKED.includes(visit.status) && inThisWeek(visit)).length,
    done: roleVisits.filter((visit) => visit.status === 'completed').length,
  };

  // Day selected: that day, whatever the view. Otherwise upcoming (today and later) or history.
  const scoped = React.useMemo(() => {
    let list = roleVisits;
    if (listingFilter) list = list.filter((visit) => visit.listingId === listingFilter);
    if (selectedDay) return list.filter((visit) => dayKeyOf(visit.startsAt) === selectedDay);
    return view === 'upcoming'
      ? list.filter((visit) => dayKeyOf(visit.startsAt) >= today && !['completed', 'no_show'].includes(visit.status))
      : list.filter((visit) => dayKeyOf(visit.startsAt) < today || ['completed', 'no_show'].includes(visit.status)).reverse();
  }, [roleVisits, listingFilter, selectedDay, view, today]);

  const counts = React.useMemo(() => {
    const result = { all: scoped.length } as Record<StatusFilter, number>;
    for (const key of ['pending', 'confirmed', 'reschedule_requested', 'completed', 'cancelled', 'rejected', 'no_show'] as const) {
      result[key] = scoped.filter((visit) => visit.status === key).length;
    }
    return result;
  }, [scoped]);

  const shown = statusFilter === 'all' ? scoped : scoped.filter((visit) => visit.status === statusFilter);
  const completedListings = new Set(
    roleVisits.filter((visit) => visit.status === 'completed' && visit.listingId).map((visit) => visit.listingId)
  ).size;
  const listings = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const visit of roleVisits) if (visit.listingId && visit.listingTitle) map.set(visit.listingId, visit.listingTitle);
    return [...map.entries()];
  }, [roleVisits]);

  const accept = React.useCallback(
    (visit: VisitSummary) => {
      Alert.alert('Accepter la visite ?', `${visit.otherFullName} sera informé et pourra voir l’adresse du logement.`, [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Accepter',
          onPress: async () => {
            const result = await runVisitAction(visit.id, 'accept');
            if (result.ok) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              refresh();
            } else Alert.alert('Visite', result.message);
          },
        },
      ]);
    },
    [refresh]
  );

  async function onRefresh() {
    setIsRefreshing(true);
    await refresh();
    setIsRefreshing(false);
  }

  if (!session) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 12 }}>
        <Text className="px-5 text-[30px] font-semibold tracking-tight text-foreground">Mes visites</Text>
        <EmptyVisitsState kind="tenant" message="Connectez-vous pour demander et suivre vos visites." onAction={() => router.push('/sign-in')} />
      </View>
    );
  }

  const isInitialLoading = !hasLoadedOnce && status !== 'error';
  const hasAny = roleVisits.length > 0;
  const subtitle =
    weekCount > 0 ? `Vous avez ${weekCount} visite${weekCount > 1 ? 's' : ''} cette semaine` : 'Aucune visite prévue cette semaine';
  const listKey = `${role}-${view}-${selectedDay}-${statusFilter}-${listingFilter}`;

  const header = (
    <View>
      {/* Header */}
      <Animated.View entering={reduced ? undefined : FadeIn.duration(260)} className="flex-row items-start justify-between px-5 pb-4">
        <View className="flex-1 pr-3">
          <Text className="text-[30px] font-semibold tracking-tight text-foreground" accessibilityRole="header">
            {view === 'history' ? 'Historique' : 'Mes visites'}
          </Text>
          <Text className="mt-0.5 text-sm text-muted-foreground">{view === 'history' ? 'Visites passées, annulées ou refusées' : subtitle}</Text>
        </View>
        <View className="flex-row gap-2">
          {role === 'owner' && (
            <HeaderButton icon={<Clock4 size={19} color={colors.foreground} />} label="Mes disponibilités" onPress={() => router.push('/visit-availability')} />
          )}
          <HeaderButton icon={<CalendarDays size={19} color={colors.foreground} />} label="Calendrier mensuel" onPress={() => setIsMonthOpen(true)} />
          {listings.length > 1 && (
            <HeaderButton
              active={!!listingFilter}
              icon={<SlidersHorizontal size={19} color={listingFilter ? colors.primaryForeground : colors.foreground} />}
              label="Filtrer par logement"
              onPress={() => setIsFilterOpen(true)}
            />
          )}
        </View>
      </Animated.View>

      {ownerMode && (
        <View className="px-5 pb-4">
          <ChoiceChips<Role>
            value={role}
            onChange={(next) => {
              setRole(next);
              setStatusFilter('all');
              setListingFilter(null);
            }}
            options={[
              { label: 'Demandes reçues', value: 'owner' },
              { label: 'Mes demandes', value: 'tenant' },
            ]}
          />
        </View>
      )}

      {role === 'owner' && hasAny && view === 'upcoming' && (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(260).delay(60)} className="flex-row gap-2 px-5 pb-4">
          <Stat value={stats.pending} label="Demandes en attente" />
          <Stat value={stats.today} label="Visites du jour" />
          <Stat value={stats.week} label="Cette semaine" />
          <Stat value={stats.done} label="Effectuées" />
        </Animated.View>
      )}

      {hasAny && (
        <>
          {/* Week strip */}
          <Animated.View entering={reduced ? undefined : FadeIn.duration(280).delay(80)}>
            <View className="flex-row items-center justify-between px-5 pb-1">
              <Text className="text-[15px] font-semibold text-foreground">{monthLabel(selectedDay ?? weekStart)}</Text>
              <View className="flex-row gap-3">
                {(weekStart !== startOfWeek(today) || selectedDay !== today) && (
                  <Pressable
                    onPress={() => {
                      setWeekStart(startOfWeek(today));
                      setSelectedDay(today);
                    }}
                    hitSlop={8}>
                    <Text className="text-sm font-medium text-primary">Aujourd’hui</Text>
                  </Pressable>
                )}
                {selectedDay && (
                  <Pressable onPress={() => setSelectedDay(null)} hitSlop={8}>
                    <Text className="text-sm font-medium text-primary">Toutes</Text>
                  </Pressable>
                )}
              </View>
            </View>
            <WeeklyCalendar
              selectedDay={selectedDay}
              onSelectDay={(day) => setSelectedDay((current) => (current === day ? null : day))}
              markers={markers}
              weekStart={weekStart}
              onWeekChange={setWeekStart}
            />
          </Animated.View>

          {selectedDay && (
            <Text className="px-5 pb-3 pt-2 text-sm font-medium text-muted-foreground">{dayLabel(selectedDay)}</Text>
          )}

          {nextVisit && view === 'upcoming' && !selectedDay && (
            <View className="pt-3">
              <NextVisitCard
                visit={nextVisit}
                onPress={() => openVisit(nextVisit)}
                onMessage={() => openVisitConversation(nextVisit)}
                onDirections={() => openVisitDirections(nextVisit)}
                onElapsed={forceTick}
              />
            </View>
          )}

          <View className={selectedDay || !nextVisit || view === 'history' ? 'pt-3' : ''}>
            <VisitFilters value={statusFilter} counts={counts} onChange={setStatusFilter} />
          </View>
        </>
      )}
    </View>
  );

  const footer = hasAny ? (
    <View className="gap-2.5 px-5 pt-2">
      <Pressable
        onPress={() => {
          setView((current) => (current === 'upcoming' ? 'history' : 'upcoming'));
          setSelectedDay(null);
          setStatusFilter('all');
        }}
        className="flex-row items-center gap-3 rounded-2xl bg-muted px-4 py-3.5 active:opacity-80">
        <History size={18} color={colors.foreground} />
        <Text className="flex-1 text-sm font-medium text-foreground">{view === 'upcoming' ? 'Voir l’historique' : 'Revenir aux visites à venir'}</Text>
        <ChevronRight size={18} color={colors.mutedForeground} />
      </Pressable>
      {role === 'tenant' && (
        <Pressable
          onPress={() =>
            completedListings >= 2
              ? router.push('/visit-compare')
              : Alert.alert('Comparer mes logements', 'Disponible dès que vous avez visité au moins 2 logements.')
          }
          className="flex-row items-center gap-3 rounded-2xl bg-muted px-4 py-3.5 active:opacity-80">
          <Layers size={18} color={colors.foreground} />
          <View className="flex-1">
            <Text className="text-sm font-medium text-foreground">Comparer mes logements</Text>
            <Text className="text-xs text-muted-foreground">
              {completedListings >= 2 ? `${completedListings} logements visités` : 'Après 2 visites effectuées'}
            </Text>
          </View>
          <ChevronRight size={18} color={colors.mutedForeground} />
        </Pressable>
      )}
    </View>
  ) : undefined;

  const empty = isInitialLoading ? (
    <VisitSkeleton />
  ) : status === 'error' && !hasAny ? (
    <EmptyVisitsState kind="error" message={error ?? undefined} onAction={refresh} />
  ) : !hasAny ? (
    role === 'owner' ? (
      <EmptyVisitsState kind="owner" onAction={() => router.push('/visit-availability')} />
    ) : (
      <EmptyVisitsState kind="tenant" onAction={() => router.navigate('/explore')} />
    )
  ) : statusFilter !== 'all' || listingFilter ? (
    <EmptyVisitsState
      kind="filters"
      onAction={() => {
        setStatusFilter('all');
        setListingFilter(null);
      }}
    />
  ) : selectedDay ? (
    <EmptyVisitsState kind="day" onAction={() => setSelectedDay(null)} />
  ) : view === 'history' ? (
    <EmptyVisitsState kind="history" />
  ) : (
    <EmptyVisitsState kind="day" message="Aucune visite à venir. Les nouvelles demandes apparaîtront ici." />
  );

  return (
    <View className="flex-1 bg-background">
      <Animated.FlatList
        key={listKey}
        data={isInitialLoading ? [] : shown}
        keyExtractor={(item) => item.id}
        itemLayoutAnimation={reduced ? undefined : LinearTransition.duration(240)}
        renderItem={({ item, index }) => (
          <Animated.View entering={reduced || index > 6 ? undefined : FadeInDown.duration(300).delay(index * 50)}>
            <VisitCard
              visit={item}
              userId={userId ?? ''}
              onPress={openVisit}
              onMessage={openVisitConversation}
              onDirections={openVisitDirections}
              onAccept={accept}
              onReschedule={(visit) => openVisit(visit, 'propose')}
              onReject={(visit) => openVisit(visit, 'reject')}
            />
          </Animated.View>
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: BOTTOM_SPACE }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} progressViewOffset={insets.top} />}
      />

      <MonthlyCalendarSheet
        visible={isMonthOpen}
        selectedDay={selectedDay}
        markers={markers}
        onClose={() => setIsMonthOpen(false)}
        onSelectDay={(day) => {
          setSelectedDay(day);
          setWeekStart(startOfWeek(day));
          setIsMonthOpen(false);
        }}
      />

      <Sheet visible={isFilterOpen} onClose={() => setIsFilterOpen(false)} title={role === 'owner' ? 'Filtrer par bien' : 'Filtrer par logement'}>
        <View className="pb-2 pt-3">
          <ChoiceChips<string | null>
            value={listingFilter}
            onChange={(next) => {
              setListingFilter(next);
              setIsFilterOpen(false);
            }}
            options={[{ label: 'Tous', value: null }, ...listings.map(([id, title]) => ({ label: title, value: id }))]}
          />
        </View>
      </Sheet>
    </View>
  );
}
