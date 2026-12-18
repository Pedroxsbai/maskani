import type { LatLng } from '@/lib/geo';
import type { ListingInput, OwnerListing } from '@/lib/listings';
import type { Amenity, PropertyType } from '@/types/listing';

/** Raw text values of the listing form, as typed by the owner. */
type ListingFormValues = {
  title: string;
  description: string;
  propertyType: PropertyType;
  city: string;
  neighbourhood: string;
  exactAddress: string;
  monthlyRent: string;
  monthlyCharges: string;
  deposit: string;
  surfaceArea: string;
  bedrooms: string;
  bathrooms: string;
  floor: string;
  isFurnished: boolean;
  /** YYYY-MM-DD, or '' when the owner does not say. */
  availableFrom: string;
  /** Months, or '' when unknown. */
  minLeaseMonths: string;
  /** DH, or '' when unknown (never treated as 0). */
  agencyFee: string;
  chargesIncluded: boolean | null;
  amenities: Amenity[];
  /** Exact position picked on the map; stays private. */
  location: LatLng | null;
};

const EMPTY_LISTING_FORM: ListingFormValues = {
  title: '',
  description: '',
  propertyType: 'apartment',
  city: '',
  neighbourhood: '',
  exactAddress: '',
  monthlyRent: '',
  monthlyCharges: '0',
  deposit: '0',
  surfaceArea: '',
  bedrooms: '1',
  bathrooms: '1',
  floor: '',
  isFurnished: false,
  availableFrom: '',
  minLeaseMonths: '',
  agencyFee: '',
  chargesIncluded: null,
  amenities: [],
  location: null,
};

/** Accepts "3 500", "3500,50" or "3500.50". */
function parseAmount(value: string): number {
  const normalized = value.replace(/\s/g, '').replace(',', '.');
  return normalized === '' ? Number.NaN : Number(normalized);
}

type ValidationResult = { ok: true; values: ListingInput } | { ok: false; title: string; message: string };

function validateListingForm(form: ListingFormValues, photoCount: number, maxPhotos: number): ValidationResult {
  const fail = (title: string, message: string): ValidationResult => ({ ok: false, title, message });

  const title = form.title.trim();
  if (title.length < 5 || title.length > 120) {
    return fail('Titre', 'Le titre doit contenir entre 5 et 120 caractères.');
  }
  if (!form.description.trim()) {
    return fail('Champ obligatoire', 'Veuillez saisir la description.');
  }
  if (!form.city.trim() || !form.neighbourhood.trim()) {
    return fail('Localisation', 'Veuillez saisir la ville et le quartier.');
  }

  const monthlyRent = parseAmount(form.monthlyRent);
  if (!Number.isFinite(monthlyRent) || monthlyRent <= 0) {
    return fail('Loyer invalide', 'Saisissez un loyer mensuel valide.');
  }
  const monthlyCharges = form.monthlyCharges.trim() === '' ? 0 : parseAmount(form.monthlyCharges);
  if (!Number.isFinite(monthlyCharges) || monthlyCharges < 0) {
    return fail('Charges invalides', 'Les charges doivent être un montant positif ou 0.');
  }
  const deposit = form.deposit.trim() === '' ? 0 : parseAmount(form.deposit);
  if (!Number.isFinite(deposit) || deposit < 0) {
    return fail('Caution invalide', 'La caution doit être un montant positif ou 0.');
  }

  const surfaceArea = parseAmount(form.surfaceArea);
  if (!Number.isFinite(surfaceArea) || surfaceArea <= 0) {
    return fail('Surface invalide', 'Saisissez une surface valide.');
  }

  const bedrooms = Number(form.bedrooms.trim() || '0');
  const bathrooms = Number(form.bathrooms.trim() || '0');
  if (!Number.isInteger(bedrooms) || bedrooms < 0 || !Number.isInteger(bathrooms) || bathrooms < 0) {
    return fail('Pièces invalides', 'Le nombre de chambres et de salles de bain doit être un entier positif.');
  }

  let floor: number | null = null;
  if (form.floor.trim() !== '') {
    floor = Number(form.floor.trim());
    if (!Number.isInteger(floor)) {
      return fail('Étage invalide', "L'étage doit être un nombre entier.");
    }
  }

  let agencyFee: number | null = null;
  if (form.agencyFee.trim() !== '') {
    agencyFee = parseAmount(form.agencyFee);
    if (!Number.isFinite(agencyFee) || agencyFee < 0) {
      return fail("Frais d'agence invalides", "Les frais d'agence doivent être un montant positif ou 0.");
    }
  }

  let minLeaseMonths: number | null = null;
  if (form.minLeaseMonths.trim() !== '') {
    minLeaseMonths = Number(form.minLeaseMonths.trim());
    if (!Number.isInteger(minLeaseMonths) || minLeaseMonths < 1 || minLeaseMonths > 60) {
      return fail('Durée minimale invalide', 'La durée minimale doit être un nombre de mois entre 1 et 60.');
    }
  }

  if (photoCount === 0) {
    return fail('Photos obligatoires', 'Ajoutez au moins une photo.');
  }
  if (photoCount > maxPhotos) {
    return fail('Trop de photos', `Vous pouvez ajouter ${maxPhotos} photos maximum.`);
  }

  return {
    ok: true,
    values: {
      title,
      description: form.description.trim(),
      propertyType: form.propertyType,
      city: form.city.trim(),
      neighbourhood: form.neighbourhood.trim(),
      exactAddress: form.exactAddress.trim(),
      monthlyRent,
      monthlyCharges,
      deposit,
      surfaceArea,
      bedrooms,
      bathrooms,
      floor,
      isFurnished: form.isFurnished,
      availableFrom: form.availableFrom || null,
      minLeaseMonths,
      agencyFee,
      chargesIncluded: form.chargesIncluded,
      amenities: form.amenities,
      location: form.location,
    },
  };
}

