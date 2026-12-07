import type { SupplyAdapter } from "./types";
/** Adapters that exist in code. Empty on purpose: no external provider is implemented, so none can be switched on. The admin registry shows each candidate as "not started" or "awaiting credentials" until an adapter AND credentials AND passing sandbox tests exist.
 *  The "direct" route (properties listed by approved suppliers on this platform) is served by the database functions, not by an adapter. */
export const ADAPTERS: Record<string, SupplyAdapter> = {};
export const adapterFor = (key: string): SupplyAdapter | null => ADAPTERS[key] || null;
export const canGoLive = (key: string, hasCredentials: boolean) => !!ADAPTERS[key] && hasCredentials;
