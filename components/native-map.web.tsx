// react-native-maps has no web version: show a placeholder instead of crashing the web bundle.
import { Text } from '@/components/ui/text';
import type RNMapView from 'react-native-maps';
import type { Circle as RNCircle, Marker as RNMarker } from 'react-native-maps';
import * as React from 'react';
import { View } from 'react-native';

function Placeholder() {
  return (
    <View className="flex-1 items-center justify-center bg-muted">
      <Text className="text-sm text-muted-foreground">La carte est disponible sur l’application mobile.</Text>
    </View>
  );
}

const Nothing = () => null;

export const MapView = Placeholder as unknown as typeof RNMapView;
export const Marker = Nothing as unknown as typeof RNMarker;
export const Circle = Nothing as unknown as typeof RNCircle;
export type { Details, MapPressEvent, MapStyleElement, Region } from 'react-native-maps';