function listingToForm(listing: OwnerListing, exactAddress: string, location: LatLng | null): ListingFormValues {
  return {
    title: listing.title,
    description: listing.description,
    propertyType: listing.propertyType,
    city: listing.city,
    neighbourhood: listing.neighbourhood,
    exactAddress,
    monthlyRent: String(listing.monthlyRent),
    monthlyCharges: String(listing.monthlyCharges),
    deposit: String(listing.deposit),
    surfaceArea: String(listing.surfaceArea),
    bedrooms: String(listing.bedrooms),
    bathrooms: String(listing.bathrooms),
    floor: listing.floor == null ? '' : String(listing.floor),
    isFurnished: listing.isFurnished,
    availableFrom: listing.availableFrom ?? '',
    minLeaseMonths: listing.minLeaseMonths == null ? '' : String(listing.minLeaseMonths),
    agencyFee: listing.agencyFee == null ? '' : String(listing.agencyFee),
    chargesIncluded: listing.chargesIncluded,
    amenities: listing.amenities,
    location,
  };
}

function formatPrice(amount: number): string {
  return `${amount.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} DH`;
}

const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  apartment: 'Appartement',
  house: 'Maison',
  studio: 'Studio',
  villa: 'Villa',
  room: 'Chambre',
  shared: 'Colocation',
};

const AMENITY_LABELS: Record<Amenity, string> = {
  wifi: 'Wi-Fi',
  parking: 'Parking',
  elevator: 'Ascenseur',
  air_conditioning: 'Climatisation',
  balcony: 'Balcon',
  terrace: 'Terrasse',
  equipped_kitchen: 'Cuisine équipée',
  security: 'Sécurité',
};

function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/** First day of the next `count` months, for availability choices. */
function upcomingMonthStarts(count: number): { iso: string; label: string }[] {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() + index + 1, 1);
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
    return { iso, label: date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) };
  });
}

/** "Disponible immédiatement", "Disponible dès le 1 février", or null when unknown. */
function formatAvailability(availableFrom: string | null): string | null {
  if (!availableFrom) return null;
  if (availableFrom <= todayIso()) return 'Disponible immédiatement';
  const date = new Date(`${availableFrom}T00:00:00`);
  return `Disponible dès le ${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
}

export {
  AMENITY_LABELS,
  EMPTY_LISTING_FORM,
  PROPERTY_TYPE_LABELS,
  formatAvailability,
  formatPrice,
  listingToForm,
  parseAmount,
  todayIso,
  upcomingMonthStarts,
  validateListingForm,
};
export type { ListingFormValues };
