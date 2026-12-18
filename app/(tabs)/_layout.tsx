
import { AnimatedTabBar } from '@/components/animated-tab-bar';
import { Tabs } from 'expo-router';
import {
  CalendarCheckIcon,
  HeartIcon,
  HomeIcon,
  MessageCircleIcon,
  SearchIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { Easing, type ColorValue } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

// Short cross-fade between tabs: tabs are peers, so they fade instead of sliding.
const TAB_TRANSITION = {
  animation: 'timing',
  config: { duration: 180, easing: Easing.bezier(0.23, 1, 0.32, 1) },
} as const;

function renderTabIcon(IconComponent: LucideIcon) {
  return ({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) => (
    <IconComponent
      color={typeof color === 'string' ? color : undefined}
      size={size}
      strokeWidth={focused ? 2.4 : 2}
    />
  );
}

export default function TabsLayout() {
  const reduced = useReducedMotion();

  return (
    <Tabs
      tabBar={(props) => <AnimatedTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: reduced ? 'none' : 'fade',
        transitionSpec: TAB_TRANSITION,
      }}>
      <Tabs.Screen
        name="my-listings"
        options={{
          title: 'Mes annonces',
          tabBarIcon: renderTabIcon(HomeIcon),
        }}
      />

      <Tabs.Screen
        name="favourites"
        options={{
          title: 'Favoris',
          tabBarIcon: renderTabIcon(HeartIcon),
        }}
      />

      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explorer',
          tabBarIcon: renderTabIcon(SearchIcon),
        }}
      />

      <Tabs.Screen
        name="messages"
        options={{
          title: 'Messages',
          tabBarIcon: renderTabIcon(MessageCircleIcon),
        }}
      />

      <Tabs.Screen
        name="visits"
        options={{
          title: 'Visites',
          tabBarIcon: renderTabIcon(CalendarCheckIcon),
        }}
      />
    </Tabs>
  );
}
