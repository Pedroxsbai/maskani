import { useThemeColors } from '@/hooks/use-theme-colors';
import { Image } from 'expo-image';
import { Home } from 'lucide-react-native';
import * as React from 'react';
import { ScrollView, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

type PhotoCarouselProps = {
  urls: string[];
  height: number;
  /** Max photos shown in a card, to keep scrolling light. */
  limit?: number;
};

/** Swipeable photos with page dots. Images are cached by expo-image. */
function PhotoCarousel({ urls, height, limit = 6 }: PhotoCarouselProps) {
  const colors = useThemeColors();
  const [width, setWidth] = React.useState(0);
  const [index, setIndex] = React.useState(0);
  const photos = urls.slice(0, limit);

  function onLayout(event: LayoutChangeEvent) {
    setWidth(event.nativeEvent.layout.width);
  }

  function onScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (width > 0) setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  }

  if (photos.length === 0) {
    return (
      <View style={{ height }} className="items-center justify-center bg-secondary">
        <Home size={44} color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ height }} onLayout={onLayout} className="bg-secondary">
      {width > 0 && (
        <ScrollView
          horizontal
          pagingEnabled
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScrollEnd}>
          {photos.map((url, photoIndex) => (
            <Image
              key={url}
              source={url}
              style={{ width, height }}
              contentFit="cover"
              transition={200}
              recyclingKey={url}
              accessibilityLabel={`Photo ${photoIndex + 1} sur ${photos.length}`}
            />
          ))}
        </ScrollView>
      )}
      {photos.length > 1 && (
        <View pointerEvents="none" className="absolute bottom-2.5 w-full flex-row justify-center gap-1.5">
          {photos.map((url, dotIndex) => (
            <View
              key={url}
              className={`h-1.5 rounded-full ${dotIndex === index ? 'w-4 bg-white' : 'w-1.5 bg-white/60'}`}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export { PhotoCarousel };
