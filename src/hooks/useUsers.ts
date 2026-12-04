import { useCallback, useEffect, useMemo, useState } from 'react';
import { usersApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { User } from '../types';

// Everyone can assign tickets to anybody, so every signed-in user can list all users
export const useUsers = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await usersApi.list());
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const byId = useMemo(() => {
    const map = new Map<number, User>(users.map((u) => [u.id, u]));
    if (user) map.set(user.id, user);
    return map;
  }, [users, user]);

  const nameOf = useCallback(
    (id: number | null | undefined) => {
      if (id === null || id === undefined) return '—';
      if (id === user?.id) return `${user.name} (you)`;
      return byId.get(id)?.name ?? `User #${id}`;
    },
    [byId, user]
  );

  return { users, byId, nameOf, loading, reload, setUsers };
};
