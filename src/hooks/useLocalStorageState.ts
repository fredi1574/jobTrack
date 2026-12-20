"use client";

import { useCallback, useEffect, useState } from "react";

export function useLocalStorageState<T extends string>(
  key: string,
  initialValue: T,
  allowedValues?: readonly T[],
): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(initialValue);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (
        saved !== null &&
        (!allowedValues || allowedValues.includes(saved as T))
      ) {
        setValue(saved as T);
      }
    } catch {
      // Ignore storage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const setPersistedValue = useCallback(
    (next: T) => {
      setValue(next);
      try {
        window.localStorage.setItem(key, next);
      } catch {
        // Ignore storage errors
      }
    },
    [key],
  );

  return [value, setPersistedValue];
}
