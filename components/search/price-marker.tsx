import { Marker } from '@/components/native-map';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import * as React from 'react';
import { Platform, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

type PriceMarkerProps = {
  id: string;
  latitude: number;
  longitude: number;
  /** "2 500 DH" for one home, "3 logements" for a group. */
  label: string;
  selected: boolean;
  isCluster: boolean;
  onPress: (id: string) => void;
};

const SELECT_SPRING = { duration: 300, dampingRatio: 0.6 };

/** Rounded price bubble. The selected one turns MASKANI green and grows with a spring. */
function PriceMarkerBase({ id, latitude, longitude, label, selected, isCluster, onPress }: PriceMarkerProps) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const scale = useSharedValue(selected ? 1.15 : 1);

  // Android draws markers as snapshots: let it redraw while the bubble animates, then freeze it again.
  const [tracking, setTracking] = React.useState(true);
  React.useEffect(() => {
    scale.set(reduced ? (selected ? 1.15 : 1) : withSpring(selected ? 1.15 : 1, SELECT_SPRING));
    setTracking(true);
    const timer = setTimeout(() => setTracking(false), 450);
    return () => clearTimeout(timer);
  }, [selected, reduced, scale, colors.isDark]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const background = selected ? colors.primary : isCluster ? colors.foreground : colors.card;
  const textColor = selected ? colors.primaryForeground : isCluster ? colors.background : colors.foreground;

  return (
    <Marker
      identifier={id}
      coordinate={{ latitude, longitude }}
      onPress={(event) => {
        event.stopPropagation();
        onPress(id);
      }}
      tracksViewChanges={Platform.OS === 'android' ? tracking : true}
      zIndex={selected ? 10 : 1}
      anchor={{ x: 0.5, y: 0.5 }}
      accessibilityLabel={label}>
      {/* Padding leaves room for the spring scale and the shadow. */}
      <View style={{ padding: 6 }}>
        <Animated.View
          style={[
            {
              backgroundColor: background,
              borderColor: selected ? colors.primary : colors.border,
              borderWidth: 1,
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 5,
              shadowColor: '#000',
              shadowOpacity: 0.2,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 2 },
              elevation: 3,
            },
            style,
          ]}>
          <Text style={{ color: textColor }} className="text-[13px] font-bold">
            {label}
          </Text>
        </Animated.View>
      </View>
    </Marker>
  );
}

const PriceMarker = React.memo(PriceMarkerBase);

export { PriceMarker };
