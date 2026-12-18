import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { geocodePlace, useUserLocation } from '@/hooks/use-user-location';
import type { LatLng } from '@/lib/geo';
import { fetchPlaceSuggestions } from '@/lib/listings';
import { ArrowLeft, Globe2, LocateFixed, MapPin, Search, SlidersHorizontal, Text as TextIcon } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type SearchBarProps = {
  title: string;
  subtitle: string;
  filterCount: number;
  onPress: () => void;
  onFiltersPress: () => void;
};

/** Floating summary of the search: place on the first line, criteria on the second. */
function SearchBar({ title, subtitle, filterCount, onPress, onFiltersPress }: SearchBarProps) {
  const colors = useThemeColors();
  return (
    <View className="flex-row items-center gap-2 rounded-full border border-border bg-card py-1.5 pl-4 pr-1.5 shadow-md">
      <Pressable
        onPress={onPress}
        accessibilityRole="search"
        accessibilityLabel={`Recherche : ${title}. ${subtitle}`}
        className="flex-1 flex-row items-center gap-3 active:opacity-70">
        <Search size={20} color={colors.foreground} />
        <View className="flex-1">
          <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
            {title}
          </Text>
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      </Pressable>
      <Pressable
        onPress={onFiltersPress}
        accessibilityLabel="Filtres"
        className={`h-10 w-10 items-center justify-center rounded-full border active:opacity-70 ${
          filterCount > 0 ? 'border-primary bg-primary' : 'border-border bg-card'
        }`}>
        <SlidersHorizontal size={18} color={filterCount > 0 ? colors.primaryForeground : colors.foreground} />
        {filterCount > 0 && (
          <View className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1">
            <Text className="text-[10px] font-bold text-background">{filterCount}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

type SearchChoice =
  | { kind: 'place'; city: string; neighbourhood: string }
  | { kind: 'text'; query: string }
  | { kind: 'near'; point: LatLng; label: string }
  | { kind: 'everywhere' };

type SearchPanelProps = {
  visible: boolean;
  initialText: string;
  onChoose: (choice: SearchChoice) => void;
  onClose: () => void;
};

const SUGGEST_DELAY_MS = 300;

/** Full-screen search: suggestions from real listings, current position, or any place name. */
function SearchPanel({ visible, initialText, onChoose, onClose }: SearchPanelProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { locate, isLocating } = useUserLocation();
  const [text, setText] = React.useState(initialText);
  const [suggestions, setSuggestions] = React.useState<{ city: string; neighbourhood: string }[]>([]);
  const [isGeocoding, setIsGeocoding] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (visible) {
      setText(initialText);
      setMessage(null);
    }
  }, [visible, initialText]);

  // Debounced suggestions: one request after the user stops typing.
  React.useEffect(() => {
    const value = text.trim();
    if (value.length < 2) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await fetchPlaceSuggestions(value);
      if (!cancelled && result.ok) setSuggestions(result.data);
    }, SUGGEST_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [text]);

  async function aroundMe() {
    const result = await locate();
    if (result.ok) onChoose({ kind: 'near', point: result.position, label: 'Ma position' });
    else setMessage(result.message);
  }

  async function aroundPlace() {
    const value = text.trim();
    setIsGeocoding(true);
    const point = await geocodePlace(`${value}, Maroc`);
    setIsGeocoding(false);
    if (point) onChoose({ kind: 'near', point, label: value });
    else setMessage('Lieu introuvable. Essayez un nom plus précis (ex : « ENSA Oujda »).');
  }

  const value = text.trim();

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 8 }}>
        <View className="flex-row items-center gap-2 px-4 pb-3">
          <Pressable onPress={onClose} accessibilityLabel="Retour" hitSlop={8} className="h-11 w-11 items-center justify-center">
            <ArrowLeft size={22} color={colors.foreground} />
          </Pressable>
          <View className="h-12 flex-1 flex-row items-center gap-2 rounded-full border border-border bg-card px-4">
            <Search size={18} color={colors.mutedForeground} />
            <TextInput
              value={text}
              onChangeText={(next) => {
                setText(next);
                setMessage(null);
              }}
              autoFocus
              placeholder="Ville, quartier, adresse, lieu…"
              placeholderTextColor={colors.mutedForeground}
              returnKeyType="search"
              onSubmitEditing={() => value && onChoose({ kind: 'text', query: value })}
              className="flex-1 text-foreground"
              accessibilityLabel="Rechercher"
            />
          </View>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="px-4 pb-10">
          <Row
            icon={<LocateFixed size={20} color={colors.primary} />}
            title="Autour de ma position"
            subtitle="Logements à moins de 3 km"
            busy={isLocating}
            onPress={aroundMe}
          />
          {value.length > 0 && (
            <>
              <Row
                icon={<TextIcon size={20} color={colors.foreground} />}
                title={`Rechercher « ${value} »`}
                subtitle="Dans les titres, villes, quartiers et descriptions"
                onPress={() => onChoose({ kind: 'text', query: value })}
              />
              <Row
                icon={<MapPin size={20} color={colors.foreground} />}
                title={`Autour de « ${value} »`}
                subtitle="Adresse, université, gare, hôpital…"
                busy={isGeocoding}
                onPress={aroundPlace}
              />
            </>
          )}
          {suggestions.length > 0 && (
            <Text className="mb-1 mt-5 text-xs font-semibold uppercase text-muted-foreground">Suggestions</Text>
          )}
          {suggestions.map((place) => (
            <Row
              key={`${place.city}|${place.neighbourhood}`}
              icon={<MapPin size={20} color={colors.mutedForeground} />}
              title={place.neighbourhood}
              subtitle={place.city}
              onPress={() => onChoose({ kind: 'place', city: place.city, neighbourhood: place.neighbourhood })}
            />
          ))}
          <Row
            icon={<Globe2 size={20} color={colors.mutedForeground} />}
            title="Partout au Maroc"
            subtitle="Retirer le lieu de la recherche"
            onPress={() => onChoose({ kind: 'everywhere' })}
          />
          {message && <Text className="mt-4 text-sm text-destructive">{message}</Text>}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Row({
  icon,
  title,
  subtitle,
  busy = false,
  onPress,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  busy?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} disabled={busy} className="flex-row items-center gap-3 rounded-2xl px-2 py-3 active:bg-muted">
      <View className="h-11 w-11 items-center justify-center rounded-xl bg-muted">{busy ? <ActivityIndicator /> : icon}</View>
      <View className="flex-1">
        <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
          {title}
        </Text>
        <Text className="text-xs text-muted-foreground" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

export { SearchBar, SearchPanel };
export type { SearchChoice };
