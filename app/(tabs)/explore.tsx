import {
  EMPTY_FILTERS,
  ListingFiltersSheet,
  countActiveFilters,
  type SheetFilters,
} from '@/components/listing-filters';
import { ProfileButton } from '@/components/profile-button';
import { ListingSkeleton } from '@/components/search/listing-skeleton';
import { PreviewCarousel } from '@/components/search/preview-carousel';
import { PropertyCard } from '@/components/search/property-card';
import { PropertyMap } from '@/components/search/property-map';
import { SearchBar, SearchPanel, type SearchChoice } from '@/components/search/search-bar';
import { Text } from '@/components/ui/text';
import { useListingSearch } from '@/hooks/use-listing-search';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useUserLocation } from '@/hooks/use-user-location';
import { DEFAULT_REGION, regionForPoints, regionToBounds, type Bounds, type MapRegion } from '@/lib/geo';
import { formatPrice, todayIso } from '@/lib/listing-form';
import { searchListings, type ListingSort, type OwnerListing } from '@/lib/listings';
import BottomSheet, { BottomSheetFlatList } from '@gorhom/bottom-sheet';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { List, LocateFixed, Map as MapIcon, RotateCw, SearchX } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type RNMapView from 'react-native-maps';

const SORT_OPTIONS: { label: string; value: ListingSort }[] = [
  { label: 'Plus récents', value: 'recent' },
  { label: 'Prix croissant', value: 'price_asc' },
  { label: 'Prix décroissant', value: 'price_desc' },
  { label: 'Plus grands', value: 'surface_desc' },
];

/** Height of the collapsed panel: handle + "X logements disponibles". */
const COLLAPSED_HEIGHT = 96;
/** Room for the floating centre button of the tab bar, which overlaps the screen bottom. */
const TAB_BAR_OVERLAP = 28;
const SHEET = { collapsed: 0, half: 1, full: 2 } as const;

function placeTitle(filters: SheetFilters, query: string, bounds: Bounds | null): string {
  if (filters.near) return `Autour de ${filters.near.label}`;
  const place = [filters.city?.trim(), filters.neighbourhood?.trim()].filter(Boolean).join(', ');
  if (place) return place;
  if (query.trim()) return `« ${query.trim()} »`;
  if (bounds) return 'Zone de la carte';
  return 'Où cherchez-vous ?';
}

