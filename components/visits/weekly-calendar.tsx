import { STATUS_TONE } from '@/components/visits/visit-status';
import { Text } from '@/components/ui/text';
import { STATUS_LABELS } from '@/lib/visits';
import { addDays, dayLabel, startOfWeek, todayKey, weekdayShort } from '@/lib/visit-time';
import type { VisitStatus } from '@/types/visit';
import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { FlatList, Pressable, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, withSpring } from 'react-native-reanimated';

const WEEKS_BEFORE = 26;
const WEEKS_AFTER = 52;
const SELECT_SPRING = { duration: 300, dampingRatio: 0.7 };

type WeeklyCalendarProps = {
  /** null = all upcoming visits. */
  selectedDay: string | null;
  onSelectDay: (day: string) => void;
  /** Statuses of the visits of each day ("2026-12-19" → ['confirmed', 'pending']). */
  markers: Record<string, VisitStatus[]>;
  /** Monday shown; changing it scrolls the calendar there (monthly picker, "Aujourd'hui"). */
  weekStart: string;
  onWeekChange: (weekStart: string) => void;
};

function DayCell({ day, selected, isToday, statuses, onPress }: { day: string; selected: boolean; isToday: boolean; statuses: VisitStatus[]; onPress: () => void }) {
  const reduced = useReducedMotion();
  const progress = useDerivedValue(() => (reduced ? (selected ? 1 : 0) : withSpring(selected ? 1 : 0, SELECT_SPRING)), [selected, reduced]);
  const pillStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: 0.85 + 0.15 * progress.get() }],
  }));
  const dots = [...new Set(statuses.map((status) => STATUS_TONE[status].dot))].slice(0, 3);
  const summary = statuses.length
    ? `, ${statuses.length} visite${statuses.length > 1 ? 's' : ''} : ${[...new Set(statuses.map((s) => STATUS_LABELS[s].toLowerCase()))].join(', ')}`
    : '';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${dayLabel(day)}${isToday ? ", aujourd'hui" : ''}${summary}`}
      className="flex-1 items-center py-1">
      <View className="h-[68px] w-11 items-center justify-center">
        <Animated.View style={pillStyle} className="absolute inset-0 rounded-2xl bg-primary" />
        <Text className={`text-[11px] ${selected ? 'font-semibold text-primary-foreground' : 'text-muted-foreground'}`}>{weekdayShort(day)}</Text>
        <Text
          className={`mt-1 text-lg ${selected ? 'font-bold text-primary-foreground' : isToday ? 'font-bold text-primary' : 'font-semibold text-foreground'}`}>
          {Number(day.slice(8))}
        </Text>
        <View className="mt-1 h-1.5 flex-row gap-0.5">
          {dots.map((color) => (
            <View key={color} style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: selected ? '#FFFFFF' : color }} />
          ))}
        </View>
      </View>
    </Pressable>
  );
}

/** Swipe between weeks; each day shows coloured dots for its visits. */
function WeeklyCalendar({ selectedDay, onSelectDay, markers, weekStart, onWeekChange }: WeeklyCalendarProps) {
  const [width, setWidth] = React.useState(0);
  const listRef = React.useRef<FlatList<string>>(null);
  const today = todayKey();
  const baseWeek = React.useMemo(() => startOfWeek(today), [today]);
  const weeks = React.useMemo(
    () => Array.from({ length: WEEKS_BEFORE + WEEKS_AFTER + 1 }, (_, index) => addDays(baseWeek, (index - WEEKS_BEFORE) * 7)),
    [baseWeek]
  );
  const indexOf = React.useCallback((week: string) => Math.max(0, weeks.indexOf(week)), [weeks]);
  const currentIndex = React.useRef(indexOf(weekStart));

  // External change (monthly picker, "Aujourd'hui"): glide to that week.
  React.useEffect(() => {
    const index = indexOf(weekStart);
    if (width > 0 && index !== currentIndex.current) {
      currentIndex.current = index;
      listRef.current?.scrollToIndex({ index, animated: true });
    }
  }, [weekStart, width, indexOf]);

  function onScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (width <= 0) return;
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    if (index !== currentIndex.current && weeks[index]) {
      currentIndex.current = index;
      Haptics.selectionAsync().catch(() => {});
      onWeekChange(weeks[index]);
    }
  }

  return (
    <View onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)} style={{ height: 76 }}>
      {width > 0 && (
        <FlatList
          ref={listRef}
          data={weeks}
          keyExtractor={(week) => week}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={indexOf(weekStart)}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          onMomentumScrollEnd={onScrollEnd}
          windowSize={3}
          initialNumToRender={1}
          renderItem={({ item: week }) => (
            <View style={{ width }} className="flex-row px-3">
              {Array.from({ length: 7 }, (_, offset) => {
                const day = addDays(week, offset);
                return (
                  <DayCell
                    key={day}
                    day={day}
                    selected={day === selectedDay}
                    isToday={day === today}
                    statuses={markers[day] ?? []}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      onSelectDay(day);
                    }}
                  />
                );
              })}
            </View>
          )}
        />
      )}
    </View>
  );
}

const MemoWeeklyCalendar = React.memo(WeeklyCalendar);

export { MemoWeeklyCalendar as WeeklyCalendar };
