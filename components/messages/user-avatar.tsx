import { Text } from '@/components/ui/text';
import { initialsOf } from '@/lib/messages';
import { Image } from 'expo-image';
import * as React from 'react';
import { View } from 'react-native';

type UserAvatarProps = {
  name: string;
  avatarUrl: string | null;
  size: number;
  /** Shown only when presence is really known. */
  online?: boolean;
};

/** Round photo, or initials on a soft green circle when there is no photo. */
function UserAvatarBase({ name, avatarUrl, size, online = false }: UserAvatarProps) {
  const [failed, setFailed] = React.useState(false);
  const dot = Math.max(12, Math.round(size * 0.24));

  return (
    <View style={{ width: size, height: size }}>
      {avatarUrl && !failed ? (
        <Image
          source={avatarUrl}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          contentFit="cover"
          transition={150}
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View
          style={{ width: size, height: size, borderRadius: size / 2 }}
          className="items-center justify-center bg-secondary">
          <Text style={{ fontSize: Math.round(size * 0.34) }} className="font-semibold text-secondary-foreground">
            {initialsOf(name)}
          </Text>
        </View>
      )}
      {online && (
        <View
          accessibilityLabel="En ligne"
          style={{ width: dot, height: dot, borderRadius: dot / 2, right: 0, bottom: 0, position: 'absolute', borderWidth: 2.5 }}
          className="border-background bg-primary"
        />
      )}
    </View>
  );
}

const UserAvatar = React.memo(UserAvatarBase);

export { UserAvatar };
