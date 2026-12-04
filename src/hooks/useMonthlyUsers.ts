import {useEffect, useState} from 'react';
import {todaySL} from '../utils/storage';
import {useOnlineStatus} from './useOnlineStatus';

const CACHE_KEY = 'unyzero_monthly_users_v1';
const NAMESPACE = 'unyzero-schedules';

interface MonthlyCache {
  month: string;
  count: number;
  hitSent: boolean;
}

function readCache(month: string): MonthlyCache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MonthlyCache>;
    if (parsed.month === month && typeof parsed.count === 'number') {
      return {
        month,
        count: parsed.count,
        hitSent: Boolean(parsed.hitSent),
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCache(data: MonthlyCache) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

async function queryPublicCounter(
  month: string,
  shouldHit: boolean,
  signal: AbortSignal,
): Promise<number | null> {
  const action = shouldHit ? 'hit' : 'get';
  try {
    const res = await fetch(
      `https://abacus.jasoncameron.dev/${action}/${NAMESPACE}/${month}`,
      {signal, cache: 'no-store'},
    );
    if (res.ok) {
      const json = (await res.json()) as {value?: number};
      if (typeof json.value === 'number' && !isNaN(json.value)) {
        return json.value;
      }
    }
  } catch {
    // fallback to secondary public counter endpoint
  }

  try {
    const key = `unyzero_schedules_${month.replace('-', '_')}`;
    const res = await fetch(
      `https://countapi.mileshilliard.com/api/v1/${action}/${key}`,
      {signal, cache: 'no-store'},
    );
    if (res.ok) {
      const json = (await res.json()) as {value?: number | string};
      const val = Number(json.value);
      if (!isNaN(val) && val >= 0) return val;
    }
  } catch {
    // ignore offline/network errors
  }

  return null;
}

export function useMonthlyUsers(): number | null {
  const isOnline = useOnlineStatus();
  const currentMonth = todaySL().slice(0, 7);
  const [count, setCount] = useState<number | null>(
    () => readCache(currentMonth)?.count ?? null,
  );

  useEffect(() => {
    const cached = readCache(currentMonth);
    if (cached) {
      setCount(cached.count);
    }
    if (!isOnline) return;

    const controller = new AbortController();
    const shouldHit = !cached || !cached.hitSent;

    void queryPublicCounter(currentMonth, shouldHit, controller.signal).then(
      (val) => {
        if (controller.signal.aborted || val === null) return;
        setCount(val);
        writeCache({
          month: currentMonth,
          count: val,
          hitSent: true,
        });
      },
    );

    return () => controller.abort();
  }, [currentMonth, isOnline]);

  return count;
}
