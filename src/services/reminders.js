import * as Notifications from 'expo-notifications';

const REMINDER_TYPE = 'daily-reading-reminder';

export async function scheduleReadingReminder(hour, minute) {
  await Notifications.setNotificationChannelAsync('reading-reminders', {
    name: 'Reading reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Notification permission was not granted.');
  }

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.content.data?.type === REMINDER_TYPE)
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier))
  );

  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'A moment in Scripture',
      body: 'Your reading plan is ready when you are.',
      data: { type: REMINDER_TYPE },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: 'reading-reminders',
    },
  });
}

export async function cancelReadingReminder() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.content.data?.type === REMINDER_TYPE)
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier))
  );
}
