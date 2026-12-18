import { Text } from '@/components/ui/text';
import { useSession } from '@/providers/session-provider';
import { router } from 'expo-router';
import { UserIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

function getInitials(name: unknown, email: string | undefined): string {
  const source = typeof name === 'string' && name.trim() ? name.trim() : (email ?? '');
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  const initials = parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return initials || '?';
}

/** Round avatar in the screen header that opens the profile. */
function ProfileButton() {
  const { session } = useSession();
  const user = session?.user;

  return (
    <Pressable
      onPress={() => router.push('/profile')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={user ? 'Ouvrir mon profil' : 'Se connecter ou ouvrir le profil'}
      className="h-11 w-11 items-center justify-center rounded-full border-2 border-primary/40 p-0.5 active:opacity-70">
      {user ? (
        <View className="h-full w-full items-center justify-center rounded-full bg-primary">
          <Text className="text-sm font-bold text-primary-foreground">
            {getInitials(user.user_metadata.full_name, user.email)}
          </Text>
        </View>
      ) : (
        <View className="h-full w-full items-center justify-center rounded-full bg-secondary">
          <UserIcon size={20} color="#129171" />
        </View>
      )}
      {user && (
        <View className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background bg-emerald-400" />
      )}
    </Pressable>
  );
}

export { ProfileButton };
