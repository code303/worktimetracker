// Local notifications with expo-notifications (ADR-0010): no push service, works offline.

import * as Notifications from 'expo-notifications';
import type { Notifier } from './schedule';

export const REMINDER_CATEGORY = 'forgot-stop';
export const ACTION_STOP = 'stop';
export const ACTION_CHOOSE_END = 'choose-end';
const CHANNEL = 'reminders';

export interface ReminderData {
  entryId: string;
  remindAt: string;
}

/** Channel, action buttons and permission; returns whether notifications are allowed. */
export async function setupNotifications(): Promise<boolean> {
  Notifications.setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
  });
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Erinnerungen',
    importance: Notifications.AndroidImportance.HIGH,
  });
  await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY, [
    {
      identifier: ACTION_STOP,
      buttonTitle: 'Jetzt stoppen',
      options: { opensAppToForeground: true },
    },
    {
      identifier: ACTION_CHOOSE_END,
      buttonTitle: 'Endzeit wählen',
      options: { opensAppToForeground: true },
    },
  ]);
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export const expoNotifier: Notifier = {
  cancelAll: () => Notifications.cancelAllScheduledNotificationsAsync(),
  schedule: async (at, entryId) => {
    const data: ReminderData = { entryId, remindAt: at };
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Eintrag läuft noch',
        body: 'Du hast vergessen zu stoppen.',
        categoryIdentifier: REMINDER_CATEGORY,
        data: { ...data },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(at),
        channelId: CHANNEL,
      },
    });
  },
};
