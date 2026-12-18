import '@/global.css';

import { AnimatedSplash } from '@/components/animated-splash';
import { NAV_THEME } from '@/lib/theme';
import { FavouritesProvider } from '@/providers/favourites-provider';
import { MessagesProvider } from '@/providers/messages-provider';
import { VisitsProvider } from '@/providers/visits-provider';
import { SessionProvider, useSession } from '@/providers/session-provider';
import { ThemeProvider } from 'expo-router/react-navigation';
import { PortalHost } from '@rn-primitives/portal';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import * as React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { colorScheme } = useColorScheme();

  return (
    // GestureHandlerRootView: required by the draggable bottom sheet and map gestures.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SessionProvider>
        <FavouritesProvider>
          <MessagesProvider>
            <VisitsProvider>
              <ThemeProvider value={NAV_THEME[colorScheme ?? 'light']}>
                <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen
                    name="profile"
                    options={{
                      headerShown: true,
                      title: 'Profil',
                      headerShadowVisible: false,
                      headerBackButtonDisplayMode: 'minimal',
                    }}
                  />
                </Stack>
                <PortalHost />
                <SplashScreenController />
              </ThemeProvider>
            </VisitsProvider>
          </MessagesProvider>
        </FavouritesProvider>
      </SessionProvider>
    </GestureHandlerRootView>
  );
}

function SplashScreenController() {
  const { isLoading } = useSession();
  const [visible, setVisible] = React.useState(true);

  // The animated overlay matches the native splash, so hide the native one
  // as soon as the overlay is on screen and let the animation take over.
  const hideNativeSplash = React.useCallback(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  const handleFinish = React.useCallback(() => setVisible(false), []);

  if (!visible) return null;

  return (
    <AnimatedSplash ready={!isLoading} onLayout={hideNativeSplash} onFinish={handleFinish} />
  );
}
