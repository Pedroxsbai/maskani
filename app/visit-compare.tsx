import { computeMoveInCost } from '@/components/move-in-cost-summary';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { AMENITY_LABELS, formatPrice } from '@/lib/listing-form';
import { fetchListingsByIds, type OwnerListing } from '@/lib/listings';
import { DECISION_LABELS, fetchReview, type VisitReview, type VisitSummary } from '@/lib/visits';
import { useVisits } from '@/providers/visits-provider';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ArrowLeft, Check, Home } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const COLUMN = 168;
const LABEL = 118;

type Column = { visit: VisitSummary; listing: OwnerListing | null; review: VisitReview | null };
type Better = 'low' | 'high' | null;
type RowDef = { label: string; better: Better; value: (column: Column) => number | null; text: (column: Column) => string };

const unknown = 'Non renseigné';
const money = (value: number | null) => (value == null ? unknown : formatPrice(value));

const ROWS: RowDef[] = [
  { label: 'Loyer mensuel', better: 'low', value: (c) => c.listing?.monthlyRent ?? c.visit.listingMonthlyRent, text: (c) => money(c.listing?.monthlyRent ?? c.visit.listingMonthlyRent) },
  { label: 'Surface', better: 'high', value: (c) => c.listing?.surfaceArea ?? c.visit.listingSurfaceArea, text: (c) => { const v = c.listing?.surfaceArea ?? c.visit.listingSurfaceArea; return v == null ? unknown : `${v} m²`; } },
  { label: 'Chambres', better: 'high', value: (c) => c.listing?.bedrooms ?? c.visit.listingBedrooms, text: (c) => String(c.listing?.bedrooms ?? c.visit.listingBedrooms ?? unknown) },
  { label: 'Salles de bain', better: 'high', value: (c) => c.listing?.bathrooms ?? null, text: (c) => String(c.listing?.bathrooms ?? unknown) },
  { label: 'Meublé', better: null, value: () => null, text: (c) => (c.listing ? (c.listing.isFurnished ? 'Oui' : 'Non') : unknown) },
  { label: 'Caution', better: 'low', value: (c) => c.listing?.deposit ?? null, text: (c) => money(c.listing?.deposit ?? null) },
  {
    label: 'Charges / mois',
    better: 'low',
    value: (c) => (c.listing ? (c.listing.chargesIncluded ? 0 : c.listing.monthlyCharges) : null),
    text: (c) => (!c.listing ? unknown : c.listing.chargesIncluded ? 'Comprises' : money(c.listing.monthlyCharges)),
  },
  {
    label: 'Budget d’emménagement',
    better: 'low',
    // Compared only when every amount is known: a partial total is not comparable.
    value: (c) => (c.listing && computeMoveInCost(c.listing).isComplete ? computeMoveInCost(c.listing).total : null),
    text: (c) => {
      if (!c.listing) return unknown;
      const cost = computeMoveInCost(c.listing);
      return cost.isComplete ? formatPrice(cost.total) : `au moins ${formatPrice(cost.total)}`;
    },
  },
  { label: 'Ma note', better: 'high', value: (c) => c.visit.reviewAverage, text: (c) => (c.visit.reviewAverage == null ? 'Non notée' : `${String(c.visit.reviewAverage).replace('.', ',')} / 5`) },
  { label: 'Ma décision', better: null, value: () => null, text: (c) => (c.visit.reviewDecision ? DECISION_LABELS[c.visit.reviewDecision] : '—') },
];

