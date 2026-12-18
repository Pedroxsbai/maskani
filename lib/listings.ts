import { supabase } from '@/lib/supabase';
import { boundsAround, distanceKm, type Bounds, type LatLng } from '@/lib/geo';
import type { Amenity, ListingStatus, PropertyType, PublicListing } from '@/types/listing';
import type { PostgrestError } from '@supabase/supabase-js';

const PHOTO_BUCKET = 'listing-photos';
const MAX_PHOTOS = 8;
const SEARCH_PAGE_SIZE = 20;
/** Upper bound for map and proximity queries, which are not paginated. */
const MAP_RESULTS_LIMIT = 300;

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

/** Statuses stored in the `listings` table (see 20261108000000_create_listings.sql). */
type StoredListingStatus = Extract<ListingStatus, 'draft' | 'published' | 'rented'>;

type ListingPhoto = { path: string; url: string };

type OwnerListing = PublicListing & {
  photos: ListingPhoto[];
  /** Straight-line distance from the proximity point, when one is set. */
  distanceKm?: number;
};

type ListingRow = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  property_type: PropertyType;
  city: string;
  neighbourhood: string;
  monthly_rent: number | string;
  monthly_charges: number | string;
  deposit: number | string;
  surface_area: number | string;
  bedrooms: number;
  bathrooms: number;
  floor: number | null;
  is_furnished: boolean;
  available_from: string | null;
  min_lease_months: number | null;
  agency_fee: number | string | null;
  charges_included: boolean | null;
  amenities: Amenity[] | null;
  approx_latitude: number | null;
  approx_longitude: number | null;
  status: StoredListingStatus;
  created_at: string;
  updated_at: string;
  listing_photos: { storage_path: string; display_order: number }[] | null;
};

const LISTING_COLUMNS = `
  id, owner_id, title, description, property_type, city, neighbourhood,
  monthly_rent, monthly_charges, deposit, surface_area, bedrooms, bathrooms,
  floor, is_furnished, available_from, min_lease_months, agency_fee,
  charges_included, amenities, approx_latitude, approx_longitude,
  status, created_at, updated_at,
  listing_photos (storage_path, display_order)
`;

const DEFAULT_ERROR = 'Une erreur est survenue. Vérifiez votre connexion Internet et réessayez.';

function toMessage(error: PostgrestError | Error | null | undefined): string {
  if (error && 'code' in error && error.code === '42501') {
    return "Action refusée. Vérifiez que le mode propriétaire est activé et que l'annonce vous appartient.";
  }
  return DEFAULT_ERROR;
}

function photoUrl(path: string): string {
  return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

function toListing(row: ListingRow): OwnerListing {
  const photos = [...(row.listing_photos ?? [])]
    .sort((a, b) => a.display_order - b.display_order)
    .map((photo) => ({ path: photo.storage_path, url: photoUrl(photo.storage_path) }));

  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    description: row.description,
    propertyType: row.property_type,
    city: row.city,
    neighbourhood: row.neighbourhood,
    // Public position is the approximate one; the exact position stays private.
    latitude: row.approx_latitude,
    longitude: row.approx_longitude,
    monthlyRent: Number(row.monthly_rent),
    monthlyCharges: Number(row.monthly_charges),
    deposit: Number(row.deposit),
    surfaceArea: Number(row.surface_area),
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    floor: row.floor,
    isFurnished: row.is_furnished,
    availableFrom: row.available_from,
    minLeaseMonths: row.min_lease_months,
    agencyFee: row.agency_fee == null ? null : Number(row.agency_fee),
    chargesIncluded: row.charges_included,
    amenities: row.amenities ?? [],
    photoUrls: photos.map((photo) => photo.url),
    photos,
    status: row.status,
    hiddenReason: null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ---------------------------------------------------------------------------
// Owner side (Turn 02)
// ---------------------------------------------------------------------------

type OwnerAccess = { ownerModeEnabled: boolean; accountActive: boolean };

async function fetchOwnerAccess(userId: string): Promise<Result<OwnerAccess>> {
  const { data, error } = await supabase
    .from('profiles')
    .select('owner_mode_enabled, status')
    .eq('id', userId)
    .single();

  if (error || !data) {
    return { ok: false, message: toMessage(error) };
  }
  return {
    ok: true,
    data: { ownerModeEnabled: data.owner_mode_enabled, accountActive: data.status === 'active' },
  };
}

async function fetchMyListings(ownerId: string): Promise<Result<OwnerListing[]>> {
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_COLUMNS)
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false });

  if (error) {
    return { ok: false, message: toMessage(error) };
  }
  return { ok: true, data: (data as unknown as ListingRow[]).map(toListing) };
}

