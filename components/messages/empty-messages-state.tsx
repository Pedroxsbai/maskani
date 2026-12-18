import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { MessageCircle, SearchX, WifiOff } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

type EmptyMessagesStateProps =
  | { kind: 'empty'; isOwner: boolean; onExplore: () => void }
  | { kind: 'no-results'; onClear: () => void }
  | { kind: 'error'; message: string; onRetry: () => void }
  | { kind: 'signed-out'; onSignIn: () => void };

function EmptyMessagesState(props: EmptyMessagesStateProps) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();

  const content = (() => {
    switch (props.kind) {
      case 'empty':
        return {
          icon: <MessageCircle size={34} color={colors.primary} strokeWidth={1.8} />,
          title: 'Aucun message pour le moment',
          description: props.isOwner
            ? 'Les messages des locataires intéressés apparaîtront ici.'
            : 'Contactez un propriétaire pour commencer une conversation.',
          action: props.isOwner ? null : { label: 'Explorer les logements', onPress: props.onExplore },
        };
      case 'no-results':
        return {
          icon: <SearchX size={32} color={colors.mutedForeground} strokeWidth={1.8} />,
          title: 'Aucune conversation trouvée',
          description: 'Essayez un autre nom, une ville ou retirez les filtres.',
          action: { label: 'Effacer la recherche', onPress: props.onClear },
        };
      case 'error':
        return {
          icon: <WifiOff size={32} color={colors.mutedForeground} strokeWidth={1.8} />,
          title: 'Connexion impossible',
          description: props.message,
          action: { label: 'Réessayer', onPress: props.onRetry },
        };
      case 'signed-out':
        return {
          icon: <MessageCircle size={34} color={colors.primary} strokeWidth={1.8} />,
          title: 'Vos messages',
          description: 'Connectez-vous pour échanger avec les propriétaires et les locataires.',
          action: { label: 'Se connecter', onPress: props.onSignIn },
        };
    }
  })();

  return (
    <Animated.View entering={reduced ? undefined : FadeIn.duration(240)} className="items-center px-10 pt-16">
      <View className="mb-5 h-20 w-20 items-center justify-center rounded-full bg-secondary">{content.icon}</View>
      <Text className="text-center text-lg font-semibold text-foreground">{content.title}</Text>
      <Text className="mt-2 text-center text-sm leading-5 text-muted-foreground">{content.description}</Text>
      {content.action && (
        <Pressable onPress={content.action.onPress} className="mt-6 rounded-full bg-primary px-6 py-3.5 active:opacity-80">
          <Text className="font-semibold text-primary-foreground">{content.action.label}</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

export { EmptyMessagesState };
