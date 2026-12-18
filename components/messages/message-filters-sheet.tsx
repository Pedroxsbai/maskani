import { ChoiceChips } from '@/components/choice-chips';
import { Sheet } from '@/components/messages/sheet';
import { Text } from '@/components/ui/text';
import type { ConversationSummary } from '@/lib/messages';
import * as React from 'react';
import { Pressable, ScrollView, View } from 'react-native';

type ConversationStatusFilter = 'all' | 'unread' | 'pinned' | 'archived';

type ConversationFilters = {
  status: ConversationStatusFilter;
  listingId: string | null;
};

const DEFAULT_FILTERS: ConversationFilters = { status: 'all', listingId: null };

const STATUS_OPTIONS: { label: string; value: ConversationStatusFilter }[] = [
  { label: 'Toutes', value: 'all' },
  { label: 'Non lues', value: 'unread' },
  { label: 'Épinglées', value: 'pinned' },
  { label: 'Archivées', value: 'archived' },
];

function isFiltering(filters: ConversationFilters): boolean {
  return filters.status !== 'all' || filters.listingId !== null;
}

type MessageFiltersSheetProps = {
  visible: boolean;
  value: ConversationFilters;
  conversations: ConversationSummary[];
  isOwner: boolean;
  onApply: (filters: ConversationFilters) => void;
  onClose: () => void;
};

/** Filters built only from real data: statuses that exist and listings you talk about. */
function MessageFiltersSheet({ visible, value, conversations, isOwner, onApply, onClose }: MessageFiltersSheetProps) {
  const [draft, setDraft] = React.useState(value);
  React.useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  const listings = React.useMemo(() => {
    const seen = new Map<string, string>();
    for (const conversation of conversations) {
      if (conversation.listingId && conversation.listingTitle && !seen.has(conversation.listingId)) {
        seen.set(conversation.listingId, conversation.listingTitle);
      }
    }
    return [...seen.entries()].map(([id, title]) => ({ id, title }));
  }, [conversations]);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Filtrer les conversations"
      footer={
        <View className="flex-row gap-3">
          <Pressable
            onPress={() => setDraft(DEFAULT_FILTERS)}
            className="flex-1 items-center justify-center rounded-full bg-muted py-4 active:opacity-70">
            <Text className="font-semibold text-foreground">Réinitialiser</Text>
          </Pressable>
          <Pressable
            onPress={() => onApply(draft)}
            className="flex-1 items-center justify-center rounded-full bg-primary py-4 active:opacity-80">
            <Text className="font-semibold text-primary-foreground">Appliquer</Text>
          </Pressable>
        </View>
      }>
      <View className="gap-5 pt-3">
        <View className="gap-3">
          <Text className="text-sm font-semibold text-muted-foreground">Afficher</Text>
          <ChoiceChips<ConversationStatusFilter>
            value={draft.status}
            onChange={(status) => setDraft((current) => ({ ...current, status }))}
            options={STATUS_OPTIONS}
          />
        </View>
        {listings.length > 0 && (
          <View className="gap-3">
            <Text className="text-sm font-semibold text-muted-foreground">{isOwner ? 'Par bien immobilier' : 'Par logement'}</Text>
            <ScrollView style={{ maxHeight: 220 }} showsVerticalScrollIndicator={false}>
              <ChoiceChips<string | null>
                value={draft.listingId}
                onChange={(listingId) => setDraft((current) => ({ ...current, listingId }))}
                options={[{ label: 'Tous', value: null }, ...listings.map((listing) => ({ label: listing.title, value: listing.id }))]}
              />
            </ScrollView>
          </View>
        )}
      </View>
    </Sheet>
  );
}

export { DEFAULT_FILTERS, MessageFiltersSheet, isFiltering };
export type { ConversationFilters, ConversationStatusFilter };
