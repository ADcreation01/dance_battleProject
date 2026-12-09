"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * False in the server-rendered page, true once React is running. Forms that React handles must not
 * be submittable before then, or the browser sends what was typed as part of the address.
 */
export const useHydrated = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
