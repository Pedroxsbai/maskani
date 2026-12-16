import type { ListingInput, OwnerListing } from '@/lib/listings';
import type { PropertyType } from '@/types/listing';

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
    },
  };
}

function listingToForm(listing: OwnerListing, exactAddress: string): ListingFormValues {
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
  };
}

function formatPrice(amount: number): string {
  return `${amount.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} DH`;
}

const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  apartment: 'Appartement',
  house: 'Maison',
  studio: 'Studio',
};

export { EMPTY_LISTING_FORM, PROPERTY_TYPE_LABELS, formatPrice, listingToForm, parseAmount, validateListingForm };
export type { ListingFormValues };
