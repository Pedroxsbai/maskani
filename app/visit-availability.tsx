import { ChoiceChips } from '@/components/choice-chips';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { addDays, dayLabel, todayKey, weekdayShort } from '@/lib/visit-time';
import { fetchAvailability, saveAvailability, setDayOff, type AvailabilityRule } from '@/lib/visits';
import { useSession } from '@/providers/session-provider';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { ArrowLeft, Minus, Plus, X } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const DAYS = [
  { weekday: 1, label: 'Lundi' },
  { weekday: 2, label: 'Mardi' },
  { weekday: 3, label: 'Mercredi' },
  { weekday: 4, label: 'Jeudi' },
  { weekday: 5, label: 'Vendredi' },
  { weekday: 6, label: 'Samedi' },
  { weekday: 7, label: 'Dimanche' },
];
const STEP = 30; // minutes

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const toHhmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const label = (hhmm: string) => hhmm.replace(':', ' h ');

function TimeStepper({ value, min, max, onChange, accessibilityLabel }: { value: string; min: number; max: number; onChange: (value: string) => void; accessibilityLabel: string }) {
  const colors = useThemeColors();
  const minutes = toMinutes(value);
  return (
    <View className="flex-row items-center gap-1.5" accessibilityLabel={`${accessibilityLabel} : ${label(value)}`}>
      <Pressable disabled={minutes - STEP < min} onPress={() => onChange(toHhmm(minutes - STEP))} hitSlop={6} accessibilityLabel={`${accessibilityLabel} plus tôt`} className="h-8 w-8 items-center justify-center rounded-full bg-background">
        <Minus size={14} color={minutes - STEP < min ? colors.mutedForeground : colors.foreground} />
      </Pressable>
      <Text className="w-[58px] text-center text-sm font-semibold text-foreground">{label(value)}</Text>
      <Pressable disabled={minutes + STEP > max} onPress={() => onChange(toHhmm(minutes + STEP))} hitSlop={6} accessibilityLabel={`${accessibilityLabel} plus tard`} className="h-8 w-8 items-center justify-center rounded-full bg-background">
        <Plus size={14} color={minutes + STEP > max ? colors.mutedForeground : colors.foreground} />
      </Pressable>
    </View>
  );
}

