let dataVersion = 0;
const listeners = new Set<() => void>();

/**
 * Call after a mutation that changes wallet or money data so screens can
 * refresh when they are focused again.
 */
export function markDataChanged() {
  dataVersion += 1;
  for (const listener of listeners) {
    listener();
  }
}

export function getDataVersion() {
  return dataVersion;
}

export function subscribeToDataChanges(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
