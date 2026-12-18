import { FavouriteButton } from '@/components/favourite-button';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { formatDistance } from '@/lib/geo';
import { formatPrice } from '@/lib/listing-form';
import type { OwnerListing } from '@/lib/listings';
import { Image } from 'expo-image';
import { BedDouble, Home, Maximize, X } from 'lucide-react-native';
import * as React from 'react';
import {
  FlatList,
  Pressable,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, useReducedMotion } from 'react-native-reanimated';

type PreviewCarouselProps = {
  listings: OwnerListing[];
  selectedId: string;
  onSelect: (id: string) => void;
  onOpen: (listing: OwnerListing) => void;
  onClose: () => void;
};

const GAP = 12;

/**
 * Preview of the selected home, above the bottom panel. Swiping to the next card
 * selects the next home, which moves the camera and highlights its bubble.
 */
function PreviewCarousel({ listings, selectedId, onSelect, onOpen, onClose }: PreviewCarouselProps) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = Math.min(screenWidth - 48, 420);
  const listRef = React.useRef<FlatList<OwnerListing>>(null);
  const selectedIndex = Math.max(0, listings.findIndex((listing) => listing.id === selectedId));

  // Marker tapped on the map: bring its card into view.
  React.useEffect(() => {
    listRef.current?.scrollToOffset({ offset: selectedIndex * (cardWidth + GAP), animated: true });
  }, [selectedIndex, cardWidth]);

  function onScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = Math.round(event.nativeEvent.contentOffset.x / (cardWidth + GAP));
    const listing = listings[Math.min(Math.max(index, 0), listings.length - 1)];
    if (listing && listing.id !== selectedId) onSelect(listing.id);
  }

  return (
    <Animated.View
      entering={reduced ? FadeIn.duration(150) : SlideInDown.springify().damping(18).stiffness(180)}
      exiting={reduced ? FadeOut.duration(150) : SlideOutDown.duration(220)}>
      <Animated.View entering={FadeIn.duration(220)}>
        <FlatList
          ref={listRef}
          data={listings}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardWidth + GAP}
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: (screenWidth - cardWidth) / 2, gap: GAP }}
          initialScrollIndex={selectedIndex}
          getItemLayout={(_, index) => ({ length: cardWidth + GAP, offset: (cardWidth + GAP) * index, index })}
          onMomentumScrollEnd={onScrollEnd}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onOpen(item)}
              accessibilityRole="button"
              accessibilityLabel={`Voir ${item.title}`}
              style={{ width: cardWidth }}
              className="h-28 flex-row overflow-hidden rounded-2xl border border-border bg-card shadow-lg active:opacity-90">
              {item.photoUrls[0] ? (
                <Image source={item.photoUrls[0]} style={{ width: 112, height: '100%' }} contentFit="cover" transition={150} />
              ) : (
                <View className="w-28 items-center justify-center bg-secondary">
                  <Home size={30} color={colors.primary} />
                </View>
              )}
              <View className="flex-1 justify-between p-3 pr-9">
                <View>
                  <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                    {item.neighbourhood}, {item.city}
                    {item.distanceKm != null ? ` · ${formatDistance(item.distanceKm)}` : ''}
                  </Text>
                </View>
                <View className="flex-row items-center gap-3">
                  <View className="flex-row items-center gap-1">
                    <Maximize size={13} color={colors.mutedForeground} />
                    <Text className="text-xs text-muted-foreground">{item.surfaceArea} m²</Text>
                  </View>
                  <View className="flex-row items-center gap-1">
                    <BedDouble size={13} color={colors.mutedForeground} />
                    <Text className="text-xs text-muted-foreground">{item.bedrooms} ch.</Text>
                  </View>
                </View>
                <Text className="text-base font-bold text-foreground">
                  {formatPrice(item.monthlyRent)}
                  <Text className="text-xs font-normal text-muted-foreground"> / mois</Text>
                </Text>
              </View>
              <View className="absolute right-2 top-2 gap-2">
                <Pressable
                  onPress={onClose}
                  hitSlop={8}
                  accessibilityLabel="Fermer l'aperçu"
                  className="h-7 w-7 items-center justify-center rounded-full bg-muted">
                  <X size={14} color={colors.foreground} />
                </Pressable>
                <FavouriteButton listingId={item.id} variant="plain" size={18} />
              </View>
            </Pressable>
          )}
        />
      </Animated.View>
    </Animated.View>
  );
}

export { PreviewCarousel };
