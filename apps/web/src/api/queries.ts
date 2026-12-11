// Queries per resource. After any change all queries reload: one user, little data, always consistent.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Category, IsoDate } from '@wtt/shared';
import { useApi } from './context';

export const useMe = () => {
  const api = useApi();
  return useQuery({ queryKey: ['me'], queryFn: () => api.me(), retry: false });
};

export const useEntries = (from: IsoDate, to: IsoDate) => {
  const api = useApi();
  return useQuery({ queryKey: ['entries', from, to], queryFn: () => api.entries(from, to) });
};

export const useRunning = () => {
  const api = useApi();
  return useQuery({ queryKey: ['running'], queryFn: () => api.running() });
};

export const useRecent = (category: Category | null) => {
  const api = useApi();
  return useQuery({
    queryKey: ['recent', category],
    queryFn: () => api.recent(category as Category),
    enabled: category !== null,
  });
};

export const useAbsences = (from: IsoDate, to: IsoDate) => {
  const api = useApi();
  return useQuery({ queryKey: ['absences', from, to], queryFn: () => api.absences(from, to) });
};

export const useTargetHours = () => {
  const api = useApi();
  return useQuery({ queryKey: ['target-hours'], queryFn: () => api.targetHours() });
};

export const useSettings = () => {
  const api = useApi();
  return useQuery({ queryKey: ['settings'], queryFn: () => api.settings() });
};

export const useReport = (from: IsoDate, to: IsoDate) => {
  const api = useApi();
  return useQuery({ queryKey: ['report', from, to], queryFn: () => api.report(from, to) });
};

export const useAccount = () => {
  const api = useApi();
  return useQuery({ queryKey: ['account'], queryFn: () => api.account() });
};

/** A mutation that reloads all data afterwards. */
export function useChange<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries() });
}