type PrivateDetails = { exactAddress: string; location: LatLng | null };

/** Exact address and position: readable by the owner only (RLS on listing_private_details). */
async function fetchPrivateDetails(listingId: string): Promise<Result<PrivateDetails>> {
  const { data, error } = await supabase
    .from('listing_private_details')
    .select('exact_address, latitude, longitude')
    .eq('listing_id', listingId)
    .maybeSingle();

  if (error) {
    return { ok: false, message: toMessage(error) };
  }
  const location =
    data?.latitude != null && data?.longitude != null
      ? { latitude: Number(data.latitude), longitude: Number(data.longitude) }
      : null;
  return { ok: true, data: { exactAddress: data?.exact_address ?? '', location } };
}

type ListingInput = {
  title: string;
  description: string;
  propertyType: PropertyType;
  city: string;
  neighbourhood: string;
  exactAddress: string;
  monthlyRent: number;
  monthlyCharges: number;
  deposit: number;
  surfaceArea: number;
  bedrooms: number;
  bathrooms: number;
  floor: number | null;
  isFurnished: boolean;
  availableFrom: string | null;
  minLeaseMonths: number | null;
  agencyFee: number | null;
  chargesIncluded: boolean | null;
  amenities: Amenity[];
  /** Exact position, stored privately. The public map shows an approximate one. */
  location: LatLng | null;
};

/** A photo already stored for the listing, or a new one picked on the phone. */
type PhotoInput =
  | { kind: 'existing'; path: string; url: string }
  | { kind: 'new'; uri: string; mimeType?: string | null };

type SaveListingInput = {
  ownerId: string;
  listingId?: string;
  values: ListingInput;
  photos: PhotoInput[];
  previousPhotoPaths?: string[];
  status: Extract<StoredListingStatus, 'draft' | 'published'>;
};

function toRow(values: ListingInput) {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    property_type: values.propertyType,
    city: values.city.trim(),
    neighbourhood: values.neighbourhood.trim(),
    monthly_rent: values.monthlyRent,
    monthly_charges: values.monthlyCharges,
    deposit: values.deposit,
    surface_area: values.surfaceArea,
    bedrooms: values.bedrooms,
    bathrooms: values.bathrooms,
    floor: values.floor,
    is_furnished: values.isFurnished,
    available_from: values.availableFrom,
    min_lease_months: values.minLeaseMonths,
    agency_fee: values.agencyFee,
    charges_included: values.chargesIncluded,
    amenities: values.amenities,
  };
}

function extensionFor(uri: string, mimeType?: string | null): { ext: string; contentType: string } {
  const fromMime = mimeType?.split('/')[1]?.toLowerCase();
  const fromUri = uri.split('?')[0].split('.').pop()?.toLowerCase();
  const ext = (fromMime || fromUri || 'jpg').replace('jpeg', 'jpg');
  const allowed = ['jpg', 'png', 'webp', 'heic'];
  const safeExt = allowed.includes(ext) ? ext : 'jpg';
  return { ext: safeExt, contentType: `image/${safeExt === 'jpg' ? 'jpeg' : safeExt}` };
}