function criteriaSummary(filters: SheetFilters): string {
  const parts: string[] = [];
  if (filters.moveInBy) {
    parts.push(
      filters.moveInBy <= todayIso()
        ? 'Disponible maintenant'
        : `Avant ${new Date(`${filters.moveInBy}T00:00:00`).toLocaleDateString('fr-FR', { month: 'long' })}`
    );
  }
  if (filters.maxRent != null) parts.push(`${formatPrice(filters.maxRent)} max/mois`);
  else if (filters.minRent != null) parts.push(`Dès ${formatPrice(filters.minRent)}/mois`);
  if (filters.near) parts.push(`${filters.near.radiusKm} km`);
  const others =
    countActiveFilters(filters) -
    [filters.moveInBy, filters.minRent != null || filters.maxRent != null, filters.near].filter(Boolean).length;
  if (others > 0) parts.push(`${others} filtre${others > 1 ? 's' : ''}`);
  return parts.length > 0 ? parts.join(' · ') : 'Toutes dates · Tout budget';
}

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const { locate, isLocating } = useUserLocation();

  // --- Search criteria (shared by the list and the map) ---
  const [query, setQuery] = React.useState('');
  const [filters, setFilters] = React.useState<SheetFilters>(EMPTY_FILTERS);
  const [bounds, setBounds] = React.useState<Bounds | null>(null);
  const [sortChoice, setSortChoice] = React.useState<ListingSort>('recent');
  const sort: ListingSort = filters.near && sortChoice === 'recent' ? 'distance' : sortChoice;
  const searchFilters = React.useMemo(
    () => ({ ...filters, query, bounds: filters.near ? null : bounds }),
    [filters, query, bounds]
  );
  const search = useListingSearch(searchFilters, sort);

  // --- Screen state ---
  const [isPanelOpen, setIsPanelOpen] = React.useState(false);
  const [isFilterOpen, setIsFilterOpen] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [mapMoved, setMapMoved] = React.useState(false);
  const [sheetIndex, setSheetIndex] = React.useState<number>(SHEET.full);
  const [headerHeight, setHeaderHeight] = React.useState(0);
  const animatedIndex = useSharedValue<number>(SHEET.full);
  const sheetRef = React.useRef<BottomSheet>(null);
  const mapRef = React.useRef<RNMapView>(null);
  const lastRegion = React.useRef<MapRegion>(DEFAULT_REGION);

  const snapPoints = React.useMemo(() => [COLLAPSED_HEIGHT, '50%', '100%'], []);
  const topInset = insets.top + headerHeight + 8;
  const selected = search.items.find((item) => item.id === selectedId) ?? null;
  const mappable = React.useMemo(
    () => search.items.filter((item) => item.latitude != null && item.longitude != null),
    [search.items]
  );

  // Pick up listings published or changed elsewhere when coming back to the tab.
  const isFirstFocus = React.useRef(true);
  const { refresh } = search;
  useFocusEffect(
    React.useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh])
  );

  // Frame the results on the map when they change, unless the user is exploring the map.
  React.useEffect(() => {
    if (search.isLoading || mapMoved || bounds) return;
    const points = mappable.map((item) => ({ latitude: item.latitude as number, longitude: item.longitude as number }));
    if (filters.near) points.push(filters.near);
    if (points.length > 0) mapRef.current?.animateToRegion(regionForPoints(points, DEFAULT_REGION), 500);
  }, [mappable, search.isLoading, mapMoved, bounds, filters.near]);

  // Drop the selection if the selected home left the results.
  React.useEffect(() => {
    if (selectedId && !search.items.some((item) => item.id === selectedId)) setSelectedId(null);
  }, [search.items, selectedId]);

  const selectListing = React.useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (!id) return;
      const listing = search.items.find((item) => item.id === id);
      if (listing?.latitude != null && listing.longitude != null) {
        mapRef.current?.animateCamera({ center: { latitude: listing.latitude, longitude: listing.longitude } }, { duration: 450 });
      }
      sheetRef.current?.snapToIndex(SHEET.collapsed);
    },
    [search.items]
  );

  const onRegionChange = React.useCallback((region: MapRegion, isGesture: boolean) => {
    lastRegion.current = region;
    if (isGesture) setMapMoved(true);
  }, []);

  function searchThisArea() {
    setBounds(regionToBounds(lastRegion.current));
    setFilters((previous) => ({ ...previous, near: null }));
    setMapMoved(false);
    setSelectedId(null);
    Haptics.selectionAsync().catch(() => {});
  }

  async function recenter() {
    const result = await locate();
    if (!result.ok) {
      Alert.alert('Localisation', result.message);
      return;
    }
    mapRef.current?.animateToRegion({ ...result.position, latitudeDelta: 0.04, longitudeDelta: 0.04 }, 500);
  }

  function chooseSearch(choice: SearchChoice) {
    setIsPanelOpen(false);
    setSelectedId(null);
    setMapMoved(false);
    setBounds(null);
    switch (choice.kind) {
      case 'place':
        setQuery('');
        setFilters((previous) => ({ ...previous, city: choice.city, neighbourhood: choice.neighbourhood, near: null }));
        break;
      case 'text':
        setQuery(choice.query);
        break;
      case 'near':
        setQuery('');
        setFilters((previous) => ({
          ...previous,
          city: '',
          neighbourhood: '',
          near: { ...choice.point, radiusKm: previous.near?.radiusKm ?? 3, label: choice.label },
        }));
        break;
      case 'everywhere':
        setQuery('');
        setFilters((previous) => ({ ...previous, city: '', neighbourhood: '', near: null }));
        break;
    }
  }

  function clearCriteria() {
    setQuery('');
    setBounds(null);
    setFilters(EMPTY_FILTERS);
  }

  const countFor = React.useCallback(
    async (draft: SheetFilters) => {
      const result = await searchListings({ ...draft, query, bounds: draft.near ? null : bounds }, 'recent', 0);
      return result.ok ? result.data.total : null;
    },
    [query, bounds]
  );

  const openListing = React.useCallback((listing: OwnerListing) => {
    router.push({ pathname: '/listing/[id]', params: { id: listing.id } });
  }, []);

  function toggleMap() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelectedId(null);
    sheetRef.current?.snapToIndex(sheetIndex === SHEET.full ? SHEET.collapsed : SHEET.full);
  }

  // --- Animations driven by the sheet position (UI thread) ---
  const headerBackgroundStyle = useAnimatedStyle(() => ({
    opacity: interpolate(animatedIndex.get(), [SHEET.half, SHEET.full], [0, 1], 'clamp'),
  }));
  // Visible in full list ("Carte") and in map mode ("Liste"); hidden in the hybrid view.
  const toggleStyle = useAnimatedStyle(() => {
    const index = animatedIndex.get();
    const visibility = interpolate(index, [0, 0.4, 1.6, 2], [1, 0, 0, 1], 'clamp');
    return {
      opacity: visibility,
      transform: [{ translateY: reduced ? 0 : (1 - visibility) * 24 }, { scale: reduced ? 1 : 0.9 + 0.1 * visibility }],
    };
  });
  const mapControlsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(animatedIndex.get(), [SHEET.half, 1.6], [1, 0], 'clamp'),
  }));

  const hasCriteria = countActiveFilters(filters) > 0 || query.trim().length > 0 || bounds != null;
  const totalLabel =
    search.isLoading && search.items.length === 0
      ? 'Recherche en cours…'
      : search.total === 0
        ? 'Aucun logement disponible'
        : `${search.total ?? search.items.length} logement${(search.total ?? search.items.length) > 1 ? 's' : ''} disponible${(search.total ?? search.items.length) > 1 ? 's' : ''}`;
  const withoutLocation = search.items.length - mappable.length;

  const listHeader = (
    <View className="gap-3 pb-4">
      <Text className="text-center text-base font-bold text-foreground">{totalLabel}</Text>
      {withoutLocation > 0 && sheetIndex !== SHEET.collapsed && (
        <Text className="text-center text-xs text-muted-foreground">
          {withoutLocation} logement{withoutLocation > 1 ? 's' : ''} sans position : visible{withoutLocation > 1 ? 's' : ''} dans la liste uniquement
        </Text>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {(filters.near ? [{ label: 'Plus proches', value: 'distance' as ListingSort }, ...SORT_OPTIONS.slice(1)] : SORT_OPTIONS).map(
          (option) => {
            const isSelected = option.value === sort;
            return (
              <Pressable
                key={option.value}
                onPress={() => setSortChoice(option.value === 'distance' ? 'recent' : option.value)}
                accessibilityState={{ selected: isSelected }}
                className={`rounded-full border px-4 py-2 ${isSelected ? 'border-primary bg-secondary' : 'border-border bg-card'}`}>
                <Text className={`text-sm font-semibold ${isSelected ? 'text-primary' : 'text-muted-foreground'}`}>
                  {option.label}
                </Text>
              </Pressable>
            );
          }
        )}
      </ScrollView>
    </View>
  );

  const listEmpty = search.isLoading ? (
    <ListingSkeleton />
  ) : search.error ? (
    <View className="items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-6">
      <Text className="text-center text-sm text-foreground">{search.error}</Text>
      <Pressable onPress={search.retry} className="flex-row items-center gap-2">
        <RotateCw size={16} color={colors.primary} />
        <Text className="font-semibold text-primary">Réessayer</Text>
      </Pressable>
    </View>
  ) : (
    <View className="items-center gap-2 rounded-2xl border border-border bg-card px-5 py-10">
      <SearchX size={38} color={colors.mutedForeground} />
      <Text className="text-base font-bold text-foreground">Aucun logement trouvé</Text>
      <Text className="text-center text-sm text-muted-foreground">
        {hasCriteria
          ? 'Essayez d’élargir votre recherche, d’agrandir la zone ou de retirer des filtres.'
          : 'Aucune annonce n’est publiée pour le moment.'}
      </Text>
      {hasCriteria && (
        <Pressable onPress={clearCriteria} className="mt-2">
          <Text className="font-semibold text-primary underline">Effacer les critères</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      {/* The map stays mounted behind the panel: no reload or flicker when switching views. */}
      <PropertyMap
        mapRef={mapRef}
        listings={search.items}
        initialRegion={DEFAULT_REGION}
        selectedId={selectedId}
        onSelect={selectListing}
        onRegionChange={onRegionChange}
        near={filters.near ?? null}
        topPadding={topInset}
        bottomPadding={COLLAPSED_HEIGHT + (selected ? 130 : 0)}
      />

      {/* Opaque header behind the search bar once the list covers the map. */}
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: topInset }, headerBackgroundStyle]}
        className="bg-background"
      />

      <View
        style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16 }}
        onLayout={(event: LayoutChangeEvent) => setHeaderHeight(event.nativeEvent.layout.height)}>
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <SearchBar
              title={placeTitle(filters, query, bounds)}
              subtitle={criteriaSummary(filters)}
              filterCount={countActiveFilters(filters)}
              onPress={() => setIsPanelOpen(true)}
              onFiltersPress={() => setIsFilterOpen(true)}
            />
          </View>
          <ProfileButton />
        </View>
      </View>

      {/* Map controls, shown while the map is visible. */}
      <Animated.View
        pointerEvents={sheetIndex === SHEET.full ? 'none' : 'box-none'}
        style={[{ position: 'absolute', top: topInset + 8, left: 16, right: 16 }, mapControlsStyle]}>
        <View className="flex-row items-start justify-between" pointerEvents="box-none">
          <View className="w-11" />
          {mapMoved && (
            <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(150)}>
              <Pressable
                onPress={searchThisArea}
                className="flex-row items-center gap-2 rounded-full bg-card px-4 py-2.5 shadow-md active:opacity-80">
                <RotateCw size={15} color={colors.foreground} />
                <Text className="text-sm font-semibold text-foreground">Rechercher dans cette zone</Text>
              </Pressable>
            </Animated.View>
          )}
          <Pressable
            onPress={recenter}
            accessibilityLabel="Recentrer sur ma position"
            className="h-11 w-11 items-center justify-center rounded-full bg-card shadow-md active:opacity-80">
            {isLocating ? <ActivityIndicator color={colors.primary} /> : <LocateFixed size={20} color={colors.foreground} />}
          </Pressable>
        </View>
      </Animated.View>

      {selected && sheetIndex === SHEET.collapsed && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: COLLAPSED_HEIGHT + 12 }}>
          <PreviewCarousel
            listings={mappable}
            selectedId={selected.id}
            onSelect={selectListing}
            onOpen={openListing}
            onClose={() => setSelectedId(null)}
          />
        </View>
      )}

      <BottomSheet
        ref={sheetRef}
        index={SHEET.full}
        snapPoints={snapPoints}
        topInset={topInset}
        animatedIndex={animatedIndex}
        enableDynamicSizing={false}
        enablePanDownToClose={false}
        onChange={(index) => {
          setSheetIndex(index);
          if (index === SHEET.full) setSelectedId(null);
        }}
        backgroundStyle={{ backgroundColor: colors.background, borderRadius: 28 }}
        handleIndicatorStyle={{ backgroundColor: colors.mutedForeground, width: 40 }}
        style={{ shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: -2 }, elevation: 12 }}>
        <BottomSheetFlatList
          data={search.error ? [] : search.items}
          keyExtractor={(item: OwnerListing) => item.id}
          renderItem={({ item, index }: { item: OwnerListing; index: number }) =>
            index < 6 && !reduced ? (
              <Animated.View entering={FadeInDown.duration(260).delay(index * 50)}>
                <PropertyCard listing={item} onPress={openListing} />
              </Animated.View>
            ) : (
              <PropertyCard listing={item} onPress={openListing} />
            )
          }
          ItemSeparatorComponent={() => <View className="h-5" />}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listEmpty}
          ListFooterComponent={
            search.isLoadingMore ? (
              <View className="items-center py-6">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : undefined
          }
          onEndReached={search.loadMore}
          onEndReachedThreshold={0.6}
          refreshing={search.isRefreshing}
          onRefresh={search.refresh}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: TAB_BAR_OVERLAP + 96 }}
          initialNumToRender={4}
          windowSize={7}
          removeClippedSubviews
        />
      </BottomSheet>

      {/* Floating Carte / Liste switch, centred above the tab bar. */}
      {!selected && (
        <Animated.View
          pointerEvents={sheetIndex === SHEET.half ? 'none' : 'box-none'}
          style={[{ position: 'absolute', bottom: TAB_BAR_OVERLAP + 12, left: 0, right: 0, alignItems: 'center' }, toggleStyle]}>
          <Pressable
            onPress={toggleMap}
            accessibilityRole="button"
            accessibilityLabel={sheetIndex === SHEET.full ? 'Afficher la carte' : 'Afficher la liste'}
            className="flex-row items-center gap-2 rounded-full bg-foreground px-5 py-3 shadow-lg active:opacity-80">
            <Text className="text-sm font-bold text-background">{sheetIndex === SHEET.full ? 'Carte' : 'Liste'}</Text>
            {sheetIndex === SHEET.full ? (
              <MapIcon size={17} color={colors.background} />
            ) : (
              <List size={17} color={colors.background} />
            )}
          </Pressable>
        </Animated.View>
      )}

      <SearchPanel
        visible={isPanelOpen}
        initialText={query}
        onChoose={chooseSearch}
        onClose={() => setIsPanelOpen(false)}
      />

      <ListingFiltersSheet
        visible={isFilterOpen}
        value={filters}
        countFor={countFor}
        onClose={() => setIsFilterOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setIsFilterOpen(false);
          setSelectedId(null);
          if (next.near) setMapMoved(false);
        }}
      />
    </View>
  );
}
