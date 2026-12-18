import { Sheet } from '@/components/messages/sheet';
import { DayStrip, SlotsLoading, TimeGrid, useSlots } from '@/components/visits/slot-picker';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { formatPrice } from '@/lib/listing-form';
import { dateTimeLabel } from '@/lib/visit-time';
import { requestVisit } from '@/lib/visits';
import { useVisits } from '@/providers/visits-provider';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Check, ChevronLeft, Home } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInRight, Keyframe, useReducedMotion } from 'react-native-reanimated';

type ListingPreview = {
  id: string;
  title: string;
  city: string;
  neighbourhood: string;
  monthlyRent: number;
  photoUrl: string | null;
};

type VisitRequestSheetProps = {
  visible: boolean;
  listing: ListingPreview;
  onClose: () => void;
};

type Step = 'date' | 'time' | 'confirm' | 'done';

const SUCCESS = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.6 }] },
  60: { opacity: 1, transform: [{ scale: 1.08 }] },
  100: { opacity: 1, transform: [{ scale: 1 }] },
}).duration(420);

/** Date → time → summary, then "Envoyer ma demande". Nothing is sent before the last button. */
function VisitRequestSheet({ visible, listing, onClose }: VisitRequestSheetProps) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const { refresh } = useVisits();
  const slots = useSlots(listing.id, visible);
  const [step, setStep] = React.useState<Step>('date');
  const [day, setDay] = React.useState<string | null>(null);
  const [startsAt, setStartsAt] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState('');
  const [isSending, setIsSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [visitId, setVisitId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (visible) {
      setStep('date');
      setDay(null);
      setStartsAt(null);
      setMessage('');
      setError(null);
      setVisitId(null);
    }
  }, [visible]);

  async function send() {
    if (!startsAt || isSending) return; // never twice
    setIsSending(true);
    setError(null);
    const result = await requestVisit(listing.id, startsAt, message);
    setIsSending(false);
    if (!result.ok) {
      setError(result.message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      if (/réservé|libre/.test(result.message)) slots.reload();
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setVisitId(result.data);
    setStep('done');
    refresh();
  }

  const title = { date: 'Choisir une date', time: 'Choisir un horaire', confirm: 'Confirmer la demande', done: undefined }[step];
  const back = step === 'time' ? 'date' : step === 'confirm' ? 'time' : null;

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {step !== 'done' && (
        <View className="flex-row items-center gap-3 pb-4 pt-3">
          {listing.photoUrl ? (
            <Image source={listing.photoUrl} style={{ width: 52, height: 52, borderRadius: 14 }} contentFit="cover" />
          ) : (
            <View style={{ width: 52, height: 52, borderRadius: 14 }} className="items-center justify-center bg-secondary">
              <Home size={22} color={colors.primary} />
            </View>
          )}
          <View className="flex-1">
            <Text numberOfLines={1} className="font-semibold text-foreground">
              {listing.title}
            </Text>
            <Text className="text-xs text-muted-foreground">
              {listing.neighbourhood}, {listing.city} · {formatPrice(listing.monthlyRent)}/mois
            </Text>
          </View>
          {back && (
            <Pressable onPress={() => setStep(back)} hitSlop={8} accessibilityLabel="Étape précédente" className="h-9 w-9 items-center justify-center rounded-full bg-muted">
              <ChevronLeft size={18} color={colors.foreground} />
            </Pressable>
          )}
        </View>
      )}

      {step === 'date' && (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(200)} className="gap-4 pb-2">
          {slots.isLoading ? (
            <SlotsLoading />
          ) : slots.error ? (
            <Text className="py-4 text-center text-sm text-destructive">{slots.error}</Text>
          ) : (
            <>
              {slots.freeMode && (
                <View className="rounded-2xl bg-amber-500/10 px-3 py-2.5">
                  <Text className="text-xs leading-5 text-amber-700 dark:text-amber-400">
                    Ce propriétaire n’a pas encore défini ses disponibilités. Proposez un horaire : il devra le valider.
                  </Text>
                </View>
              )}
              <DayStrip slots={slots} value={day} onChange={(next) => { setDay(next); setStartsAt(null); }} />
              <Pressable
                disabled={!day}
                onPress={() => setStep('time')}
                className={`items-center rounded-full py-4 ${day ? 'bg-primary' : 'bg-muted'}`}>
                <Text className={`font-semibold ${day ? 'text-primary-foreground' : 'text-muted-foreground'}`}>Continuer</Text>
              </Pressable>
            </>
          )}
        </Animated.View>
      )}

      {step === 'time' && day && (
        <Animated.View entering={reduced ? undefined : FadeInRight.duration(220)} className="gap-4 pb-2">
          <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
            <TimeGrid slots={slots} day={day} value={startsAt} onChange={setStartsAt} />
          </ScrollView>
          <Pressable
            disabled={!startsAt}
            onPress={() => setStep('confirm')}
            className={`items-center rounded-full py-4 ${startsAt ? 'bg-primary' : 'bg-muted'}`}>
            <Text className={`font-semibold ${startsAt ? 'text-primary-foreground' : 'text-muted-foreground'}`}>Continuer</Text>
          </Pressable>
        </Animated.View>
      )}

      {step === 'confirm' && startsAt && (
        <Animated.View entering={reduced ? undefined : FadeInRight.duration(220)} className="gap-4 pb-2">
          <View className="gap-2 rounded-2xl bg-muted p-4">
            <Row label="Date" value={dateTimeLabel(startsAt)} />
            <Row label="Durée" value={slots.freeMode ? 'Environ 30 min' : `${Math.round((new Date(slots.byDay[day ?? '']?.find((slot) => slot.startsAt === startsAt)?.endsAt ?? startsAt).getTime() - new Date(startsAt).getTime()) / 60000)} min`} />
            {slots.freeMode && <Row label="Statut" value="Proposition à valider" />}
          </View>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Message pour le propriétaire (facultatif)"
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={500}
            className="min-h-[88px] rounded-2xl bg-muted px-4 py-3 text-[15px] text-foreground"
            style={{ textAlignVertical: 'top' }}
          />
          {error && <Text className="text-sm text-destructive">{error}</Text>}
          <Pressable onPress={send} disabled={isSending} className="flex-row items-center justify-center gap-2 rounded-full bg-primary py-4 active:opacity-80">
            {isSending && <ActivityIndicator color={colors.primaryForeground} />}
            <Text className="font-semibold text-primary-foreground">{isSending ? 'Envoi…' : 'Envoyer ma demande'}</Text>
          </Pressable>
        </Animated.View>
      )}

      {step === 'done' && (
        <View className="items-center gap-3 pb-4 pt-6">
          <Animated.View entering={reduced ? FadeIn : SUCCESS} className="h-20 w-20 items-center justify-center rounded-full bg-primary">
            <Check size={40} color={colors.primaryForeground} strokeWidth={3} />
          </Animated.View>
          <Text className="mt-2 text-xl font-semibold text-foreground">Demande de visite envoyée</Text>
          <Text className="text-center text-sm text-muted-foreground">
            Le propriétaire a été prévenu dans la messagerie. Vous serez informé dès qu’il répond.
          </Text>
          <View className="mt-3 w-full flex-row gap-3">
            <Pressable onPress={onClose} className="flex-1 items-center rounded-full bg-muted py-4">
              <Text className="font-semibold text-foreground">Fermer</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onClose();
                if (visitId) router.push({ pathname: '/visit/[id]', params: { id: visitId } });
              }}
              className="flex-1 items-center rounded-full bg-primary py-4">
              <Text className="font-semibold text-primary-foreground">Voir ma demande</Text>
            </Pressable>
          </View>
        </View>
      )}
    </Sheet>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-3">
      <Text className="text-sm text-muted-foreground">{label}</Text>
      <Text className="flex-1 text-right text-sm font-semibold text-foreground">{value}</Text>
    </View>
  );
}

export { VisitRequestSheet };
export type { ListingPreview };