async function uploadPhoto(ownerId: string, listingId: string, uri: string, mimeType?: string | null) {
  const { ext, contentType } = extensionFor(uri, mimeType);
  const path = `${ownerId}/${listingId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const body = await (await fetch(uri)).arrayBuffer();

  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, body, { contentType });
  if (error) {
    throw error;
  }
  return path;
}

/**
 * Creates or updates a listing with its private address and photos.
 * A new listing is saved as a draft first and only switched to `published`
 * once every photo is stored, so a failed upload never publishes an incomplete listing.
 */
async function saveListing(input: SaveListingInput): Promise<Result<{ id: string }>> {
  const { ownerId, values, photos, status } = input;

  if (photos.length === 0 || photos.length > MAX_PHOTOS) {
    return { ok: false, message: `Ajoutez entre 1 et ${MAX_PHOTOS} photos.` };
  }

  let listingId = input.listingId;

  if (listingId) {
    const { error } = await supabase.from('listings').update(toRow(values)).eq('id', listingId);
    if (error) {
      return { ok: false, message: toMessage(error) };
    }
  } else {
    const { data, error } = await supabase
      .from('listings')
      .insert({ ...toRow(values), owner_id: ownerId, status: 'draft' })
      .select('id')
      .single();
    if (error || !data) {
      return { ok: false, message: toMessage(error) };
    }
    listingId = data.id as string;
  }

  const { error: addressError } = await supabase
    .from('listing_private_details')
    .upsert({
      listing_id: listingId,
      exact_address: values.exactAddress.trim(),
      latitude: values.location?.latitude ?? null,
      longitude: values.location?.longitude ?? null,
    });
  if (addressError) {
    return { ok: false, message: toMessage(addressError) };
  }

  const uploadedPaths: string[] = [];
  try {
    const orderedPaths: string[] = [];
    for (const photo of photos) {
      if (photo.kind === 'existing') {
        orderedPaths.push(photo.path);
      } else {
        const path = await uploadPhoto(ownerId, listingId, photo.uri, photo.mimeType);
        uploadedPaths.push(path);
        orderedPaths.push(path);
      }
    }

    // Rewrite the photo list: unique (listing_id, display_order) makes in-place reordering fragile.
    const { error: clearError } = await supabase.from('listing_photos').delete().eq('listing_id', listingId);
    if (clearError) {
      throw clearError;
    }
    const { error: insertError } = await supabase.from('listing_photos').insert(
      orderedPaths.map((path, index) => ({ listing_id: listingId, storage_path: path, display_order: index }))
    );
    if (insertError) {
      throw insertError;
    }
  } catch (error) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from(PHOTO_BUCKET).remove(uploadedPaths);
    }
    return { ok: false, message: "Les photos n'ont pas pu être enregistrées. " + toMessage(error as Error) };
  }

  const keptPaths = new Set(photos.flatMap((photo) => (photo.kind === 'existing' ? [photo.path] : [])));
  const removedPaths = (input.previousPhotoPaths ?? []).filter((path) => !keptPaths.has(path));
  if (removedPaths.length > 0) {
    await supabase.storage.from(PHOTO_BUCKET).remove(removedPaths);
  }

  const statusResult = await setListingStatus(listingId, status);
  if (!statusResult.ok) {
    return statusResult;
  }
  return { ok: true, data: { id: listingId } };
}

async function setListingStatus(listingId: string, status: StoredListingStatus): Promise<Result<null>> {
  const { data, error } = await supabase.from('listings').update({ status }).eq('id', listingId).select('id');
  if (error) {
    return { ok: false, message: toMessage(error) };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: "Cette annonce n'existe plus ou ne vous appartient pas." };
  }
  return { ok: true, data: null };
}

async function deleteListing(listing: Pick<OwnerListing, 'id' | 'photos'>): Promise<Result<null>> {
  const { data, error } = await supabase.from('listings').delete().eq('id', listing.id).select('id');
  if (error) {
    return { ok: false, message: toMessage(error) };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: "Cette annonce n'existe plus ou ne vous appartient pas." };
  }
  // Rows in listing_photos are removed by the cascade; the files themselves are not.
  if (listing.photos.length > 0) {
    await supabase.storage.from(PHOTO_BUCKET).remove(listing.photos.map((photo) => photo.path));
  }
  return { ok: true, data: null };
}

// ---------------------------------------------------------------------------
// Public side (Turn 03)
// ---------------------------------------------------------------------------

type ListingFilters = {
  query?: string;
  city?: string;
  neighbourhood?: string;
  minRent?: number | null;
  maxRent?: number | null;
  propertyTypes?: PropertyType[];
  minBedrooms?: number | null;
  minBathrooms?: number | null;
  minSurface?: number | null;
  furnished?: boolean | null;
  /** Only homes free on or before this day (YYYY-MM-DD). */
  moveInBy?: string | null;
  /** Desired lease length: keeps homes whose minimum lease fits it. */
  leaseMonths?: number | null;
  amenities?: Amenity[];
  chargesIncluded?: boolean | null;
  maxDeposit?: number | null;
  noAgencyFee?: boolean | null;
  /** Visible map area ("Rechercher dans cette zone"). */
  bounds?: Bounds | null;
  /** Homes around a place, within radiusKm (straight line). */
  near?: (LatLng & { radiusKm: number; label: string }) | null;
};

type ListingSort = 'recent' | 'price_asc' | 'price_desc' | 'surface_desc' | 'distance';

type SearchPage = { items: OwnerListing[]; total: number | null; hasMore: boolean };

/** Escapes characters that have a meaning in PostgREST `ilike` / `or` filters. */
function likePattern(value: string): string {
  return `%${value.trim().replace(/[\\%_]/g, (char) => `\\${char}`).replace(/[,()"]/g, ' ')}%`;
}

function today(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

/**
 * Published listings matching the filters, for the list and the map alike.
 * - Without `near`: paginated (`page` starts at 0), with the total count.
 * - With `near`: everything in the circle (up to MAP_RESULTS_LIMIT), sorted by distance.
 */
async function searchListings(
  filters: ListingFilters,
  sort: ListingSort,
  page = 0
): Promise<Result<SearchPage>> {
  let request = supabase.from('listings').select(LISTING_COLUMNS, { count: 'exact' }).eq('status', 'published');

  if (filters.query?.trim()) {
    const pattern = likePattern(filters.query);
    request = request.or(
      `title.ilike.${pattern},city.ilike.${pattern},neighbourhood.ilike.${pattern},description.ilike.${pattern}`
    );
  }
  if (filters.city?.trim()) request = request.ilike('city', likePattern(filters.city));
  if (filters.neighbourhood?.trim()) request = request.ilike('neighbourhood', likePattern(filters.neighbourhood));
  if (filters.minRent != null) request = request.gte('monthly_rent', filters.minRent);
  if (filters.maxRent != null) request = request.lte('monthly_rent', filters.maxRent);
  if (filters.propertyTypes && filters.propertyTypes.length > 0) request = request.in('property_type', filters.propertyTypes);
  if (filters.minBedrooms != null) request = request.gte('bedrooms', filters.minBedrooms);
  if (filters.minBathrooms != null) request = request.gte('bathrooms', filters.minBathrooms);
  if (filters.minSurface != null) request = request.gte('surface_area', filters.minSurface);
  if (filters.furnished != null) request = request.eq('is_furnished', filters.furnished);
  // Unknown availability (NULL) is excluded: we only keep what the owner confirmed.
  if (filters.moveInBy) request = request.lte('available_from', filters.moveInBy);
  if (filters.leaseMonths != null) {
    request = request.or(`min_lease_months.is.null,min_lease_months.lte.${filters.leaseMonths}`);
  }
  if (filters.amenities && filters.amenities.length > 0) request = request.contains('amenities', filters.amenities);
  if (filters.chargesIncluded) request = request.eq('charges_included', true);
  if (filters.maxDeposit != null) request = request.lte('deposit', filters.maxDeposit);
  if (filters.noAgencyFee) request = request.eq('agency_fee', 0);

  const area = filters.near ? boundsAround(filters.near, filters.near.radiusKm) : filters.bounds;
  if (area) {
    request = request
      .gte('approx_latitude', area.south)
      .lte('approx_latitude', area.north)
      .gte('approx_longitude', area.west)
      .lte('approx_longitude', area.east);
  }

  switch (sort) {
    case 'price_asc':
      request = request.order('monthly_rent', { ascending: true });
      break;
    case 'price_desc':
      request = request.order('monthly_rent', { ascending: false });
      break;
    case 'surface_desc':
      request = request.order('surface_area', { ascending: false });
      break;
    default:
      request = request.order('created_at', { ascending: false });
  }

  if (filters.near) {
    const near = filters.near;
    const { data, error } = await request.range(0, MAP_RESULTS_LIMIT - 1);
    if (error) return { ok: false, message: toMessage(error) };
    let items = (data as unknown as ListingRow[])
      .map(toListing)
      .flatMap((listing) => {
        if (listing.latitude == null || listing.longitude == null) return [];
        const km = distanceKm(near, { latitude: listing.latitude, longitude: listing.longitude });
        return km <= near.radiusKm ? [{ ...listing, distanceKm: km }] : [];
      });
    if (sort === 'distance') items = items.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    return { ok: true, data: { items, total: items.length, hasMore: false } };
  }

  const from = page * SEARCH_PAGE_SIZE;
  const { data, error, count } = await request.range(from, from + SEARCH_PAGE_SIZE - 1);
  if (error) {
    return { ok: false, message: toMessage(error) };
  }
  const items = (data as unknown as ListingRow[]).map(toListing);
  const total = count ?? null;
  return {
    ok: true,
    data: { items, total, hasMore: total != null ? from + items.length < total : items.length === SEARCH_PAGE_SIZE },
  };
}

/** Distinct cities and neighbourhoods of published listings matching `text`, for search suggestions. */
async function fetchPlaceSuggestions(text: string): Promise<Result<{ city: string; neighbourhood: string }[]>> {
  const pattern = likePattern(text);
  const { data, error } = await supabase
    .from('listings')
    .select('city, neighbourhood')
    .eq('status', 'published')
    .or(`city.ilike.${pattern},neighbourhood.ilike.${pattern}`)
    .limit(60);
  if (error) return { ok: false, message: toMessage(error) };
  const seen = new Set<string>();
  const places: { city: string; neighbourhood: string }[] = [];
  for (const row of data ?? []) {
    const key = `${row.city.toLowerCase()}|${row.neighbourhood.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      places.push({ city: row.city, neighbourhood: row.neighbourhood });
    }
  }
  return { ok: true, data: places.slice(0, 8) };
}

/** Published listings by id, in the given order (favourites). */
async function fetchListingsByIds(ids: string[]): Promise<Result<OwnerListing[]>> {
  if (ids.length === 0) return { ok: true, data: [] };
  const { data, error } = await supabase.from('listings').select(LISTING_COLUMNS).in('id', ids);
  if (error) return { ok: false, message: toMessage(error) };
  const byId = new Map((data as unknown as ListingRow[]).map((row) => [row.id, toListing(row)]));
  return { ok: true, data: ids.flatMap((id) => byId.get(id) ?? []) };
}

/** One listing: published ones for everybody, any status for its owner (RLS). Never the exact address. */
async function fetchListing(listingId: string): Promise<Result<OwnerListing | null>> {
  const { data, error } = await supabase.from('listings').select(LISTING_COLUMNS).eq('id', listingId).maybeSingle();
  if (error) {
    return { ok: false, message: toMessage(error) };
  }
  return { ok: true, data: data ? toListing(data as unknown as ListingRow) : null };
}

export {
  MAX_PHOTOS,
  deleteListing,
  fetchListing,
  fetchMyListings,
  fetchListingsByIds,
  fetchOwnerAccess,
  fetchPlaceSuggestions,
  fetchPrivateDetails,
  saveListing,
  searchListings,
  setListingStatus,
};
export type {
  ListingFilters,
  ListingInput,
  ListingPhoto,
  ListingSort,
  OwnerListing,
  PhotoInput,
  PrivateDetails,
  Result,
  SearchPage,
  StoredListingStatus,
};