/** Side by side comparison of 2 to 4 homes the tenant really visited. No automatic "winner". */
export default function VisitCompareScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const { visits } = useVisits();

  // One entry per visited listing (latest completed visit).
  const visited = React.useMemo(() => {
    const map = new Map<string, VisitSummary>();
    for (const visit of visits) {
      if (!visit.iAmOwner && visit.status === 'completed' && visit.listingId) {
        const previous = map.get(visit.listingId);
        if (!previous || previous.startsAt < visit.startsAt) map.set(visit.listingId, visit);
      }
    }
    return [...map.values()];
  }, [visits]);

  const [selected, setSelected] = React.useState<string[]>([]);
  const [columns, setColumns] = React.useState<Column[] | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);

  async function compare() {
    setIsLoading(true);
    const chosen = visited.filter((visit) => selected.includes(visit.id));
    const listingsResult = await fetchListingsByIds(chosen.map((visit) => visit.listingId as string));
    const listings = listingsResult.ok ? listingsResult.data : [];
    const reviews = await Promise.all(chosen.map((visit) => fetchReview(visit.id)));
    setColumns(chosen.map((visit, index) => ({ visit, listing: listings.find((item) => item.id === visit.listingId) ?? null, review: reviews[index] })));
    setIsLoading(false);
  }

  const header = (
    <View style={{ paddingTop: insets.top + 6 }} className="flex-row items-center gap-2 border-b border-border/60 px-3 pb-3">
      <Pressable onPress={() => (columns ? setColumns(null) : router.back())} hitSlop={8} accessibilityLabel="Retour" className="h-10 w-10 items-center justify-center rounded-full active:bg-muted">
        <ArrowLeft size={22} color={colors.foreground} />
      </Pressable>
      <Text className="flex-1 text-base font-semibold text-foreground">Comparer mes logements</Text>
    </View>
  );

  if (!columns) {
    return (
      <View className="flex-1 bg-background">
        {header}
        <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 140 }}>
          <Text className="text-sm text-muted-foreground">Choisissez de 2 à 4 logements que vous avez visités.</Text>
          {visited.map((visit) => {
            const isSelected = selected.includes(visit.id);
            const disabled = !isSelected && selected.length >= 4;
            return (
              <Pressable
                key={visit.id}
                disabled={disabled}
                onPress={() => setSelected((current) => (isSelected ? current.filter((id) => id !== visit.id) : [...current, visit.id]))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected, disabled }}
                className={`flex-row items-center gap-3 rounded-2xl border p-3 ${isSelected ? 'border-primary bg-secondary' : 'border-border/60'} ${disabled ? 'opacity-50' : ''}`}>
                {visit.listingPhotoUrl ? (
                  <Image source={visit.listingPhotoUrl} style={{ width: 56, height: 56, borderRadius: 14 }} contentFit="cover" />
                ) : (
                  <View style={{ width: 56, height: 56, borderRadius: 14 }} className="items-center justify-center bg-muted">
                    <Home size={22} color={colors.primary} />
                  </View>
                )}
                <View className="flex-1">
                  <Text numberOfLines={1} className="font-semibold text-foreground">{visit.listingTitle ?? 'Annonce supprimée'}</Text>
                  <Text className="text-xs text-muted-foreground">{[visit.listingNeighbourhood, visit.listingCity].filter(Boolean).join(', ')}</Text>
                </View>
                <View className={`h-6 w-6 items-center justify-center rounded-full ${isSelected ? 'bg-primary' : 'border border-border'}`}>
                  {isSelected && <Check size={14} color={colors.primaryForeground} strokeWidth={3} />}
                </View>
              </Pressable>
            );
          })}
          {visited.length < 2 && <Text className="text-sm text-muted-foreground">Il faut au moins 2 visites effectuées pour comparer.</Text>}
        </ScrollView>
        <View style={{ paddingBottom: Math.max(insets.bottom, 16) }} className="absolute bottom-0 left-0 right-0 border-t border-border/60 bg-background px-5 pt-3">
          <Pressable disabled={selected.length < 2 || isLoading} onPress={compare} className={`flex-row items-center justify-center gap-2 rounded-full py-4 ${selected.length >= 2 ? 'bg-primary' : 'bg-muted'}`}>
            {isLoading && <ActivityIndicator color={colors.primaryForeground} />}
            <Text className={`font-semibold ${selected.length >= 2 ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
              Comparer {selected.length > 0 ? `(${selected.length})` : ''}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  function cellTone(row: RowDef, column: Column): string {
    if (!row.better) return 'text-foreground';
    const values = columns!.map(row.value).filter((value): value is number => value != null);
    const value = row.value(column);
    if (value == null || values.length < 2 || new Set(values).size === 1) return value == null ? 'text-muted-foreground' : 'text-foreground';
    const target = row.better === 'low' ? Math.min(...values) : Math.max(...values);
    return value === target ? 'font-semibold text-primary' : 'text-foreground';
  }
  const differs = (row: RowDef) => new Set(columns.map(row.text)).size > 1;

  return (
    <View className="flex-1 bg-background">
      {header}
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <Text className="px-5 pb-3 pt-4 text-xs text-muted-foreground">
          En vert : la valeur la plus avantageuse sur chaque ligne. MASKANI ne choisit pas à votre place : seules vos priorités comptent.
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
          <Animated.View entering={reduced ? undefined : FadeIn.duration(260)}>
            {/* Listing heads */}
            <View className="flex-row">
              <View style={{ width: LABEL }} />
              {columns.map((column) => (
                <Pressable
                  key={column.visit.id}
                  disabled={!column.listing}
                  onPress={() => column.visit.listingId && router.push({ pathname: '/listing/[id]', params: { id: column.visit.listingId } })}
                  style={{ width: COLUMN }}
                  className="gap-2 px-1.5 pb-3">
                  {column.visit.listingPhotoUrl ? (
                    <Image source={column.visit.listingPhotoUrl} style={{ width: COLUMN - 12, height: 100, borderRadius: 16 }} contentFit="cover" />
                  ) : (
                    <View style={{ width: COLUMN - 12, height: 100, borderRadius: 16 }} className="items-center justify-center bg-muted">
                      <Home size={26} color={colors.primary} />
                    </View>
                  )}
                  <Text numberOfLines={2} className="text-sm font-semibold text-foreground">{column.visit.listingTitle ?? 'Annonce supprimée'}</Text>
                  <Text numberOfLines={1} className="text-xs text-muted-foreground">{[column.visit.listingNeighbourhood, column.visit.listingCity].filter(Boolean).join(', ')}</Text>
                  {column.listing ? <Text className="text-xs font-medium text-primary">Voir l’annonce</Text> : <Text className="text-xs text-muted-foreground">Annonce plus disponible</Text>}
                </Pressable>
              ))}
            </View>
            {/* Rows */}
            {ROWS.map((row, index) => (
              <View key={row.label} className={`flex-row items-center py-3 ${index % 2 === 0 ? 'bg-muted/50' : ''} rounded-xl`}>
                <Text style={{ width: LABEL }} className={`px-2 text-xs ${differs(row) ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                  {row.label}
                </Text>
                {columns.map((column) => (
                  <Text key={column.visit.id} style={{ width: COLUMN }} className={`px-2 text-sm ${cellTone(row, column)}`}>
                    {row.text(column)}
                  </Text>
                ))}
              </View>
            ))}
            <View className="flex-row py-3">
              <Text style={{ width: LABEL }} className="px-2 text-xs font-semibold text-foreground">Équipements</Text>
              {columns.map((column) => (
                <Text key={column.visit.id} style={{ width: COLUMN }} className="px-2 text-xs leading-5 text-foreground">
                  {column.listing ? (column.listing.amenities.length ? column.listing.amenities.map((a) => AMENITY_LABELS[a]).join(', ') : 'Aucun indiqué') : unknown}
                </Text>
              ))}
            </View>
            {(['pros', 'cons', 'notes'] as const).map((field) => (
              <View key={field} className="flex-row py-3">
                <Text style={{ width: LABEL }} className="px-2 text-xs font-semibold text-foreground">
                  {{ pros: 'Points positifs', cons: 'Points négatifs', notes: 'Mes notes' }[field]}
                </Text>
                {columns.map((column) => (
                  <Text key={column.visit.id} style={{ width: COLUMN }} className="px-2 text-xs leading-5 text-muted-foreground">
                    {column.review?.[field] || '—'}
                  </Text>
                ))}
              </View>
            ))}
          </Animated.View>
        </ScrollView>
      </ScrollView>
    </View>
  );
}
