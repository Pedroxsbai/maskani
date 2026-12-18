import type { MapStyleElement } from '@/components/native-map';

/**
 * Dark Google Maps style (Android). iOS follows the system through `userInterfaceStyle`.
 * Colours follow the MASKANI dark theme (navy background, muted labels).
 */
const DARK_MAP_STYLE: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#111c2c' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8fa1b8' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0b1320' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#24344a' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#14243a' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#0f2a26' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1c2a3f' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#0b1320' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#24405a' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#18263a' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0a2236' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#4b6a88' }] },
];

export { DARK_MAP_STYLE };
