import { Text } from '@/components/ui/text';
import { PROPERTY_TYPE_LABELS, parseAmount } from '@/lib/listing-form';
import type { ListingFilters } from '@/lib/listings';
import type { PropertyType } from '@/types/listing';
import { X } from 'lucide-react-native';
import * as React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';

/** Filters edited in the sheet; the free-text query stays in the search bar. */
type SheetFilters = Omit<ListingFilters, 'query'>;

const EMPTY_FILTERS: SheetFilters = {
  city: '',
  neighbourhood: '',
  minRent: null,
  maxRent: null,
  propertyType: null,
  minBedrooms: null,
  minSurface: null,
  furnished: null,
};

function countActiveFilters(filters: SheetFilters): number {
  return [
    filters.city?.trim(),
    filters.neighbourhood?.trim(),
    filters.minRent != null || filters.maxRent != null,
    filters.propertyType,
    filters.minBedrooms != null,
    filters.minSurface != null,
    filters.furnished != null,
  ].filter(Boolean).length;
}

type Option<T> = { label: string; value: T };

function Chips<T>({ options, value, onChange }: { options: Option<T>[]; value: T; onChange: (value: T) => void }) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.label}
            onPress={() => onChange(option.value)}
            accessibilityState={{ selected }}
            className={`rounded-full border px-4 py-2 ${selected ? 'border-primary bg-primary' : 'border-border bg-card'}`}>
            <Text className={`text-sm font-semibold ${selected ? 'text-white' : 'text-muted-foreground'}`}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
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
  return (
    <View className="flex-1 gap-2">
      <Text className="text-sm font-semibold text-foreground">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        className="h-12 rounded-xl border border-border bg-card px-4 text-foreground"
      />
    </View>
  );
}

const toText = (value: number | null | undefined) => (value == null ? '' : String(value));
const toNumber = (value: string) => {
  const amount = parseAmount(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
};

type ListingFiltersSheetProps = {
  visible: boolean;
  value: SheetFilters;
  onApply: (filters: SheetFilters) => void;
  onClose: () => void;
};

function ListingFiltersSheet({ visible, value, onApply, onClose }: ListingFiltersSheetProps) {
  const [city, setCity] = React.useState('');
  const [neighbourhood, setNeighbourhood] = React.useState('');
  const [minRent, setMinRent] = React.useState('');
  const [maxRent, setMaxRent] = React.useState('');
  const [minSurface, setMinSurface] = React.useState('');
  const [propertyType, setPropertyType] = React.useState<PropertyType | null>(null);
  const [minBedrooms, setMinBedrooms] = React.useState<number | null>(null);
  const [furnished, setFurnished] = React.useState<boolean | null>(null);

  // Start from the applied filters each time the sheet opens.
  React.useEffect(() => {
    if (!visible) {
      return;
    }
    setCity(value.city ?? '');
    setNeighbourhood(value.neighbourhood ?? '');
    setMinRent(toText(value.minRent));
    setMaxRent(toText(value.maxRent));
    setMinSurface(toText(value.minSurface));
    setPropertyType(value.propertyType ?? null);
    setMinBedrooms(value.minBedrooms ?? null);
    setFurnished(value.furnished ?? null);
  }, [visible, value]);

  function apply() {
    let min = toNumber(minRent);
    let max = toNumber(maxRent);
    if (min != null && max != null && min > max) {
      [min, max] = [max, min];
    }
    onApply({
      city: city.trim(),
      neighbourhood: neighbourhood.trim(),
      minRent: min,
      maxRent: max,
      propertyType,
      minBedrooms,
      minSurface: toNumber(minSurface),
      furnished,
    });
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
        <View className="flex-row items-center justify-between border-b border-border px-5 pb-3 pt-6">
          <Text className="text-xl font-bold text-foreground">Filtres</Text>
          <Pressable onPress={onClose} accessibilityLabel="Fermer" className="rounded-full bg-secondary p-2">
            <X size={20} color="#173047" />
          </Pressable>
        </View>

        <ScrollView contentContainerClassName="gap-6 p-5" keyboardShouldPersistTaps="handled">
          <View className="flex-row gap-3">
            <Field label="Ville" value={city} onChangeText={setCity} placeholder="Ex : Oujda" />
            <Field label="Quartier" value={neighbourhood} onChangeText={setNeighbourhood} placeholder="Ex : Al Qods" />
          </View>

          <View className="flex-row gap-3">
            <Field label="Loyer min (DH)" value={minRent} onChangeText={setMinRent} placeholder="0" numeric />
            <Field label="Loyer max (DH)" value={maxRent} onChangeText={setMaxRent} placeholder="10 000" numeric />
          </View>

          <View className="gap-2">
            <Text className="text-sm font-semibold text-foreground">Type de logement</Text>
            <Chips<PropertyType | null>
              value={propertyType}
              onChange={setPropertyType}
              options={[
                { label: 'Tous', value: null },
                ...(Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]).map((type) => ({
                  label: PROPERTY_TYPE_LABELS[type],
                  value: type,
                })),
              ]}
            />
          </View>

          <View className="gap-2">
            <Text className="text-sm font-semibold text-foreground">Chambres (minimum)</Text>
            <Chips<number | null>
              value={minBedrooms}
              onChange={setMinBedrooms}
              options={[
                { label: 'Toutes', value: null },
                { label: '1+', value: 1 },
                { label: '2+', value: 2 },
                { label: '3+', value: 3 },
                { label: '4+', value: 4 },
              ]}
            />
          </View>

          <View className="flex-row">
            <Field label="Surface min (m²)" value={minSurface} onChangeText={setMinSurface} placeholder="Ex : 60" numeric />
          </View>

          <View className="gap-2">
            <Text className="text-sm font-semibold text-foreground">Ameublement</Text>
            <Chips<boolean | null>
              value={furnished}
              onChange={setFurnished}
              options={[
                { label: 'Indifférent', value: null },
                { label: 'Meublé', value: true },
                { label: 'Non meublé', value: false },
              ]}
            />
          </View>
        </ScrollView>

        <View className="flex-row gap-3 border-t border-border p-5">
          <Pressable
            onPress={() => onApply(EMPTY_FILTERS)}
            className="flex-1 items-center justify-center rounded-xl border border-border py-4">
            <Text className="font-bold text-foreground">Réinitialiser</Text>
          </Pressable>
          <Pressable onPress={apply} className="flex-1 items-center justify-center rounded-xl bg-primary py-4">
            <Text className="font-bold text-white">Appliquer</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export { EMPTY_FILTERS, ListingFiltersSheet, countActiveFilters };
export type { SheetFilters };
