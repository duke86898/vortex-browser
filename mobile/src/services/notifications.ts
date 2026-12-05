import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const CHANNEL = 'vortex-reminders';

export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Reminders',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.status === 'granted') return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.status === 'granted';
  } catch {
    return false;
  }
}

export async function rescheduleReminders(reminders: readonly { label: string; dueAt: number }[]): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const upcoming = reminders.filter((item) => item.dueAt - Date.now() > 1000);
    if (!upcoming.length) return;
    await ensureNotificationPermission();
    for (const item of upcoming) {
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Vortex', body: item.label, sound: true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(item.dueAt) },
      });
    }
  } catch {
    // Local commands still work if notifications are unavailable.
  }
}
