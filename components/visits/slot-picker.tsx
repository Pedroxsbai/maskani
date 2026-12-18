import { Text } from '@/components/ui/text';
import { addDays, casablancaInstant, dayKeyOf, timeLabel, todayKey, weekdayShort } from '@/lib/visit-time';
import { fetchAvailableSlots, type Slot } from '@/lib/visits';
import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

const DAYS_AHEAD = 21;
// Free proposal (owner without availability): every 30 min from 08:00 to 20:00, to be validated.
const FREE_TIMES = Array.from({ length: 25 }, (_, index) => {
  const minutes = 8 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

type SlotsState = {
  isLoading: boolean;
  error: string | null;
  /** true when the owner set no availability: any reasonable time can be proposed. */
  freeMode: boolean;
  byDay: Record<string, Slot[]>;
};

/** Free slots of the listing's owner for the next 3 weeks (one request). */
function useSlots(listingId: string | null, enabled: boolean): SlotsState & { reload: () => void } {
  const [state, setState] = React.useState<SlotsState>({ isLoading: true, error: null, freeMode: false, byDay: {} });
  const [key, setKey] = React.useState(0);
  React.useEffect(() => {
    if (!enabled || !listingId) return;
    let cancelled = false;
    setState((current) => ({ ...current, isLoading: true, error: null }));
    fetchAvailableSlots(listingId, todayKey(), DAYS_AHEAD).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setState({ isLoading: false, error: result.message, freeMode: false, byDay: {} });
        return;
      }
      const byDay: Record<string, Slot[]> = {};
      for (const slot of result.data) (byDay[dayKeyOf(slot.startsAt)] ??= []).push(slot);
      setState({ isLoading: false, error: null, freeMode: result.data.length === 0, byDay });
    });
    return () => {
      cancelled = true;
    };
  }, [listingId, enabled, key]);
  return { ...state, reload: () => setKey((value) => value + 1) };
}

/** Days of the next 3 weeks; days without slot are disabled (except in free mode). */
function DayStrip({ slots, value, onChange }: { slots: SlotsState; value: string | null; onChange: (day: string) => void }) {
  const today = todayKey();
  const days = Array.from({ length: DAYS_AHEAD }, (_, index) => addDays(today, index));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {days.map((day) => {
        const available = slots.freeMode || (slots.byDay[day]?.length ?? 0) > 0;
        const selected = day === value;
        return (
          <Pressable
            key={day}
            disabled={!available}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(day);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled: !available }}
            accessibilityLabel={`${weekdayShort(day)} ${Number(day.slice(8))}${available ? '' : ', indisponible'}`}
            className={`h-[70px] w-14 items-center justify-center rounded-2xl ${selected ? 'bg-primary' : available ? 'bg-muted' : 'bg-muted/40'}`}>
            <Text className={`text-[11px] ${selected ? 'text-primary-foreground' : available ? 'text-muted-foreground' : 'text-muted-foreground/50'}`}>
              {weekdayShort(day)}
            </Text>
            <Text className={`text-lg font-bold ${selected ? 'text-primary-foreground' : available ? 'text-foreground' : 'text-muted-foreground/50 line-through'}`}>
              {Number(day.slice(8))}
            </Text>
            {available && !slots.freeMode && !selected && <View className="mt-0.5 h-1 w-1 rounded-full bg-primary" />}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

type TimeOption = { startsAt: string; label: string; disabled: boolean };

function TimeGrid({ slots, day, value, onChange }: { slots: SlotsState; day: string; value: string | null; onChange: (startsAt: string) => void }) {
  const reduced = useReducedMotion();
  const options: TimeOption[] = slots.freeMode
    ? FREE_TIMES.map((hhmm) => {
        const instant = casablancaInstant(day, hhmm);
        return { startsAt: instant.toISOString(), label: timeLabel(instant), disabled: instant.getTime() <= Date.now() + 30 * 60_000 };
      })
    : (slots.byDay[day] ?? []).map((slot) => ({ startsAt: slot.startsAt, label: timeLabel(slot.startsAt), disabled: false }));

  const hourOf = (option: TimeOption) => Number(option.label.slice(0, 2));
  const groups = [
    { title: 'Matin', items: options.filter((option) => hourOf(option) < 12) },
    { title: 'Après-midi', items: options.filter((option) => hourOf(option) >= 12 && hourOf(option) < 18) },
    { title: 'Soir', items: options.filter((option) => hourOf(option) >= 18) },
  ].filter((group) => group.items.length > 0);

  if (groups.length === 0) return <Text className="py-6 text-center text-sm text-muted-foreground">Aucun créneau libre ce jour-là.</Text>;

  return (
    <Animated.View key={day} entering={reduced ? undefined : FadeIn.duration(200)} className="gap-4">
      {groups.map((group) => (
        <View key={group.title} className="gap-2">
          <Text className="text-xs font-semibold uppercase text-muted-foreground">{group.title}</Text>
          <View className="flex-row flex-wrap gap-2">
            {group.items.map((option) => {
              const selected = option.startsAt === value;
              return (
                <Pressable
                  key={option.startsAt}
                  disabled={option.disabled}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onChange(option.startsAt);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: option.disabled }}
                  accessibilityLabel={`${option.label}${option.disabled ? ', indisponible' : ''}`}
                  className={`rounded-full px-4 py-2.5 ${selected ? 'bg-primary' : option.disabled ? 'bg-muted/40' : 'border border-border bg-card'}`}>
                  <Text className={`text-sm font-semibold ${selected ? 'text-primary-foreground' : option.disabled ? 'text-muted-foreground/50 line-through' : 'text-foreground'}`}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

function SlotsLoading() {
  return (
    <View className="items-center py-8">
      <ActivityIndicator />
    </View>
  );
}

export { DayStrip, SlotsLoading, TimeGrid, useSlots };
export type { SlotsState };
