import { EmptyState } from '@/components/empty-state';
import { PropertyCard } from '@/components/search/property-card';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { fetchListingsByIds, type OwnerListing } from '@/lib/listings';
import { useFavourites } from '@/providers/favourites-provider';
import { Link, router } from 'expo-router';
import { HeartIcon } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function FavouritesScreen() {
  const { ids, canUseFavourites } = useFavourites();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const [listings, setListings] = React.useState<OwnerListing[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    fetchListingsByIds(ids).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        // Unpublished homes disappear from favourites (RLS hides them).
        setListings(result.data);
        setError(null);
      } else {
        setError(result.message);
      }
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [ids]);

  const openListing = React.useCallback((listing: OwnerListing) => {
    router.push({ pathname: '/listing/[id]', params: { id: listing.id } });
  }, []);

  if (!canUseFavourites) {
    return (
      <EmptyState icon={HeartIcon} title="Vos favoris" description="Connectez-vous pour enregistrer des logements.">
        <Link href="/sign-in" asChild>
          <Button size="lg">
            <Text>Se connecter</Text>
          </Button>
        </Link>
      </EmptyState>
    );
  }

  if (isLoading && listings.length === 0 && ids.length > 0) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (listings.length === 0) {
    return (
      <EmptyState
        icon={HeartIcon}
        title={error ? 'Chargement impossible' : 'Aucun favori'}
        description={error ?? 'Touchez le cœur d’un logement pour le retrouver ici.'}
      />
    );
  }

  return (
    <FlatList
      className="flex-1 bg-background"
      data={listings}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <PropertyCard listing={item} onPress={openListing} />}
      ItemSeparatorComponent={() => <View className="h-5" />}
      ListHeaderComponent={
        <Text className="pb-4 text-2xl font-bold text-foreground">
          Favoris · {listings.length}
        </Text>
      }
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 16, paddingBottom: 120 }}
    />
  );
}
