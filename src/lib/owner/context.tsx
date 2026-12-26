"use client";

/**
 * Holds the signed-in owner's data for all owner screens.
 * Screens call run(fn) for every change: it writes to Supabase, then reloads,
 * so what's on screen always matches the database.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { loadOwnerData } from "./actions";
import type { OwnerData } from "./types";

type Ctx = {
  data: OwnerData | null;
  loading: boolean;
  error: string;
  sb: SupabaseClient;
  refresh: () => Promise<void>;
  /** Runs a change, then reloads. Rethrows so forms can show the error. */
  run: <T>(fn: (sb: SupabaseClient) => Promise<T>) => Promise<T>;
};

const OwnerContext = createContext<Ctx | null>(null);

export function OwnerDataProvider({ children }: { children: ReactNode }) {
  const sb = useMemo(() => createClient(), []);
  const [data, setData] = useState<OwnerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++loadId.current;
    try {
      const next = await loadOwnerData(sb);
      if (id !== loadId.current) return; // A newer load started; keep its result.
      if (!next) {
        window.location.assign("/login");
        return;
      }
      setData(next);
      setError("");
    } catch (e) {
      if (id === loadId.current) setError((e as Error).message);
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }, [sb]);

  useEffect(() => {
    void refresh();
    // Coming back from WhatsApp or another tab: pick up tenants' new "I've paid" claims.
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  const run = useCallback(
    async <T,>(fn: (sb: SupabaseClient) => Promise<T>) => {
      try {
        return await fn(sb);
      } finally {
        await refresh();
      }
    },
    [sb, refresh],
  );

  return (
    <OwnerContext.Provider value={{ data, loading, error, sb, refresh, run }}>
      {children}
    </OwnerContext.Provider>
  );
}

export function useOwnerContext(): Ctx {
  const ctx = useContext(OwnerContext);
  if (!ctx) throw new Error("useOwnerContext needs OwnerDataProvider");
  return ctx;
}

/** For screens inside the shell, which only renders them once data has loaded. */
export function useOwner() {
  const ctx = useOwnerContext();
  if (!ctx.data) throw new Error("Owner data not loaded");
  return { ...ctx, data: ctx.data };
}
