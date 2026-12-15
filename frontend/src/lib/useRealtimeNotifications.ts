import { useQuery } from '@tanstack/react-query';
import { notificationAPI } from './api';

// Busora JWTs authorize the API, not direct Firebase subscriptions.
export function useRealtimeNotifications(userType: 'admin' | 'user' | 'driver' | 'officer', userId: string) {
  const { data } = useQuery({
    queryKey: ['notifications', userType, userId],
    queryFn: () => notificationAPI.getNotifications(userType, userId),
    enabled: Boolean(userType && userId),
    refetchInterval: 15000,
    gcTime: 0,
  });
  return data ?? [];
}
