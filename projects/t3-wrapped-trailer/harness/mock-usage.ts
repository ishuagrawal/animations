import { MACHINES, MERGED_USAGE } from "./data";
const view = {
  merged: MERGED_USAGE,
  environments: MACHINES.map(({ id, label }) => ({
    environmentId: id,
    label,
    isPending: false,
    canReadDiagnostics: true,
    accessRequests: [],
    isConnected: true,
    error: null,
    summary: { sources: [], accessRequests: [] },
  })),
  isPending: false,
};
export const useUsage = () => view;
export const prefetchUsage = () => () => {};
