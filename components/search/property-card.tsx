import { FavouriteButton } from '@/components/favourite-button';
import { PhotoCarousel } from '@/components/search/photo-carousel';
import { Text } from '@/components/ui/text';
import { formatDistance } from '@/lib/geo';
import { PROPERTY_TYPE_LABELS, formatAvailability, formatPrice } from '@/lib/listing-form';
import type { OwnerListing } from '@/lib/listings';
import * as React from 'react';
import { Pressable, View } from 'react-native';

type PropertyCardProps = {
  listing: OwnerListing;
  onPress: (listing: OwnerListing) => void;
};

function chargesLine(listing: OwnerListing): string | null {
  if (listing.chargesIncluded === true) return 'Charges comprises';
  if (listing.monthlyCharges > 0) return `+ ${formatPrice(listing.monthlyCharges)} de charges`;
  return null;
}

/** Listing card of the search results: photos, key facts, monthly price. */
function PropertyCardBase({ listing, onPress }: PropertyCardProps) {
  const facts = [
    listing.city,
    `${listing.surfaceArea.toLocaleString('fr-FR')} m²`,
    `${listing.bedrooms} ${listing.bedrooms > 1 ? 'chambres' : 'chambre'}`,
  ].join(' · ');
  const status = [listing.isFurnished ? 'Meublé' : 'Non meublé', formatAvailability(listing.availableFrom)]
    .filter(Boolean)
    .join(' · ');
  const charges = chargesLine(listing);

  return (
    <Pressable
      onPress={() => onPress(listing)}
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${formatPrice(listing.monthlyRent)} par mois`}
      className="overflow-hidden rounded-3xl border border-border bg-card active:opacity-90">
      <View>
        <PhotoCarousel urls={listing.photoUrls} height={210} />
        <View className="absolute left-3 top-3 rounded-full bg-card/95 px-3 py-1">
          <Text className="text-xs font-semibold text-foreground">{PROPERTY_TYPE_LABELS[listing.propertyType]}</Text>
        </View>
        <View className="absolute right-3 top-3">
          <FavouriteButton listingId={listing.id} />
        </View>
        {listing.distanceKm != null && (
          <View className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1">
            <Text className="text-xs font-semibold text-white">{formatDistance(listing.distanceKm)}</Text>
          </View>
        )}
      </View>

      <View className="gap-1 p-4">
        <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
          {listing.title}
        </Text>
        <Text className="text-sm text-muted-foreground" numberOfLines={1}>
          {listing.neighbourhood} · {facts}
        </Text>
        <Text className="text-sm text-muted-foreground" numberOfLines={1}>
          {status}
        </Text>
        <View className="mt-1 flex-row items-baseline gap-2">
          <Text className="text-lg font-bold text-foreground">
            {formatPrice(listing.monthlyRent)}
            <Text className="text-sm font-normal text-muted-foreground"> / mois</Text>
          </Text>
          {charges && <Text className="text-xs text-muted-foreground">{charges}</Text>}
        </View>
      </View>
    </Pressable>
  );
}

/** Memoised: a card only re-renders when its listing changes. */
const PropertyCard = React.memo(PropertyCardBase);

export { PropertyCard };
