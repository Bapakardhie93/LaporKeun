export async function registerForPushNotificationsAsync() {
  return null;
}

export function getInitialNotificationUrl() {
  return null;
}

export function addNotificationResponseListener(
  _listener: (url: string) => void,
) {
  return { remove() {} };
}

export function clearLastNotificationResponse() {}
