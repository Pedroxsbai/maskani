import { ChoiceChips } from '@/components/choice-chips';
import { RangeSlider } from '@/components/search/range-slider';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { geocodePlace, useUserLocation } from '@/hooks/use-user-location';
import { AMENITY_LABELS, PROPERTY_TYPE_LABELS, formatPrice, parseAmount, todayIso, upcomingMonthStarts } from '@/lib/listing-form';
import type { ListingFilters } from '@/lib/listings';
import type { Amenity, PropertyType } from '@/types/listing';
import { LocateFixed, MapPin, X } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Filters edited in the panel. Free text and the visible map area stay in the search screen. */
type SheetFilters = Omit<ListingFilters, 'query' | 'bounds'>;

const EMPTY_FILTERS: SheetFilters = {
  city: '',
  neighbourhood: '',
  minRent: null,
  maxRent: null,
  propertyTypes: [],
  minBedrooms: null,
  minBathrooms: null,
  minSurface: null,
  furnished: null,
  moveInBy: null,
  leaseMonths: null,
  amenities: [],
  chargesIncluded: null,
  maxDeposit: null,
  noAgencyFee: null,
  near: null,
};

function countActiveFilters(filters: SheetFilters): number {
  return [
    filters.city?.trim(),
    filters.neighbourhood?.trim(),
    filters.minRent != null || filters.maxRent != null,
    (filters.propertyTypes?.length ?? 0) > 0,
    filters.minBedrooms != null,
    filters.minBathrooms != null,
    filters.minSurface != null,
    filters.furnished != null,
    filters.moveInBy,
    filters.leaseMonths != null,
    (filters.amenities?.length ?? 0) > 0,
    filters.chargesIncluded,
    filters.maxDeposit != null,
    filters.noAgencyFee,
    filters.near,
  ].filter(Boolean).length;
}

const BUDGET_MAX = 20000;
const BUDGET_STEP = 250;
const RADII = [1, 2, 3, 5, 10];

