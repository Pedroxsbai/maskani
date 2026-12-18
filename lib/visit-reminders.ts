import { dateTimeLabel } from '@/lib/visit-time';
import type { VisitSummary } from '@/lib/visits';
import { Platform } from 'react-native';

/**
 * Local reminders 24 h and 1 h before each confirmed visit, scheduled on the phone itself
 * (no server, works in Expo Go). Every sync first removes MASKANI's old visit reminders and
 * schedules them again from the current list: a cancelled or moved visit never keeps a reminder.
 */
const KIND = 'visit-reminder';
const OFFSETS = [
  { minutes: 24 * 60, title: 'Visite demain' },
  { minutes: 60, title: 'Visite dans 1 heure' },
];

type NotificationsModule = typeof import('expo-notifications');
let modulePromise: Promise<NotificationsModule | null> | null = null;

/** Loaded on first use, so a missing native module can never break the app. */
function loadNotifications(): Promise<NotificationsModule | null> {
  modulePromise ??= import('expo-notifications')
    .then((Notifications) => {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: false,
          shouldSetBadge: false,
        }),
      });
      return Notifications;
    })
    .catch(() => null);
  return modulePromise;
}

let asked = false;

async function syncVisitReminders(visits: VisitSummary[]): Promise<void> {
  const upcoming = visits.filter((visit) => visit.status === 'confirmed' && new Date(visit.startsAt).getTime() > Date.now());
  const Notifications = await loadNotifications();
  if (!Notifications) return;
  try {
    let permission = await Notifications.getPermissionsAsync();
    // Ask once, only when there is a confirmed visit to remind.
    if (!permission.granted && upcoming.length > 0 && !asked && permission.canAskAgain) {
      asked = true;
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted) return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('visits', {
        name: 'Rappels de visite',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((item) => item.content.data?.kind === KIND)
        .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier))
    );

    for (const visit of upcoming) {
      for (const offset of OFFSETS) {
        const date = new Date(new Date(visit.startsAt).getTime() - offset.minutes * 60_000);
        if (date.getTime() <= Date.now() + 60_000) continue;
        await Notifications.scheduleNotificationAsync({
          content: {
            title: offset.title,
            body: `${visit.listingTitle ?? 'Visite'} · ${dateTimeLabel(visit.startsAt)}`,
            data: { kind: KIND, visitId: visit.id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date,
            ...(Platform.OS === 'android' ? { channelId: 'visits' } : {}),
          },
        });
      }
    }
  } catch {
    // Reminders are a convenience: never block the visits screen because of them.
  }
}

export { syncVisitReminders };
