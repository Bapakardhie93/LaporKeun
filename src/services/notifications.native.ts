import Constants from 'expo-constants';
import * as Device from 'expo-device';
import {
  addNotificationResponseReceivedListener,
  AndroidImportance,
  clearLastNotificationResponse as clearNotificationResponse,
  getExpoPushTokenAsync,
  getLastNotificationResponse,
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type NotificationResponse,
} from 'expo-notifications';
import { Platform } from 'react-native';

setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function projectId() {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId
  );
}

export async function registerForPushNotificationsAsync() {
  if (!Device.isDevice) return null;
  if (Platform.OS === 'android') {
    await setNotificationChannelAsync('status-updates', {
      name: 'Pembaruan laporan',
      importance: AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#123F30',
    });
  }
  const current = await getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') {
    status = (await requestPermissionsAsync()).status;
  }
  if (status !== 'granted') return null;
  const id = projectId();
  if (!id) throw new Error('EAS project ID belum dikonfigurasi untuk push notification.');
  return (await getExpoPushTokenAsync({ projectId: id })).data;
}

function urlFromResponse(response: NotificationResponse) {
  const data = response.notification.request.content.data;
  if (!data || typeof data !== 'object') return null;
  const url = (data as { url?: unknown }).url;
  return typeof url === 'string' ? url : null;
}

export function getInitialNotificationUrl() {
  const response = getLastNotificationResponse();
  return response ? urlFromResponse(response) : null;
}

export function addNotificationResponseListener(
  listener: (url: string) => void,
) {
  return addNotificationResponseReceivedListener((response) => {
    const url = urlFromResponse(response);
    if (url) listener(url);
  });
}

export function clearLastNotificationResponse() {
  clearNotificationResponse();
}
