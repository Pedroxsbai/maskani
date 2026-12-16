import { Text } from '@/components/ui/text';
import { PROPERTY_TYPE_LABELS, formatPrice } from '@/lib/listing-form';
import type { OwnerListing } from '@/lib/listings';
import { BedDouble, Home, MapPin, Maximize, Sofa } from 'lucide-react-native';
import { Image, Pressable, View } from 'react-native';

type ListingCardProps = {
  listing: OwnerListing;
  onPress: () => void;
};

function ListingCard({ listing, onPress }: ListingCardProps) {
  const cover = listing.photoUrls[0];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${formatPrice(listing.monthlyRent)} par mois`}
      className="overflow-hidden rounded-2xl border border-border bg-card active:opacity-80">
      {cover ? (
        <Image source={{ uri: cover }} className="h-44 w-full bg-secondary" resizeMode="cover" />
      ) : (
        <View className="h-44 items-center justify-center bg-secondary">
          <Home size={44} color="#168F75" />
        </View>
      )}

      <View className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1">
        <Text className="text-xs font-semibold text-foreground">
          {PROPERTY_TYPE_LABELS[listing.propertyType]}
        </Text>
      </View>

      <View className="gap-2 p-4">
        <Text className="text-lg font-bold text-primary">
          {formatPrice(listing.monthlyRent)}
          <Text className="text-xs font-normal text-muted-foreground"> / mois</Text>
        </Text>

        <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
          {listing.title}
        </Text>

        <View className="flex-row items-center gap-1">
          <MapPin size={14} color="#64748B" />
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            {listing.neighbourhood}, {listing.city}
          </Text>
        </View>

        <View className="flex-row flex-wrap gap-4">
          <View className="flex-row items-center gap-1">
            <Maximize size={14} color="#64748B" />
            <Text className="text-xs text-muted-foreground">{listing.surfaceArea} m²</Text>
          </View>
          <View className="flex-row items-center gap-1">
            <BedDouble size={14} color="#64748B" />
            <Text className="text-xs text-muted-foreground">
              {listing.bedrooms} {listing.bedrooms > 1 ? 'chambres' : 'chambre'}
            </Text>
          </View>
          {listing.isFurnished && (
            <View className="flex-row items-center gap-1">
              <Sofa size={14} color="#64748B" />
              <Text className="text-xs text-muted-foreground">Meublé</Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

export { ListingCard };
