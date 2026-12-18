import { THEME } from '@/lib/theme';
import { useColorScheme } from 'nativewind';

/** Theme colours as plain strings, for props that cannot take a className (map, SVG, icons). */
function useThemeColors() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  return { ...THEME[isDark ? 'dark' : 'light'], isDark };
}

export { useThemeColors };
