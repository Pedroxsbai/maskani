import { MapView, Marker, type MapPressEvent } from '@/components/native-map';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { DEFAULT_REGION, type LatLng } from '@/lib/geo';
import { DARK_MAP_STYLE } from '@/lib/map-style';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { CheckCircle2, LocateFixed, MapPin, Search } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, Platform, Pressable, TextInput, View } from 'react-native';
import type RNMapView from 'react-native-maps';

type LocationPickerProps = {
  value: LatLng | null;
  onChange: (value: LatLng | null) => void;
  /** Used to find the place when the owner searches an address. */
  city: string;
  neighbourhood: string;
  address: string;
};

const PICK_DELTA = 0.008;

/**
 * Owner-side map to place the home precisely: search an address, use the current
 * position, tap the map or drag the pin. The exact point is stored privately;
 * tenants only see an approximate position.
 */
function LocationPicker({ value, onChange, city, neighbourhood, address }: LocationPickerProps) {
  const colors = useThemeColors();
  const mapRef = React.useRef<RNMapView>(null);
  const [busy, setBusy] = React.useState<'search' | 'locate' | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState('');

  function place(point: LatLng, animate = true) {
    onChange(point);
    setMessage(null);
    if (animate) {
      mapRef.current?.animateToRegion({ ...point, latitudeDelta: PICK_DELTA, longitudeDelta: PICK_DELTA }, 450);
    }
  }

  async function searchAddress() {
    const text = [query.trim() || address.trim(), neighbourhood.trim(), city.trim(), 'Maroc']
      .filter(Boolean)
      .join(', ');
    if (!query.trim() && !address.trim() && !neighbourhood.trim() && !city.trim()) {
      setMessage('Saisissez une adresse, ou au moins la ville et le quartier.');
      return;
    }
    setBusy('search');
    try {
      // Device geocoder (Apple / Google Play services): free, no API key.
      const results = await Location.geocodeAsync(text);
      if (results.length === 0) {
        setMessage('Adresse introuvable. Placez le repère à la main sur la carte.');
      } else {
        place({ latitude: results[0].latitude, longitude: results[0].longitude });
      }
    } catch {
      setMessage('Recherche indisponible. Placez le repère à la main sur la carte.');
    } finally {
      setBusy(null);
    }
  }

  async function useMyPosition() {
    setBusy('locate');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setMessage('Localisation refusée. Vous pouvez placer le repère à la main.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      place({ latitude: position.coords.latitude, longitude: position.coords.longitude });
    } catch {
      setMessage('Position indisponible pour le moment.');
    } finally {
      setBusy(null);
    }
  }

  function onMapPress(event: MapPressEvent) {
    place(event.nativeEvent.coordinate, false);
    Haptics.selectionAsync().catch(() => {});
  }

  const initialRegion = value
    ? { ...value, latitudeDelta: PICK_DELTA, longitudeDelta: PICK_DELTA }
    : DEFAULT_REGION;

  return (
    <View className="gap-3">
      <View className="flex-row gap-2">
        <View className="h-12 flex-1 flex-row items-center gap-2 rounded-xl border border-border bg-card px-3">
          <Search size={18} color={colors.mutedForeground} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Rechercher une adresse"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="search"
            onSubmitEditing={searchAddress}
            className="flex-1 text-foreground"
            accessibilityLabel="Rechercher une adresse"
          />
          {busy === 'search' && <ActivityIndicator color={colors.primary} />}
        </View>
        <Pressable
          onPress={useMyPosition}
          disabled={busy !== null}
          accessibilityLabel="Utiliser ma position"
          className="h-12 w-12 items-center justify-center rounded-xl border border-border bg-card active:opacity-70">
          {busy === 'locate' ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <LocateFixed size={20} color={colors.primary} />
          )}
        </Pressable>
      </View>

      <View className="h-60 overflow-hidden rounded-2xl border border-border">
        <MapView
          ref={mapRef}
          style={{ flex: 1 }}
          initialRegion={initialRegion}
          onPress={onMapPress}
          userInterfaceStyle={colors.isDark ? 'dark' : 'light'}
          customMapStyle={Platform.OS === 'android' && colors.isDark ? DARK_MAP_STYLE : undefined}
          toolbarEnabled={false}>
          {value && (
            <Marker
              coordinate={value}
              draggable
              onDragEnd={(event) => place(event.nativeEvent.coordinate, false)}
              pinColor={colors.primary}
            />
          )}
        </MapView>
        {!value && (
          <View pointerEvents="none" className="absolute inset-x-3 top-3 rounded-xl bg-card/95 px-3 py-2">
            <Text className="text-center text-xs text-muted-foreground">
              Touchez la carte pour placer votre logement
            </Text>
          </View>
        )}
      </View>

      {value ? (
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-1 flex-row items-center gap-2">
            <CheckCircle2 size={16} color={colors.primary} />
            <Text className="flex-1 text-xs text-muted-foreground">
              Position enregistrée. Faites glisser le repère pour l’ajuster.
            </Text>
          </View>
          <Pressable onPress={() => onChange(null)} hitSlop={8}>
            <Text className="text-xs font-semibold text-destructive">Retirer</Text>
          </Pressable>
        </View>
      ) : (
        <View className="flex-row items-center gap-2">
          <MapPin size={16} color={colors.mutedForeground} />
          <Text className="flex-1 text-xs text-muted-foreground">
            Sans position, l’annonce reste visible dans la liste mais pas sur la carte.
          </Text>
        </View>
      )}

      {message && <Text className="text-xs text-destructive">{message}</Text>}

      <Text className="text-xs text-muted-foreground">
        Confidentialité : les locataires voient une position approximative (à environ 200 m), jamais
        l’emplacement exact.
      </Text>
    </View>
  );
}

export { LocationPicker };
