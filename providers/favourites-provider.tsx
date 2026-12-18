import { supabase } from '@/lib/supabase';
import { useSession } from '@/providers/session-provider';
import * as React from 'react';

type ToggleResult = { ok: true } | { ok: false; message: string };

type FavouritesContextValue = {
  /** Ids of the signed-in user's favourite listings, most recent first. */
  ids: string[];
  isFavourite: (listingId: string) => boolean;
  /** Adds or removes a favourite. Optimistic: the heart changes at once, and reverts on error. */
  toggle: (listingId: string) => Promise<ToggleResult>;
  canUseFavourites: boolean;
};

const FavouritesContext = React.createContext<FavouritesContextValue | null>(null);

function FavouritesProvider({ children }: { children: React.ReactNode }) {
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const [ids, setIds] = React.useState<string[]>([]);

  React.useEffect(() => {
    if (!userId) {
      setIds([]);
      return;
    }
    let cancelled = false;
    supabase
      .from('favourites')
      .select('listing_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        // Missing table (migration not applied yet) or offline: keep an empty list.
        if (!cancelled && !error && data) setIds(data.map((row) => row.listing_id as string));
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const idsRef = React.useRef(ids);
  idsRef.current = ids;

  const toggle = React.useCallback(
    async (listingId: string): Promise<ToggleResult> => {
      if (!userId) {
        return { ok: false, message: 'Connectez-vous pour enregistrer des favoris.' };
      }
      const wasFavourite = idsRef.current.includes(listingId);
      setIds((current) => (wasFavourite ? current.filter((id) => id !== listingId) : [listingId, ...current]));

      const { error } = wasFavourite
        ? await supabase.from('favourites').delete().eq('user_id', userId).eq('listing_id', listingId)
        : await supabase.from('favourites').insert({ user_id: userId, listing_id: listingId });

      if (error) {
        setIds((current) => (wasFavourite ? [listingId, ...current] : current.filter((id) => id !== listingId)));
        return { ok: false, message: "Le favori n'a pas pu être enregistré. Réessayez." };
      }
      return { ok: true };
    },
    [userId]
  );

  const value = React.useMemo<FavouritesContextValue>(
    () => ({
      ids,
      isFavourite: (listingId) => ids.includes(listingId),
      toggle,
      canUseFavourites: userId != null,
    }),
    [ids, toggle, userId]
  );

  return <FavouritesContext.Provider value={value}>{children}</FavouritesContext.Provider>;
}

function useFavourites(): FavouritesContextValue {
  const context = React.useContext(FavouritesContext);
  if (!context) {
    throw new Error('useFavourites must be used inside FavouritesProvider.');
  }
  return context;
}

export { FavouritesProvider, useFavourites };
