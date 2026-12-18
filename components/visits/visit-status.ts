import type { VisitStatus } from '@/types/visit';

/** Colour family per status. The label always goes with the colour (never colour alone). */
const STATUS_TONE: Record<VisitStatus, { dot: string; badge: string; text: string }> = {
  pending: { dot: '#F59E0B', badge: 'bg-amber-500/15', text: 'text-amber-700 dark:text-amber-400' },
  reschedule_requested: { dot: '#F59E0B', badge: 'bg-amber-500/15', text: 'text-amber-700 dark:text-amber-400' },
  confirmed: { dot: '#22A57E', badge: 'bg-primary/15', text: 'text-primary' },
  completed: { dot: '#94A3B8', badge: 'bg-muted', text: 'text-muted-foreground' },
  no_show: { dot: '#94A3B8', badge: 'bg-muted', text: 'text-muted-foreground' },
  cancelled: { dot: '#EF4444', badge: 'bg-destructive/15', text: 'text-destructive' },
  rejected: { dot: '#EF4444', badge: 'bg-destructive/15', text: 'text-destructive' },
};

export { STATUS_TONE };