const toText = (value: number | null | undefined) => (value == null ? '' : String(value));
const toNumber = (value: string) => {
  const amount = parseAmount(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
};
const toggle = <T,>(list: T[] | undefined, item: T) =>
  (list ?? []).includes(item) ? (list ?? []).filter((value) => value !== item) : [...(list ?? []), item];

type ListingFiltersSheetProps = {
  visible: boolean;
  value: SheetFilters;
  onApply: (filters: SheetFilters) => void;
  onClose: () => void;
  /** Number of homes these filters would show (null while unknown). */
  countFor: (filters: SheetFilters) => Promise<number | null>;
};

function ListingFiltersSheet({ visible, value, onApply, onClose, countFor }: ListingFiltersSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { locate, isLocating } = useUserLocation();
  const [draft, setDraft] = React.useState<SheetFilters>(value);
  const [minSurface, setMinSurface] = React.useState('');
  const [maxDeposit, setMaxDeposit] = React.useState('');
  const [placeText, setPlaceText] = React.useState('');
  const [isGeocoding, setIsGeocoding] = React.useState(false);
  const [placeError, setPlaceError] = React.useState<string | null>(null);
  const [count, setCount] = React.useState<number | null>(null);
  const monthStarts = React.useMemo(() => upcomingMonthStarts(5), []);

  // Start from the applied filters each time the panel opens.
  React.useEffect(() => {
    if (!visible) return;
    setDraft(value);
    setMinSurface(toText(value.minSurface));
    setMaxDeposit(toText(value.maxDeposit));
    setPlaceText('');
    setPlaceError(null);
  }, [visible, value]);

  const update = <K extends keyof SheetFilters>(key: K, next: SheetFilters[K]) =>
    setDraft((previous) => ({ ...previous, [key]: next }));

  const finalDraft = React.useMemo<SheetFilters>(
    () => ({ ...draft, minSurface: toNumber(minSurface), maxDeposit: toNumber(maxDeposit) }),
    [draft, minSurface, maxDeposit]
  );

  // Live count for the "Afficher les X logements" button (debounced).
  React.useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setCount(null);
    const timer = setTimeout(async () => {
      const total = await countFor(finalDraft);
      if (!cancelled) setCount(total);
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, finalDraft, countFor]);

  async function nearMe() {
    const result = await locate();
    if (result.ok) {
      update('near', { ...result.position, radiusKm: draft.near?.radiusKm ?? 3, label: 'Ma position' });
      setPlaceError(null);
    } else {
      setPlaceError(result.message);
    }
  }

  async function nearPlace() {
    const text = placeText.trim();
    if (!text) return;
    setIsGeocoding(true);
    const point = await geocodePlace(`${text}, Maroc`);
    setIsGeocoding(false);
    if (point) {
      update('near', { ...point, radiusKm: draft.near?.radiusKm ?? 3, label: text });
      setPlaceError(null);
    } else {
      setPlaceError('Lieu introuvable. Essayez un nom plus précis (ex : « ENSA Oujda »).');
    }
  }

  const moveInValue = draft.moveInBy == null ? null : draft.moveInBy <= todayIso() ? 'now' : draft.moveInBy;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
        <View className="flex-row items-center justify-between border-b border-border px-5 pb-3 pt-6">
          <Text className="text-xl font-bold text-foreground">Filtres</Text>
          <Pressable onPress={onClose} accessibilityLabel="Fermer" className="rounded-full bg-secondary p-2">
            <X size={20} color={colors.foreground} />
          </Pressable>
        </View>

        <ScrollView contentContainerClassName="gap-7 p-5 pb-10" keyboardShouldPersistTaps="handled">
          <Section title="Localisation">
            <View className="flex-row gap-3">
              <Field label="Ville" value={draft.city ?? ''} onChangeText={(text) => update('city', text)} placeholder="Ex : Oujda" />
              <Field
                label="Quartier"
                value={draft.neighbourhood ?? ''}
                onChangeText={(text) => update('neighbourhood', text)}
                placeholder="Ex : Al Qods"
              />
            </View>
          </Section>

          <Section title="À proximité d’un lieu" hint="Université, école, travail, gare, hôpital ou adresse. Distance à vol d’oiseau.">
            {draft.near ? (
              <View className="flex-row items-center gap-3 rounded-xl border border-primary bg-secondary px-3 py-3">
                <MapPin size={18} color={colors.primary} />
                <Text className="flex-1 text-sm font-semibold text-foreground" numberOfLines={1}>
                  {draft.near.label}
                </Text>
                <Pressable onPress={() => update('near', null)} hitSlop={8} accessibilityLabel="Retirer le lieu">
                  <X size={18} color={colors.foreground} />
                </Pressable>
              </View>
            ) : (
              <View className="flex-row gap-2">
                <View className="h-12 flex-1 flex-row items-center gap-2 rounded-xl border border-border bg-card px-3">
                  <TextInput
                    value={placeText}
                    onChangeText={setPlaceText}
                    placeholder="Ex : ENSA Oujda"
                    placeholderTextColor={colors.mutedForeground}
                    returnKeyType="search"
                    onSubmitEditing={nearPlace}
                    className="flex-1 text-foreground"
                  />
                  {isGeocoding ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : (
                    placeText.trim().length > 0 && (
                      <Pressable onPress={nearPlace} hitSlop={8}>
                        <Text className="text-sm font-semibold text-primary">OK</Text>
                      </Pressable>
                    )
                  )}
                </View>
                <Pressable
                  onPress={nearMe}
                  accessibilityLabel="Autour de ma position"
                  className="h-12 w-12 items-center justify-center rounded-xl border border-border bg-card">
                  {isLocating ? <ActivityIndicator color={colors.primary} /> : <LocateFixed size={20} color={colors.primary} />}
                </Pressable>
              </View>
            )}
            {placeError && <Text className="text-xs text-destructive">{placeError}</Text>}
            <Text className="text-sm font-semibold text-foreground">Distance maximale</Text>
            <ChoiceChips<number>
              value={draft.near?.radiusKm ?? 3}
              onChange={(radiusKm) => draft.near && update('near', { ...draft.near, radiusKm })}
              options={RADII.map((km) => ({ label: `${km} km`, value: km }))}
            />
          </Section>

          <Section title="Budget mensuel">
            <RangeSlider
              min={0}
              max={BUDGET_MAX}
              step={BUDGET_STEP}
              low={draft.minRent ?? 0}
              high={draft.maxRent ?? BUDGET_MAX}
              onChange={(low, high) => {
                update('minRent', low > 0 ? low : null);
                update('maxRent', high < BUDGET_MAX ? high : null);
              }}
              formatValue={(amount, isMax) =>
                isMax && amount >= BUDGET_MAX ? `${formatPrice(BUDGET_MAX)}+` : !isMax && amount <= 0 ? 'Aucun' : formatPrice(amount)
              }
            />
          </Section>

          <Section title="Type de logement">
            <ChoiceChips<PropertyType>
              value={draft.propertyTypes ?? []}
              onChange={(type) => update('propertyTypes', toggle(draft.propertyTypes, type))}
              options={(Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]).map((type) => ({
                label: PROPERTY_TYPE_LABELS[type],
                value: type,
              }))}
            />
          </Section>

          <Section title="Caractéristiques">
            <Text className="text-sm font-semibold text-foreground">Chambres (minimum)</Text>
            <ChoiceChips<number | null>
              value={draft.minBedrooms ?? null}
              onChange={(next) => update('minBedrooms', next)}
              options={[{ label: 'Toutes', value: null }, ...[1, 2, 3, 4].map((n) => ({ label: `${n}+`, value: n }))]}
            />
            <Text className="text-sm font-semibold text-foreground">Salles de bain (minimum)</Text>
            <ChoiceChips<number | null>
              value={draft.minBathrooms ?? null}
              onChange={(next) => update('minBathrooms', next)}
              options={[{ label: 'Toutes', value: null }, ...[1, 2, 3].map((n) => ({ label: `${n}+`, value: n }))]}
            />
            <View className="flex-row">
              <Field label="Surface min (m²)" value={minSurface} onChangeText={setMinSurface} placeholder="Ex : 60" numeric />
            </View>
            <Text className="text-sm font-semibold text-foreground">Ameublement</Text>
            <ChoiceChips<boolean | null>
              value={draft.furnished ?? null}
              onChange={(next) => update('furnished', next)}
              options={[
                { label: 'Indifférent', value: null },
                { label: 'Meublé', value: true },
                { label: 'Non meublé', value: false },
              ]}
            />
          </Section>

          <Section title="Durée et disponibilité" hint="Les annonces sans date renseignée sont exclues quand une date est choisie.">
            <Text className="text-sm font-semibold text-foreground">Emménagement souhaité</Text>
            <ChoiceChips<string | null>
              value={moveInValue}
              onChange={(next) => update('moveInBy', next === 'now' ? todayIso() : next)}
              options={[
                { label: 'Indifférent', value: null },
                { label: 'Immédiatement', value: 'now' },
                ...monthStarts.map((month) => ({ label: `Avant ${month.label}`, value: month.iso })),
              ]}
            />
            <Text className="text-sm font-semibold text-foreground">Durée de location souhaitée</Text>
            <ChoiceChips<number | null>
              value={draft.leaseMonths ?? null}
              onChange={(next) => update('leaseMonths', next)}
              options={[
                { label: 'Indifférent', value: null },
                { label: '1 mois', value: 1 },
                { label: '3 mois', value: 3 },
                { label: '6 mois', value: 6 },
                { label: '12 mois', value: 12 },
              ]}
            />
          </Section>

          <Section title="Équipements">
            <ChoiceChips<Amenity>
              value={draft.amenities ?? []}
              onChange={(amenity) => update('amenities', toggle(draft.amenities, amenity))}
              options={(Object.keys(AMENITY_LABELS) as Amenity[]).map((amenity) => ({
                label: AMENITY_LABELS[amenity],
                value: amenity,
              }))}
            />
          </Section>

          <Section title="Conditions financières">
            <ChoiceChips<'charges' | 'agency'>
              value={[...(draft.chargesIncluded ? (['charges'] as const) : []), ...(draft.noAgencyFee ? (['agency'] as const) : [])]}
              onChange={(next) =>
                next === 'charges'
                  ? update('chargesIncluded', draft.chargesIncluded ? null : true)
                  : update('noAgencyFee', draft.noAgencyFee ? null : true)
              }
              options={[
                { label: 'Charges comprises', value: 'charges' },
                { label: 'Sans frais d’agence', value: 'agency' },
              ]}
            />
            <View className="flex-row">
              <Field label="Caution maximale (DH)" value={maxDeposit} onChangeText={setMaxDeposit} placeholder="Ex : 5 000" numeric />
            </View>
          </Section>
        </ScrollView>

        <View className="flex-row gap-3 border-t border-border bg-background px-5 pt-4" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
          <Pressable
            onPress={() => {
              setDraft(EMPTY_FILTERS);
              setMinSurface('');
              setMaxDeposit('');
            }}
            className="flex-1 items-center justify-center rounded-xl border border-border py-4 active:opacity-70">
            <Text className="font-bold text-foreground">Réinitialiser</Text>
          </Pressable>
          <Pressable
            onPress={() => onApply(finalDraft)}
            className="flex-[1.4] items-center justify-center rounded-xl bg-primary py-4 active:opacity-80">
            <Text className="font-bold text-primary-foreground">
              {count == null ? 'Afficher les logements' : `Afficher ${count} logement${count > 1 ? 's' : ''}`}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View className="gap-3">
      <View className="gap-1">
        <Text className="text-lg font-bold text-foreground">{title}</Text>
        {hint && <Text className="text-xs text-muted-foreground">{hint}</Text>}
      </View>
      {children}
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  numeric = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  numeric?: boolean;
}) {
  const colors = useThemeColors();
  return (
    <View className="flex-1 gap-2">
      <Text className="text-sm font-semibold text-foreground">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        className="h-12 rounded-xl border border-border bg-card px-4 text-foreground"
      />
    </View>
  );
}

export { EMPTY_FILTERS, ListingFiltersSheet, countActiveFilters };
export type { SheetFilters };