/** Owner's weekly availability, visit length, pause between visits and days off. */
export default function VisitAvailabilityScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [slotMinutes, setSlotMinutes] = React.useState(30);
  const [bufferMinutes, setBufferMinutes] = React.useState(0);
  const [rules, setRules] = React.useState<Record<number, AvailabilityRule | null>>({});
  const [daysOff, setDaysOff] = React.useState<string[]>([]);
  const [dirty, setDirty] = React.useState(false);

  React.useEffect(() => {
    if (!userId) return;
    fetchAvailability(userId).then((result) => {
      setIsLoading(false);
      if (!result.ok) return setError(result.message);
      setSlotMinutes(result.data.slotMinutes);
      setBufferMinutes(result.data.bufferMinutes);
      setRules(Object.fromEntries(DAYS.map(({ weekday }) => [weekday, result.data.rules.find((rule) => rule.weekday === weekday) ?? null])));
      setDaysOff(result.data.daysOff);
    });
  }, [userId]);

  const update = (weekday: number, rule: AvailabilityRule | null) => {
    setDirty(true);
    setRules((current) => ({ ...current, [weekday]: rule }));
  };

  async function save() {
    setIsSaving(true);
    const list = Object.values(rules).filter((rule): rule is AvailabilityRule => !!rule && toMinutes(rule.start) + slotMinutes <= toMinutes(rule.end));
    const result = await saveAvailability(slotMinutes, bufferMinutes, list);
    setIsSaving(false);
    if (!result.ok) return Alert.alert('Disponibilités', result.message);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setDirty(false);
    Alert.alert('Disponibilités', 'Vos créneaux sont enregistrés. Les locataires peuvent maintenant réserver.');
  }

  async function toggleDayOff(day: string) {
    if (!userId) return;
    const off = !daysOff.includes(day);
    setDaysOff((current) => (off ? [...current, day].sort() : current.filter((item) => item !== day)));
    const result = await setDayOff(userId, day, off);
    if (!result.ok) {
      setDaysOff((current) => (off ? current.filter((item) => item !== day) : [...current, day].sort()));
      Alert.alert('Disponibilités', result.message);
    }
  }

  const upcomingDays = Array.from({ length: 30 }, (_, index) => addDays(todayKey(), index));
  const slotsPerWeek = Object.values(rules).reduce((sum, rule) => {
    if (!rule) return sum;
    const length = toMinutes(rule.end) - toMinutes(rule.start);
    return length >= slotMinutes ? sum + Math.floor((length - slotMinutes) / (slotMinutes + bufferMinutes)) + 1 : sum;
  }, 0);

  return (
    <View className="flex-1 bg-background">
      <View style={{ paddingTop: insets.top + 6 }} className="flex-row items-center gap-2 border-b border-border/60 px-3 pb-3">
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityLabel="Retour" className="h-10 w-10 items-center justify-center rounded-full active:bg-muted">
          <ArrowLeft size={22} color={colors.foreground} />
        </Pressable>
        <Text className="flex-1 text-base font-semibold text-foreground">Mes disponibilités</Text>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error ? (
        <Text className="p-6 text-center text-sm text-muted-foreground">{error}</Text>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 24, paddingBottom: 140 }}>
            <View className="gap-3">
              <Text className="text-base font-semibold text-foreground">Durée d’une visite</Text>
              <ChoiceChips<number> value={slotMinutes} onChange={(value) => { setDirty(true); setSlotMinutes(value); }} options={[15, 30, 45, 60].map((m) => ({ label: `${m} min`, value: m }))} />
              <Text className="pt-1 text-base font-semibold text-foreground">Pause entre deux visites</Text>
              <ChoiceChips<number> value={bufferMinutes} onChange={(value) => { setDirty(true); setBufferMinutes(value); }} options={[0, 10, 15, 30].map((m) => ({ label: m === 0 ? 'Aucune' : `${m} min`, value: m }))} />
            </View>

            <View className="gap-2">
              <Text className="text-base font-semibold text-foreground">Chaque semaine</Text>
              <Text className="text-xs text-muted-foreground">Heure du Maroc. S’applique à tous vos logements ; une visite confirmée bloque le créneau sur tous vos biens.</Text>
              {DAYS.map(({ weekday, label: dayName }) => {
                const rule = rules[weekday] ?? null;
                return (
                  <View key={weekday} className="gap-2 rounded-2xl bg-muted px-4 py-3">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-[15px] font-medium text-foreground">{dayName}</Text>
                      <View className="flex-row items-center gap-2">
                        {!rule && <Text className="text-sm text-muted-foreground">Indisponible</Text>}
                        <Switch
                          value={!!rule}
                          onValueChange={(on) => update(weekday, on ? { weekday, start: '09:00', end: '12:00' } : null)}
                          trackColor={{ true: colors.primary, false: colors.border }}
                          accessibilityLabel={`${dayName} disponible`}
                        />
                      </View>
                    </View>
                    {rule && (
                      <View className="flex-row items-center justify-between">
                        <TimeStepper accessibilityLabel="Début" value={rule.start} min={7 * 60} max={toMinutes(rule.end) - slotMinutes} onChange={(start) => update(weekday, { ...rule, start })} />
                        <Text className="text-sm text-muted-foreground">à</Text>
                        <TimeStepper accessibilityLabel="Fin" value={rule.end} min={toMinutes(rule.start) + slotMinutes} max={22 * 60} onChange={(end) => update(weekday, { ...rule, end })} />
                      </View>
                    )}
                  </View>
                );
              })}
              <Text className="text-xs text-muted-foreground">
                {slotsPerWeek > 0 ? `≈ ${slotsPerWeek} créneaux de ${slotMinutes} min par semaine.` : 'Aucun créneau : les locataires pourront seulement proposer un horaire.'}
              </Text>
            </View>

            <View className="gap-3">
              <Text className="text-base font-semibold text-foreground">Jours exceptionnellement indisponibles</Text>
              <Text className="text-xs text-muted-foreground">Touchez un jour pour le bloquer ou le débloquer (enregistré tout de suite).</Text>
              <View className="flex-row flex-wrap gap-2">
                {upcomingDays.map((day) => {
                  const off = daysOff.includes(day);
                  return (
                    <Pressable
                      key={day}
                      onPress={() => toggleDayOff(day)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: off }}
                      accessibilityLabel={`${dayLabel(day)}${off ? ', bloqué' : ''}`}
                      className={`h-14 w-12 items-center justify-center rounded-xl ${off ? 'bg-destructive/15' : 'bg-muted'}`}>
                      <Text className={`text-[10px] ${off ? 'text-destructive' : 'text-muted-foreground'}`}>{weekdayShort(day)}</Text>
                      <Text className={`text-sm font-semibold ${off ? 'text-destructive line-through' : 'text-foreground'}`}>{Number(day.slice(8))}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {daysOff.length > 0 && (
                <View className="flex-row flex-wrap gap-2">
                  {daysOff.map((day) => (
                    <Pressable key={day} onPress={() => toggleDayOff(day)} className="flex-row items-center gap-1 rounded-full bg-destructive/10 px-3 py-1.5">
                      <Text className="text-xs text-destructive">{dayLabel(day)}</Text>
                      <X size={12} color={colors.destructive} />
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </ScrollView>
          <View style={{ paddingBottom: Math.max(insets.bottom, 16) }} className="absolute bottom-0 left-0 right-0 border-t border-border/60 bg-background px-5 pt-3">
            <Pressable onPress={save} disabled={isSaving || !dirty} className={`flex-row items-center justify-center gap-2 rounded-full py-4 ${dirty ? 'bg-primary' : 'bg-muted'}`}>
              {isSaving && <ActivityIndicator color={colors.primaryForeground} />}
              <Text className={`font-semibold ${dirty ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{dirty ? 'Enregistrer mes disponibilités' : 'Enregistré'}</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}
