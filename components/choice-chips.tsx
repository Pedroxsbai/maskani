import { Text } from '@/components/ui/text';
import { Pressable, View } from 'react-native';

type Option<T> = { label: string; value: T };

type ChoiceChipsProps<T> = {
  options: Option<T>[];
  /** One value (single choice) or several (multiple choice). */
  value: T | T[];
  onChange: (value: T) => void;
};

/** Row of pill buttons. Selected pills are filled with the brand green. */
function ChoiceChips<T>({ options, value, onChange }: ChoiceChipsProps<T>) {
  const isSelected = (option: T) => (Array.isArray(value) ? value.includes(option) : value === option);
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((option) => {
        const selected = isSelected(option.value);
        return (
          <Pressable
            key={option.label}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            className={`rounded-full border px-4 py-2 active:opacity-70 ${
              selected ? 'border-primary bg-primary' : 'border-border bg-card'
            }`}>
            <Text
              className={`text-sm font-semibold ${selected ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export { ChoiceChips };
export type { Option };
