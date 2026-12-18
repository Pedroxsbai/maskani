import type { LatLng } from '@/lib/geo';
import * as Location from 'expo-location';
import * as React from 'react';

type LocateResult = { ok: true; position: LatLng } | { ok: false; message: string };

/** Asks for the location permission only when the user taps a "my position" button. */
function useUserLocation() {
  const [isLocating, setIsLocating] = React.useState(false);

  const locate = React.useCallback(async (): Promise<LocateResult> => {
    setIsLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        return {
          ok: false,
          message: 'Localisation refusée. Autorisez-la dans les réglages du téléphone pour utiliser votre position.',
        };
      }
      const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
      const position = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      return { ok: true, position: { latitude: position.coords.latitude, longitude: position.coords.longitude } };
    } catch {
      return { ok: false, message: 'Position indisponible. Vérifiez que la localisation est activée.' };
    } finally {
      setIsLocating(false);
    }
  }, []);

  return { locate, isLocating };
}

/** Free device geocoding (no API key): turns a place name into coordinates. */
async function geocodePlace(text: string): Promise<LatLng | null> {
  try {
    const results = await Location.geocodeAsync(text);
    return results.length > 0 ? { latitude: results[0].latitude, longitude: results[0].longitude } : null;
  } catch {
    return null;
  }
}

export { geocodePlace, useUserLocation };
