import { EmptyState } from '@/components/empty-state';
import { FavouriteButton } from '@/components/favourite-button';
import { MoveInCostSummary } from '@/components/move-in-cost-summary';
import { VisitRequestSheet } from '@/components/visits/visit-request-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { AMENITY_LABELS, PROPERTY_TYPE_LABELS, formatAvailability, formatPrice } from '@/lib/listing-form';
import { fetchListing, type OwnerListing } from '@/lib/listings';
import { contactMessageFor } from '@/lib/messages';
import { useSession } from '@/providers/session-provider';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  CalendarPlus,
  MessageCircle,
  Bath,
  BedDouble,
  Building2,
  CalendarDays,
  Clock3,
  Home,
  MapPin,
  Maximize,
  Pencil,
  Sofa,
  type LucideIcon,
} from 'lucide-react-native';
import * as React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

const STATUS_NOTICE: Partial<Record<OwnerListing['status'], string>> = {
  draft: 'Brouillon : cette annonce n’est visible que par vous.',
  rented: 'Ce logement est loué : il n’apparaît plus dans la recherche.',
};

function Feature({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <View className="w-[47%] flex-row items-center gap-2 rounded-xl bg-secondary px-3 py-3">
      <Icon size={18} color="#168F75" />
      <Text className="flex-1 text-sm text-foreground">{label}</Text>
    </View>
  );
}

function PriceRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className={strong ? 'font-bold text-foreground' : 'text-sm text-muted-foreground'}>{label}</Text>
      <Text className={strong ? 'text-lg font-bold text-primary' : 'text-sm font-semibold text-foreground'}>
        {value}
      </Text>
    </View>
  );
}

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const { width } = useWindowDimensions();

  const [listing, setListing] = React.useState<OwnerListing | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [photoIndex, setPhotoIndex] = React.useState(0);
  const [isVisitSheetOpen, setIsVisitSheetOpen] = React.useState(false);

  const load = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const result = await fetchListing(id);
    if (result.ok) {
      setListing(result.data);
    } else {
      setError(result.message);
    }
    setIsLoading(false);
  }, [id]);

  React.useEffect(() => {
    load();
  }, [load]);

  function onPhotoScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setPhotoIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  }

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color="#168F75" />
      </View>
    );
  }

  if (error || !listing) {
    return (
      <EmptyState
        icon={Home}
        title={error ? 'Chargement impossible' : 'Annonce indisponible'}
        description={error ?? 'Cette annonce a été retirée ou n’existe pas.'}>
        <View className="flex-row gap-2">
          <Button variant="secondary" onPress={() => router.back()}>
            <Text>Retour</Text>
          </Button>
          {error && (
            <Button onPress={load}>
              <Text>Réessayer</Text>
            </Button>
          )}
        </View>
      </EmptyState>
    );
  }

  const isOwner = session?.user.id === listing.ownerId;
  const notice = STATUS_NOTICE[listing.status];
  const photoHeight = Math.round(width * 0.75);

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View>
          {listing.photoUrls.length > 0 ? (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onPhotoScroll}>
              {listing.photoUrls.map((url, index) => (
                <Image
                  key={url}
                  source={{ uri: url }}
                  style={{ width, height: photoHeight }}
                  resizeMode="cover"
                  accessibilityLabel={`Photo ${index + 1} sur ${listing.photoUrls.length}`}
                />
              ))}
            </ScrollView>
          ) : (
            <View style={{ height: photoHeight }} className="items-center justify-center bg-secondary">
              <Home size={56} color="#168F75" />
            </View>
          )}

          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/explore'))}
            accessibilityLabel="Retour"
            className="absolute left-4 top-12 rounded-full bg-white/90 p-2">
            <ArrowLeft size={21} color="#173047" />
          </Pressable>

          {listing.status === 'published' && !isOwner && (
            <View className="absolute right-4 top-12">
              <FavouriteButton listingId={listing.id} size={22} />
            </View>
          )}

          {listing.photoUrls.length > 1 && (
            <View className="absolute bottom-3 right-4 rounded-full bg-black/60 px-3 py-1">
              <Text className="text-xs font-semibold text-white">
                {photoIndex + 1} / {listing.photoUrls.length}
              </Text>
            </View>
          )}
        </View>

        <View className="gap-6 p-5">
          {notice && (
            <View className="rounded-xl border border-amber-100 bg-amber-50 p-3">
              <Text className="text-sm text-amber-800">{notice}</Text>
            </View>
          )}

          <View className="gap-2">
            <Text className="text-xs font-semibold uppercase text-primary">
              {PROPERTY_TYPE_LABELS[listing.propertyType]}
            </Text>
            <Text className="text-2xl font-bold text-foreground">{listing.title}</Text>
            <View className="flex-row items-center gap-1">
              <MapPin size={15} color="#64748B" />
              <Text className="text-sm text-muted-foreground">
                {listing.neighbourhood}, {listing.city}
              </Text>
            </View>
          </View>

          <View className="gap-3 rounded-2xl border border-border bg-card p-4">
            <PriceRow label="Loyer mensuel" value={formatPrice(listing.monthlyRent)} />
            <PriceRow label="Charges mensuelles" value={formatPrice(listing.monthlyCharges)} />
            <View className="h-px bg-border" />
            <PriceRow
              label="Total par mois"
              value={formatPrice(listing.monthlyRent + listing.monthlyCharges)}
              strong
            />
            <Text className="text-xs text-muted-foreground">
              Caution (à verser une fois) : {formatPrice(listing.deposit)}
            </Text>
          </View>

          {!isOwner && listing.status === 'published' && (
            <Button
              size="lg"
              onPress={() =>
                session
                  ? router.push({
                      pathname: '/conversation/[id]',
                      // "new": the chat reopens the existing conversation if there is one,
                      // otherwise it waits for the first message. Nothing is sent automatically.
                      params: { id: 'new', listingId: listing.id, prefill: contactMessageFor(listing.propertyType) },
                    })
                  : router.push('/sign-in')
              }>
              <MessageCircle size={18} color="#FFFFFF" />
              <Text>Contacter le propriétaire</Text>
            </Button>
          )}

          {!isOwner && listing.status === 'published' && (
            <Button size="lg" variant="outline" onPress={() => (session ? setIsVisitSheetOpen(true) : router.push('/sign-in'))}>
              <CalendarPlus size={18} color="#129171" />
              <Text>Demander une visite</Text>
            </Button>
          )}

          <MoveInCostSummary listing={listing} />

          <View className="gap-3">
            <Text className="text-lg font-bold text-foreground">Caractéristiques</Text>
            <View className="flex-row flex-wrap gap-3">
              <Feature icon={Maximize} label={`${listing.surfaceArea} m²`} />
              <Feature
                icon={BedDouble}
                label={`${listing.bedrooms} ${listing.bedrooms > 1 ? 'chambres' : 'chambre'}`}
              />
              <Feature
                icon={Bath}
                label={`${listing.bathrooms} ${listing.bathrooms > 1 ? 'salles de bain' : 'salle de bain'}`}
              />
              <Feature icon={Sofa} label={listing.isFurnished ? 'Meublé' : 'Non meublé'} />
              {formatAvailability(listing.availableFrom) && (
                <Feature icon={CalendarDays} label={formatAvailability(listing.availableFrom) ?? ''} />
              )}
              {listing.minLeaseMonths != null && (
                <Feature icon={Clock3} label={`Bail de ${listing.minLeaseMonths} mois minimum`} />
              )}
              {listing.floor != null && (
                <Feature
                  icon={Building2}
                  label={listing.floor === 0 ? 'Rez-de-chaussée' : `Étage ${listing.floor}`}
                />
              )}
            </View>
          </View>

          {listing.amenities.length > 0 && (
            <View className="gap-3">
              <Text className="text-lg font-bold text-foreground">Équipements</Text>
              <View className="flex-row flex-wrap gap-2">
                {listing.amenities.map((amenity) => (
                  <View key={amenity} className="rounded-full border border-border bg-card px-3 py-1.5">
                    <Text className="text-sm text-foreground">{AMENITY_LABELS[amenity]}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View className="gap-2">
            <Text className="text-lg font-bold text-foreground">Description</Text>
            <Text className="leading-6 text-foreground">{listing.description}</Text>
          </View>

          <Text className="text-xs text-muted-foreground">
            L’adresse exacte est communiquée par le propriétaire lors de l’organisation d’une visite.
          </Text>

          {isOwner && (
            <Button
              onPress={() => router.push({ pathname: '/create-listing', params: { id: listing.id } })}>
              <Pencil size={16} color="#FFFFFF" />
              <Text>Modifier mon annonce</Text>
            </Button>
          )}
        </View>
      </ScrollView>

      {!isOwner && listing.status === 'published' && (
        <VisitRequestSheet
          visible={isVisitSheetOpen}
          onClose={() => setIsVisitSheetOpen(false)}
          listing={{
            id: listing.id,
            title: listing.title,
            city: listing.city,
            neighbourhood: listing.neighbourhood,
            monthlyRent: listing.monthlyRent,
            photoUrl: listing.photoUrls[0] ?? null,
          }}
        />
      )}
    </View>
  );
}
