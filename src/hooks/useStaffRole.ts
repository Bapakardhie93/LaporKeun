import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { isCurrentUserStaff } from '@/services/staffReports';

export function useStaffRole() {
  const { session } = useAuth();
  const [staff, setStaff] = useState(false);
  const [checkedUserId, setCheckedUserId] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    if (!session) return () => {
      active = false;
    };
    void isCurrentUserStaff().then((result) => {
      if (!active) return;
      setStaff(result);
      setCheckedUserId(session.user.id);
    });
    return () => {
      active = false;
    };
  }, [session]);
  const loading = Boolean(session && checkedUserId !== session.user.id);
  return { staff: loading ? false : staff, loading };
}
