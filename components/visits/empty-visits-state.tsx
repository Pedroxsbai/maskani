import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { CalendarCheck, CalendarX, History, Home, SearchX, WifiOff } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

type Kind = 'tenant' | 'owner' | 'day' | 'filters' | 'history' | 'error';

type EmptyVisitsStateProps = {
  kind: Kind;
  message?: string;
  onAction?: () => void;
};

const CONTENT: Record<Kind, { title: string; description: string; action?: string }> = {
  tenant: {
    title: 'Prêt à trouver votre futur chez-vous ?',
    description: 'Explorez les logements disponibles et planifiez votre première visite.',
    action: 'Explorer les logements',
  },
  owner: {
    title: 'Aucune demande de visite pour le moment',
    description: 'Configurez vos disponibilités pour permettre aux locataires de prendre rendez-vous.',
    action: 'Gérer mes disponibilités',
  },
  day: { title: 'Aucun rendez-vous ce jour-là', description: 'Choisissez une autre date ou affichez toutes les visites à venir.', action: 'Toutes les visites' },
  filters: { title: 'Aucune visite pour ce filtre', description: 'Essayez un autre statut ou une autre date.', action: 'Réinitialiser' },
  history: { title: 'Aucun historique', description: 'Vos visites passées, annulées ou refusées apparaîtront ici.' },
  error: { title: 'Connexion impossible', description: 'Vérifiez votre connexion Internet.', action: 'Réessayer' },
};

/** Calendar and house floating gently (Reanimated, no Lottie needed). */
function Illustration({ kind }: { kind: Kind }) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const float = useSharedValue(0);
  React.useEffect(() => {
    if (!reduced) float.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [float, reduced]);
  const calendarStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * float.get() }, { rotate: `${-6 + 2 * float.get()}deg` }] }));
  const houseStyle = useAnimatedStyle(() => ({ transform: [{ translateY: 4 * float.get() }] }));

  const Main = kind === 'error' ? WifiOff : kind === 'filters' ? SearchX : kind === 'history' ? History : kind === 'day' ? CalendarX : CalendarCheck;
  return (
    <View className="mb-6 h-28 w-36 items-center justify-center">
      <View className="absolute h-28 w-28 rounded-full bg-secondary" />
      <Animated.View style={calendarStyle} className="h-16 w-16 items-center justify-center rounded-2xl bg-card shadow-sm">
        <Main size={30} color={kind === 'error' ? colors.mutedForeground : colors.primary} strokeWidth={1.8} />
      </Animated.View>
      {(kind === 'tenant' || kind === 'owner') && (
        <Animated.View style={houseStyle} className="absolute bottom-1 right-2 h-11 w-11 items-center justify-center rounded-full bg-primary">
          <Home size={20} color={colors.primaryForeground} />
        </Animated.View>
      )}
    </View>
  );
}

function EmptyVisitsState({ kind, message, onAction }: EmptyVisitsStateProps) {
  const reduced = useReducedMotion();
  const content = CONTENT[kind];
  return (
    <Animated.View entering={reduced ? undefined : FadeIn.duration(260)} className="items-center px-10 pb-10 pt-8">
      <Illustration kind={kind} />
      <Text className="text-center text-lg font-semibold text-foreground">{content.title}</Text>
      <Text className="mt-2 text-center text-sm leading-5 text-muted-foreground">{message ?? content.description}</Text>
      {content.action && onAction && (
        <Pressable onPress={onAction} className="mt-6 rounded-full bg-primary px-6 py-3.5 active:opacity-80">
          <Text className="font-semibold text-primary-foreground">{content.action}</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

export { EmptyVisitsState };
