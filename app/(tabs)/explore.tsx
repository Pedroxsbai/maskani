import { ListingCard } from '@/components/listing-card';
import {
  EMPTY_FILTERS,
  ListingFiltersSheet,
  countActiveFilters,
  type SheetFilters,
} from '@/components/listing-filters';
import { MaskaniLogo } from '@/components/maskani-logo';
import { Text } from '@/components/ui/text';
import { searchListings, type ListingSort, type OwnerListing } from '@/lib/listings';
import { router, useFocusEffect } from 'expo-router';
import { SearchIcon, SearchX, SlidersHorizontal, X } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';

const SORT_OPTIONS: { label: string; value: ListingSort }[] = [
  { label: 'Plus récents', value: 'recent' },
  { label: 'Prix croissant', value: 'price_asc' },
  { label: 'Prix décroissant', value: 'price_desc' },
  { label: 'Plus grands', value: 'surface_desc' },
];

const SEARCH_DELAY_MS = 400;

export default function ExploreScreen() {
  const [query, setQuery] = React.useState('');
  const [debouncedQuery, setDebouncedQuery] = React.useState('');
  const [filters, setFilters] = React.useState<SheetFilters>(EMPTY_FILTERS);
  const [sort, setSort] = React.useState<ListingSort>('recent');
  const [isFilterOpen, setIsFilterOpen] = React.useState(false);

  const [listings, setListings] = React.useState<OwnerListing[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const requestId = React.useRef(0);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const load = React.useCallback(async () => {
    // Ignore answers from older requests when filters change quickly.
    const current = ++requestId.current;
    setError(null);
    const result = await searchListings({ ...filters, query: debouncedQuery }, sort);
    if (current !== requestId.current) {
      return;
    }
    if (result.ok) {
      setListings(result.data);
    } else {
      setError(result.message);
    }
    setIsLoading(false);
  }, [debouncedQuery, filters, sort]);

  React.useEffect(() => {
    setIsLoading(true);
    load();
  }, [load]);

  // Pick up listings published or changed in another tab.
  const isFirstFocus = React.useRef(true);
  useFocusEffect(
    React.useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      load();
    }, [load])
  );

  async function refresh() {
    setIsRefreshing(true);
    await load();
    setIsRefreshing(false);
  }

  const activeFilterCount = countActiveFilters(filters);
  const hasCriteria = activeFilterCount > 0 || debouncedQuery.trim().length > 0;

  const header = (
    <View className="gap-4 pb-4">
      <View className="gap-1">
        <MaskaniLogo width={130} />
        <Text className="text-2xl font-bold text-foreground">Trouvez votre logement</Text>
        <Text className="text-sm text-muted-foreground">Maisons et appartements à louer au Maroc.</Text>
      </View>

      <View className="flex-row gap-2">
        <View className="h-12 flex-1 flex-row items-center gap-2 rounded-xl border border-border bg-card px-3">
          <SearchIcon size={18} color="#64748B" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Ville, quartier, titre…"
            placeholderTextColor="#94A3B8"
            returnKeyType="search"
            onSubmitEditing={() => setDebouncedQuery(query)}
            className="flex-1 text-foreground"
            accessibilityLabel="Rechercher"
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} accessibilityLabel="Effacer la recherche">
              <X size={18} color="#64748B" />
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={() => setIsFilterOpen(true)}
          accessibilityLabel="Filtres"
          className={`h-12 w-12 items-center justify-center rounded-xl border ${
            activeFilterCount > 0 ? 'border-primary bg-primary' : 'border-border bg-card'
          }`}>
          <SlidersHorizontal size={20} color={activeFilterCount > 0 ? '#FFFFFF' : '#173047'} />
          {activeFilterCount > 0 && (
            <View className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1">
              <Text className="text-[10px] font-bold text-white">{activeFilterCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {SORT_OPTIONS.map((option) => {
          const selected = option.value === sort;
          return (
            <Pressable
              key={option.value}
              onPress={() => setSort(option.value)}
              accessibilityState={{ selected }}
              className={`rounded-full border px-4 py-2 ${selected ? 'border-primary bg-secondary' : 'border-border bg-card'}`}>
              <Text className={`text-sm font-semibold ${selected ? 'text-primary' : 'text-muted-foreground'}`}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {!isLoading && !error && (
        <Text className="text-sm text-muted-foreground">
          {listings.length} {listings.length > 1 ? 'logements trouvés' : 'logement trouvé'}
        </Text>
      )}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={isLoading || error ? [] : listings}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ListingCard
            listing={item}
            onPress={() => router.push({ pathname: '/listing/[id]', params: { id: item.id } })}
          />
        )}
        ItemSeparatorComponent={() => <View className="h-4" />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          isLoading ? (
            <View className="items-center py-16">
              <ActivityIndicator color="#168F75" />
            </View>
          ) : error ? (
            <View className="items-center gap-3 rounded-2xl border border-red-100 bg-red-50 p-6">
              <Text className="text-center text-sm text-red-700">{error}</Text>
              <Pressable onPress={refresh}>
                <Text className="font-semibold text-red-700 underline">Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <View className="items-center gap-2 rounded-2xl border border-border bg-card px-5 py-10">
              <SearchX size={38} color="#94A3B8" />
              <Text className="text-base font-bold text-foreground">Aucun logement trouvé</Text>
              <Text className="text-center text-sm text-muted-foreground">
                {hasCriteria
                  ? 'Essayez d’élargir votre recherche ou de retirer des filtres.'
                  : 'Aucune annonce n’est publiée pour le moment.'}
              </Text>
              {hasCriteria && (
                <Pressable
                  onPress={() => {
                    setQuery('');
                    setDebouncedQuery('');
                    setFilters(EMPTY_FILTERS);
                  }}
                  className="mt-2">
                  <Text className="font-semibold text-primary underline">Effacer les critères</Text>
                </Pressable>
              )}
            </View>
          )
        }
        contentContainerStyle={{ padding: 20, paddingTop: 56, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        onRefresh={refresh}
        refreshing={isRefreshing}
      />

      <ListingFiltersSheet
        visible={isFilterOpen}
        value={filters}
        onClose={() => setIsFilterOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setIsFilterOpen(false);
        }}
      />
    </View>
  );
}
