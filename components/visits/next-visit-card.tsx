import { PressableScale } from '@/components/messages/pressable-scale';
import { VisitCountdown } from '@/components/visits/visit-countdown';
import { Text } from '@/components/ui/text';
import { formatPrice } from '@/lib/listing-form';
import { dateTimeLabel } from '@/lib/visit-time';
import type { VisitSummary } from '@/lib/visits';
import { Image } from 'expo-image';
import { Home, MessageCircle, Navigation } from 'lucide-react-native';
import { View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

type NextVisitCardProps = {
  visit: VisitSummary;
  onPress: () => void;
  onMessage: () => void;
  onDirections: () => void;
  onElapsed: () => void;
};

/** Highlighted card for the next confirmed visit: photo, date, live countdown, quick actions. */
function NextVisitCard({ visit, onPress, onMessage, onDirections, onElapsed }: NextVisitCardProps) {
  const reduced = useReducedMotion();
  const place = [visit.listingNeighbourhood, visit.listingCity].filter(Boolean).join(', ');

  return (
    <Animated.View entering={reduced ? undefined : FadeInDown.duration(320).delay(120)} className="px-5 pb-5">
      <PressableScale onPress={onPress} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`Prochaine visite : ${visit.listingTitle ?? 'logement'}, ${dateTimeLabel(visit.startsAt)}`} className="overflow-hidden rounded-[28px] bg-primary">
        <View className="flex-row gap-4 p-4">
          {visit.listingPhotoUrl ? (
            <Image source={visit.listingPhotoUrl} style={{ width: 96, height: 96, borderRadius: 20 }} contentFit="cover" transition={150} />
          ) : (
            <View style={{ width: 96, height: 96, borderRadius: 20 }} className="items-center justify-center bg-white/15">
              <Home size={34} color="#FFFFFF" />
            </View>
          )}
          <View className="flex-1 justify-between">
            <View>
              <Text className="text-[11px] font-bold uppercase tracking-wider text-white/80">Prochaine visite</Text>
              <Text numberOfLines={1} className="mt-1 text-base font-semibold text-white">
                {visit.listingTitle ?? 'Annonce supprimée'}
              </Text>
              <Text numberOfLines={1} className="text-xs text-white/80">
                {[place, visit.listingMonthlyRent != null ? `${formatPrice(visit.listingMonthlyRent)}/mois` : null].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <Text numberOfLines={1} className="text-sm font-medium text-white">
              {dateTimeLabel(visit.startsAt)}
            </Text>
          </View>
        </View>
        <View className="flex-row items-center justify-between border-t border-white/15 px-4 py-3">
          <VisitCountdown target={visit.startsAt} onElapsed={onElapsed} />
          <View className="flex-row gap-2">
            {visit.status === 'confirmed' && visit.listingId && (
              <PressableScale onPress={onDirections} accessibilityRole="button" accessibilityLabel="Itinéraire" className="h-10 flex-row items-center gap-1.5 rounded-full bg-white/20 px-3.5">
                <Navigation size={15} color="#FFFFFF" />
                <Text className="text-xs font-semibold text-white">Itinéraire</Text>
              </PressableScale>
            )}
            <PressableScale onPress={onMessage} accessibilityRole="button" accessibilityLabel="Contacter" className="h-10 flex-row items-center gap-1.5 rounded-full bg-white px-3.5">
              <MessageCircle size={15} color="#129171" />
              <Text className="text-xs font-semibold text-[#129171]">Contacter</Text>
            </PressableScale>
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

export { NextVisitCard };
