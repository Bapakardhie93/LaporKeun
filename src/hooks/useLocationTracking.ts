import { useCallback, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import type { Coordinate } from '@/types/report';
import { getAdaptiveDistanceInterval } from '@/utils/location';
import { isValidCoordinate } from '@/utils/distance';
export { getAdaptiveDistanceInterval } from '@/utils/location';
export type PermissionState = 'unknown' | 'granted' | 'denied';
export type ServiceState = 'unknown' | 'enabled' | 'disabled';
type TrackingState = {
  coordinate: Coordinate | null;
  loading: boolean;
  error: string | null;
  permission: PermissionState;
  canAskAgain: boolean;
  services: ServiceState;
  tracking: boolean;
};
async function withTimeout<T>(operation: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error(
                'Lokasi terlalu lama dibaca. Coba di area terbuka atau isi koordinat manual.',
              ),
            ),
          20000,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
export function useLocationTracking() {
  const [state, setState] = useState<TrackingState>({
    coordinate: null,
    loading: true,
    error: null,
    permission: 'unknown',
    canAskAgain: true,
    services: 'unknown',
    tracking: false,
  });
  const focused = useRef(false);
  const version = useRef(0);
  const inFlight = useRef(false);
  const subscription = useRef<Location.LocationSubscription | null>(null);
  const stopTracking = useCallback(() => {
    version.current += 1;
    inFlight.current = false;
    subscription.current?.remove();
    subscription.current = null;
    setState((s) => ({ ...s, tracking: false, loading: false }));
  }, []);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      const inspect = async () => {
        const request = version.current;
        try {
          const [permission, enabled] = await Promise.all([
            Location.getForegroundPermissionsAsync(),
            Location.hasServicesEnabledAsync(),
          ]);
          if (!focused.current || request !== version.current) return;
          setState((s) => ({
            ...s,
            loading: false,
            permission: permission.granted
              ? 'granted'
              : permission.status === 'denied'
                ? 'denied'
                : 'unknown',
            canAskAgain: permission.canAskAgain,
            services: enabled ? 'enabled' : 'disabled',
            coordinate: permission.granted && enabled ? s.coordinate : null,
            error: !enabled
              ? 'GPS sedang nonaktif. Aktifkan layanan lokasi atau isi koordinat manual.'
              : permission.status === 'denied'
                ? 'Izin lokasi belum diberikan. Anda tetap dapat mengisi koordinat manual.'
                : null,
          }));
        } catch {
          if (focused.current && request === version.current)
            setState((s) => ({
              ...s,
              loading: false,
              error: 'Status lokasi belum dapat diperiksa. Coba lagi.',
            }));
        }
      };
      void inspect();
      const listener = AppState.addEventListener('change', (next) => {
        if (next === 'background') stopTracking();
        if (next === 'active') void inspect();
      });
      return () => {
        focused.current = false;
        listener.remove();
        stopTracking();
      };
    }, [stopTracking]),
  );
  const startTracking = useCallback(async (): Promise<Coordinate | null> => {
    if (!focused.current || inFlight.current) return null;
    subscription.current?.remove();
    subscription.current = null;
    const request = ++version.current;
    const active = () => focused.current && request === version.current;
    inFlight.current = true;
    setState((s) => ({ ...s, loading: true, tracking: false, error: null }));
    let coordinate: Coordinate | null = null;
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (!active()) return null;
      if (!permission.granted && permission.canAskAgain)
        permission = await Location.requestForegroundPermissionsAsync();
      if (!active()) return null;
      setState((s) => ({
        ...s,
        permission: permission.granted ? 'granted' : 'denied',
        canAskAgain: permission.canAskAgain,
      }));
      if (!permission.granted) {
        setState((s) => ({ ...s, coordinate: null }));
        throw new Error(
          'Izin lokasi ditolak. Buka pengaturan atau isi koordinat secara manual.',
        );
      }
      const enabled = await Location.hasServicesEnabledAsync();
      if (!active()) return null;
      setState((s) => ({ ...s, services: enabled ? 'enabled' : 'disabled' }));
      if (!enabled)
        throw new Error(
          'GPS sedang nonaktif. Aktifkan layanan lokasi dan coba lagi.',
        );
      const position = await withTimeout(
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }),
      );
      if (!active()) return null;
      coordinate = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      if (!isValidCoordinate(coordinate)) {
        coordinate = null;
        throw new Error('Koordinat GPS tidak valid. Silakan coba lagi.');
      }
      setState((s) => ({ ...s, coordinate }));
      const precise =
        Platform.OS === 'ios'
          ? permission.ios?.accuracy !== 'reduced'
          : permission.android?.accuracy !== 'coarse';
      const watcher = Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: getAdaptiveDistanceInterval(Platform.OS, precise),
          ...(Platform.OS === 'android' ? { timeInterval: 10000 } : {}),
        },
        (position) => {
          const point = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          if (active() && isValidCoordinate(point))
            setState((s) => ({ ...s, coordinate: point, error: null }));
        },
        () => {
          if (!active()) return;
          stopTracking();
          setState((s) => ({
            ...s,
            error:
              'Pembaruan GPS terhenti. Tekan gunakan lokasi untuk mencoba lagi.',
          }));
        },
      ).then((next) => {
        if (!active()) next.remove();
        return next;
      });
      const next = await withTimeout(watcher);
      if (!active()) {
        next.remove();
        return null;
      }
      subscription.current = next;
      setState((s) => ({ ...s, tracking: true }));
      return coordinate;
    } catch (error) {
      if (active()) {
        setState((s) => ({
          ...s,
          error:
            error instanceof Error
              ? error.message
              : 'Lokasi belum berhasil dibaca. Coba lagi.',
          tracking: false,
          loading: false,
        }));
        inFlight.current = false;
        version.current += 1;
        return coordinate;
      }
      return null;
    } finally {
      if (active()) {
        inFlight.current = false;
        setState((s) => ({ ...s, loading: false }));
      }
    }
  }, [stopTracking]);
  const openLocationSettings = useCallback(async () => {
    try {
      if (Platform.OS === 'web') {
        setState((s) => ({
          ...s,
          error:
            'Buka pengaturan izin situs di browser dan izinkan lokasi, lalu coba lagi.',
        }));
        return;
      }
      await Linking.openSettings();
    } catch {
      setState((s) => ({
        ...s,
        error:
          'Buka Pengaturan perangkat secara manual untuk mengaktifkan izin lokasi.',
      }));
    }
  }, []);
  return { ...state, startTracking, stopTracking, openLocationSettings };
}
