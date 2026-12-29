import { useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  getGetApiMobileRecommendedBypassAppsQueryKey,
  useGetApiMobileRecommendedBypassApps,
  usePutApiMobileRecommendedBypassApps,
} from "../api/orval/mobile/mobile";
import type { MobileResponsesRecommendedBypassAppsResponse } from "../api/orval/model";
import { errorMessage } from "../utils/errorMessage";

export const MAX_BYPASS_APPS = 500;

// ogmMutator unwraps ApiResponse.data at runtime; Orval types still use the Api* wrapper.
const namesOf = (data: unknown) =>
  (data as MobileResponsesRecommendedBypassAppsResponse | undefined)?.packageNames ?? [];

/** The server's recommended VPN bypass list. The API only replaces the whole list. */
export function useBypassApps() {
  const queryClient = useQueryClient();
  const query = useGetApiMobileRecommendedBypassApps();
  const mutation = usePutApiMobileRecommendedBypassApps();
  const packageNames = useMemo(() => namesOf(query.data), [query.data]);
  const set = useMemo(() => new Set(packageNames), [packageNames]);

  /** Applies the change to a freshly loaded list, so edits made elsewhere are not overwritten. */
  const save = async (change: (current: string[]) => string[], done: string) => {
    try {
      const fresh = await query.refetch();
      if (fresh.error) throw fresh.error;
      const next = change(namesOf(fresh.data));
      if (next.length > MAX_BYPASS_APPS) throw new Error(`The list holds at most ${MAX_BYPASS_APPS} apps.`);
      const saved = await mutation.mutateAsync({ data: { packageNames: next } });
      queryClient.setQueryData(getGetApiMobileRecommendedBypassAppsQueryKey(), saved);
      toast.success(done);
      return true;
    } catch (e) {
      toast.error(`Failed to save the VPN bypass list: ${errorMessage(e)}`);
      return false;
    }
  };

  return {
    packageNames,
    has: (packageName: string) => set.has(packageName),
    ready: query.isSuccess && !mutation.isPending,
    loading: query.isFetching || mutation.isPending,
    error: query.error,
    refetch: query.refetch,
    add: (names: string[]) =>
      save(
        (current) => [...new Set([...current, ...names])],
        names.length === 1 ? `${names[0]} added to VPN bypass` : "Apps added to VPN bypass",
      ),
    remove: (name: string) =>
      save((current) => current.filter((p) => p !== name), `${name} removed from VPN bypass`),
  };
}
