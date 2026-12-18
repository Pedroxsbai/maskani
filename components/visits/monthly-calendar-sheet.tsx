import { Sheet } from '@/components/messages/sheet';
import { STATUS_TONE } from '@/components/visits/visit-status';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { addDays, addMonths, isoWeekday, monthLabel, startOfMonth, todayKey } from '@/lib/visit-time';
import type { VisitStatus } from '@/types/visit';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

type MonthlyCalendarSheetProps = {
  visible: boolean;
  selectedDay: string | null;
  markers: Record<string, VisitStatus[]>;
  onSelectDay: (day: string) => void;
  onClose: () => void;
};

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function MonthlyCalendarSheet({ visible, selectedDay, markers, onSelectDay, onClose }: MonthlyCalendarSheetProps) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const today = todayKey();
  const [month, setMonth] = React.useState(startOfMonth(selectedDay ?? today));
  React.useEffect(() => {
    if (visible) setMonth(startOfMonth(selectedDay ?? today));
  }, [visible, selectedDay, today]);

  const first = month;
  const leading = isoWeekday(first) - 1;
  const days: (string | null)[] = Array.from({ length: leading }, () => null);
  for (let day = first; day.slice(0, 7) === month.slice(0, 7); day = addDays(day, 1)) days.push(day);
  while (days.length % 7) days.push(null);

  return (
    <Sheet visible={visible} onClose={onClose} title="Calendrier">
      <View className="flex-row items-center justify-between pb-3 pt-2">
        <Pressable onPress={() => setMonth(addMonths(month, -1))} hitSlop={10} accessibilityLabel="Mois précédent" className="h-10 w-10 items-center justify-center rounded-full bg-muted">
          <ChevronLeft size={20} color={colors.foreground} />
        </Pressable>
        <Text className="text-base font-semibold text-foreground">{monthLabel(month)}</Text>
        <Pressable onPress={() => setMonth(addMonths(month, 1))} hitSlop={10} accessibilityLabel="Mois suivant" className="h-10 w-10 items-center justify-center rounded-full bg-muted">
          <ChevronRight size={20} color={colors.foreground} />
        </Pressable>
      </View>
      <View className="flex-row">
        {WEEKDAYS.map((label, index) => (
          <Text key={index} className="flex-1 text-center text-xs font-medium text-muted-foreground">
            {label}
          </Text>
        ))}
      </View>
      <Animated.View key={month} entering={reduced ? undefined : FadeIn.duration(200)} className="flex-row flex-wrap pt-2">
        {days.map((day, index) => {
          if (!day) return <View key={`empty-${index}`} style={{ width: `${100 / 7}%` }} className="h-12" />;
          const selected = day === selectedDay;
          const dots = [...new Set((markers[day] ?? []).map((status) => STATUS_TONE[status].dot))].slice(0, 3);
          return (
            <Pressable
              key={day}
              onPress={() => onSelectDay(day)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${Number(day.slice(8))} ${monthLabel(day)}${markers[day]?.length ? `, ${markers[day].length} visite(s)` : ''}`}
              style={{ width: `${100 / 7}%` }}
              className="h-12 items-center justify-center">
              <View className={`h-10 w-10 items-center justify-center rounded-full ${selected ? 'bg-primary' : ''}`}>
                <Text className={`text-[15px] ${selected ? 'font-bold text-primary-foreground' : day === today ? 'font-bold text-primary' : 'text-foreground'}`}>
                  {Number(day.slice(8))}
                </Text>
                <View className="absolute bottom-1 flex-row gap-0.5">
                  {dots.map((color) => (
                    <View key={color} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: selected ? '#FFFFFF' : color }} />
                  ))}
                </View>
              </View>
            </Pressable>
          );
        })}
      </Animated.View>
    </Sheet>
  );
}

export { MonthlyCalendarSheet };
