type PropertyType = 'apartment' | 'house' | 'studio' | 'villa' | 'room' | 'shared';

type Amenity =
  | 'wifi'
  | 'parking'
  | 'elevator'
  | 'air_conditioning'
  | 'balcony'
  | 'terrace'
  | 'equipped_kitchen'
  | 'security';

type ListingStatus = 'draft' | 'published' | 'rented' | 'hidden' | 'deleted';

type Listing = {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  propertyType: PropertyType;
  city: string;
  neighbourhood: string;
  exactAddress: string;
  latitude: number | null;
  longitude: number | null;
  monthlyRent: number;
  monthlyCharges: number;
  deposit: number;
  surfaceArea: number;
  bedrooms: number;
  bathrooms: number;
  floor: number | null;
  isFurnished: boolean;
  /** First day the home can be moved into; null when the owner did not say. */
  availableFrom: string | null;
  /** Shortest lease the owner accepts, in months; null when unknown. */
  minLeaseMonths: number | null;
  /** One-off agency fee in DH; null when unknown (never assumed to be 0). */
  agencyFee: number | null;
  /** Whether charges are included in the rent; null when unknown. */
  chargesIncluded: boolean | null;
  amenities: Amenity[];
  photoUrls: string[];
  status: ListingStatus;
  hiddenReason: string | null;
  createdAt: string;
  updatedAt: string;
};

type PublicListing = Omit<Listing, 'exactAddress'>;

export type { Amenity, Listing, ListingStatus, PropertyType, PublicListing };
