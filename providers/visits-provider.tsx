import { syncVisitReminders } from '@/lib/visit-reminders';
import { fetchVisits, needsMyAction, type VisitSummary } from '@/lib/visits';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/providers/session-provider';
import * as React from 'react';
import { AppState } from 'react-native';

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

type VisitsContextValue = {
  visits: VisitSummary[];
  status: LoadStatus;
  error: string | null;
  hasLoadedOnce: boolean;
  /** Requests and proposals waiting for the signed-in user: badge on the Visites tab. */
  actionCount: number;
  userId: string | null;
  refresh: () => Promise<void>;
};

const VisitsContext = React.createContext<VisitsContextValue | null>(null);

/**
 * Shared list of the user's visits (as tenant and as owner).
 * Realtime: any change made by the other person refreshes the list; reminders follow.
 */
function VisitsProvider({ children }: { children: React.ReactNode }) {
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const [visits, setVisits] = React.useState<VisitSummary[]>([]);
  const [status, setStatus] = React.useState<LoadStatus>('idle');
  const [error, setError] = React.useState<string | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = React.useState(false);
  const inFlight = React.useRef<Promise<void> | null>(null);

  const refresh = React.useCallback(async () => {
    if (!userId) return;
    // Several events at once (realtime + focus): one request is enough.
    if (inFlight.current) return inFlight.current;
    inFlight.current = (async () => {
      setStatus((current) => (current === 'ready' ? current : 'loading'));
      const result = await fetchVisits();
      if (result.ok) {
        setVisits(result.data);
        setStatus('ready');
        setError(null);
        setHasLoadedOnce(true);
        syncVisitReminders(result.data);
      } else {
        setStatus((current) => (current === 'ready' ? current : 'error'));
        setError(result.message);
      }
      inFlight.current = null;
    })();
    return inFlight.current;
  }, [userId]);

  React.useEffect(() => {
    setVisits([]);
    setHasLoadedOnce(false);
    setStatus('idle');
    setError(null);
    if (userId) refresh();
  }, [userId, refresh]);

  React.useEffect(() => {
    if (!userId) return;
    let wasSubscribed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const channel = supabase
      .channel(`visits:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visits' }, () => {
        // A single action can touch several rows: refresh once, shortly after.
        if (timer) clearTimeout(timer);
        timer = setTimeout(refresh, 250);
      })
      .subscribe((state) => {
        if (state === 'SUBSCRIBED') {
          if (wasSubscribed) refresh();
          wasSubscribed = true;
        }
      });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      if (timer) clearTimeout(timer);
      appState.remove();
      supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  const actionCount = React.useMemo(
    () => (userId ? visits.filter((visit) => needsMyAction(visit, userId)).length : 0),
    [visits, userId]
  );

  const value = React.useMemo(
    () => ({ visits, status, error, hasLoadedOnce, actionCount, userId, refresh }),
    [visits, status, error, hasLoadedOnce, actionCount, userId, refresh]
  );
  return <VisitsContext.Provider value={value}>{children}</VisitsContext.Provider>;
}

function useVisits(): VisitsContextValue {
  const context = React.useContext(VisitsContext);
  if (!context) throw new Error('useVisits must be used inside VisitsProvider.');
  return context;
}

export { VisitsProvider, useVisits };
