/** Small geography helpers for the map search. No external service is used. */

type LatLng = { latitude: number; longitude: number };

type Bounds = { north: number; south: number; east: number; west: number };

type MapRegion = LatLng & { latitudeDelta: number; longitudeDelta: number };

const EARTH_RADIUS_KM = 6371;

/** Straight-line ("as the crow flies") distance in km between two points. */
function distanceKm(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Rectangle that contains the circle of `radiusKm` around `center` (used to pre-filter in the database). */
function boundsAround(center: LatLng, radiusKm: number): Bounds {
  const latDelta = radiusKm / 111.32;
  const lngDelta = radiusKm / (111.32 * Math.max(0.01, Math.cos((center.latitude * Math.PI) / 180)));
  return {
    north: center.latitude + latDelta,
    south: center.latitude - latDelta,
    east: center.longitude + lngDelta,
    west: center.longitude - lngDelta,
  };
}

function regionToBounds(region: MapRegion): Bounds {
  return {
    north: region.latitude + region.latitudeDelta / 2,
    south: region.latitude - region.latitudeDelta / 2,
    east: region.longitude + region.longitudeDelta / 2,
    west: region.longitude - region.longitudeDelta / 2,
  };
}

/** Smallest region showing every point, with some margin. */
function regionForPoints(points: LatLng[], fallback: MapRegion): MapRegion {
  if (points.length === 0) return fallback;
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const north = Math.max(...lats);
  const south = Math.min(...lats);
  const east = Math.max(...lngs);
  const west = Math.min(...lngs);
  return {
    latitude: (north + south) / 2,
    longitude: (east + west) / 2,
    latitudeDelta: Math.max(0.02, (north - south) * 1.6),
    longitudeDelta: Math.max(0.02, (east - west) * 1.6),
  };
}

function formatDistance(km: number): string {
  if (km < 1) return `≈ ${Math.max(100, Math.round((km * 1000) / 100) * 100)} m`;
  return `≈ ${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;
}

type Cluster<T> = { id: string; latitude: number; longitude: number; items: T[] };

/**
 * Groups points that would overlap on screen. The grid cell is a fraction of the
 * visible region, so groups split apart as the user zooms in.
 */
function clusterPoints<T extends LatLng & { id: string }>(points: T[], region: MapRegion, cellsAcross = 7): Cluster<T>[] {
  const cellLat = region.latitudeDelta / cellsAcross;
  const cellLng = region.longitudeDelta / cellsAcross;
  const cells = new Map<string, T[]>();
  for (const point of points) {
    const key = `${Math.floor(point.latitude / cellLat)}:${Math.floor(point.longitude / cellLng)}`;
    const cell = cells.get(key);
    if (cell) cell.push(point);
    else cells.set(key, [point]);
  }
  return [...cells.values()].map((items) => ({
    id: items.length === 1 ? items[0].id : `cluster-${items.map((item) => item.id).join('-')}`,
    latitude: items.reduce((sum, item) => sum + item.latitude, 0) / items.length,
    longitude: items.reduce((sum, item) => sum + item.longitude, 0) / items.length,
    items,
  }));
}

/** Default view: Morocco, centred on Oujda. */
const DEFAULT_REGION: MapRegion = {
  latitude: 34.6814,
  longitude: -1.9086,
  latitudeDelta: 0.12,
  longitudeDelta: 0.12,
};

export { DEFAULT_REGION, boundsAround, clusterPoints, distanceKm, formatDistance, regionForPoints, regionToBounds };
export type { Bounds, Cluster, LatLng, MapRegion };
