import { STATUS_TONE } from '@/components/visits/visit-status';
import { Text } from '@/components/ui/text';
import { STATUS_LABELS } from '@/lib/visits';
import type { VisitStatus } from '@/types/visit';
import { View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

function VisitStatusBadge({ status }: { status: VisitStatus }) {
  const reduced = useReducedMotion();
  const tone = STATUS_TONE[status];
  return (
    // key = status: a new status fades in instead of switching abruptly.
    <Animated.View key={status} entering={reduced ? undefined : FadeIn.duration(220)} className={`flex-row items-center gap-1.5 rounded-full px-2.5 py-1 ${tone.badge}`}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tone.dot }} />
      <Text className={`text-[11px] font-semibold ${tone.text}`}>{STATUS_LABELS[status]}</Text>
    </Animated.View>
  );
}

export { VisitStatusBadge };
