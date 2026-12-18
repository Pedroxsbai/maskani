import { Circle, MapView, Marker, type Details, type Region } from '@/components/native-map';
import { PriceMarker } from '@/components/search/price-marker';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { clusterPoints, regionForPoints, type LatLng, type MapRegion } from '@/lib/geo';
import { formatPrice } from '@/lib/listing-form';
import type { OwnerListing } from '@/lib/listings';
import { DARK_MAP_STYLE } from '@/lib/map-style';
import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { Platform, StyleSheet } from 'react-native';
import type RNMapView from 'react-native-maps';

type ProximityPoint = LatLng & { radiusKm: number; label: string };

type PropertyMapProps = {
  mapRef: React.RefObject<RNMapView | null>;
  listings: OwnerListing[];
  initialRegion: MapRegion;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Called when the camera stops moving; `isGesture` is true when the user moved it. */
  onRegionChange: (region: MapRegion, isGesture: boolean) => void;
  near: ProximityPoint | null;
  /** Space covered by the bottom panel, so centred homes stay visible above it. */
  bottomPadding: number;
  topPadding: number;
};

type MappedListing = LatLng & { id: string; listing: OwnerListing };

/**
 * Map of the search results. Homes without coordinates are skipped here but stay in the list.
 * Close homes are grouped into one bubble until the user zooms in.
 */
function PropertyMap({
  mapRef,
  listings,
  initialRegion,
  selectedId,
  onSelect,
  onRegionChange,
  near,
  bottomPadding,
  topPadding,
}: PropertyMapProps) {
  const colors = useThemeColors();
  const [region, setRegion] = React.useState<MapRegion>(initialRegion);

  const points = React.useMemo<MappedListing[]>(
    () =>
      listings.flatMap((listing) =>
        listing.latitude != null && listing.longitude != null
          ? [{ id: listing.id, latitude: listing.latitude, longitude: listing.longitude, listing }]
          : []
      ),
    [listings]
  );

  // Group only when there are many bubbles; a handful stays readable on its own.
  const clusters = React.useMemo(
    () =>
      points.length > 12
        ? clusterPoints(points, region)
        : points.map((point) => ({ id: point.id, latitude: point.latitude, longitude: point.longitude, items: [point] })),
    [points, region]
  );

  const handleRegionChange = React.useCallback(
    (next: Region, details: Details) => {
      setRegion(next);
      onRegionChange(next, details.isGesture ?? false);
    },
    [onRegionChange]
  );

  const handleMarkerPress = React.useCallback(
    (id: string) => {
      const cluster = clusters.find((item) => item.id === id);
      if (!cluster) return;
      Haptics.selectionAsync().catch(() => {});
      if (cluster.items.length === 1) {
        onSelect(cluster.items[0].id);
        return;
      }
      const samePlace = cluster.items.every(
        (item) => item.latitude === cluster.items[0].latitude && item.longitude === cluster.items[0].longitude
      );
      if (samePlace || region.latitudeDelta < 0.004) {
        // Several homes at the same spot: open the first, the preview carousel shows the others.
        onSelect(cluster.items[0].id);
        return;
      }
      mapRef.current?.animateToRegion(regionForPoints(cluster.items, region), 400);
    },
    [clusters, mapRef, onSelect, region]
  );

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={initialRegion}
      onRegionChangeComplete={handleRegionChange}
      onPress={() => onSelect(null)}
      showsUserLocation
      showsMyLocationButton={false}
      showsCompass={false}
      toolbarEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
      mapPadding={{ top: topPadding, right: 0, bottom: bottomPadding, left: 0 }}
      userInterfaceStyle={colors.isDark ? 'dark' : 'light'}
      customMapStyle={Platform.OS === 'android' && colors.isDark ? DARK_MAP_STYLE : undefined}>
      {near && (
        <>
          <Circle
            center={near}
            radius={near.radiusKm * 1000}
            strokeColor={colors.primary}
            strokeWidth={2}
            fillColor={colors.isDark ? 'rgba(37,177,137,0.14)' : 'rgba(18,145,113,0.12)'}
          />
          <Marker coordinate={near} title={near.label} pinColor={colors.primary} />
        </>
      )}

      {clusters.map((cluster) => {
        const isCluster = cluster.items.length > 1;
        const selected = !isCluster && cluster.items[0].id === selectedId;
        return (
          <PriceMarker
            key={cluster.id}
            id={cluster.id}
            latitude={cluster.latitude}
            longitude={cluster.longitude}
            label={isCluster ? `${cluster.items.length} logements` : formatPrice(cluster.items[0].listing.monthlyRent)}
            selected={selected}
            isCluster={isCluster}
            onPress={handleMarkerPress}
          />
        );
      })}
    </MapView>
  );
}

export { PropertyMap };
export type { ProximityPoint };
