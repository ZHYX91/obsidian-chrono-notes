interface SettingsStorageQueue {
  tail: Promise<unknown>;
}

const SETTINGS_STORAGE_QUEUE = Symbol.for("chrono-notes.settings-storage-queue");

/** Keep accepted writes ahead of the next runtime's load, even after module reload. */
export function runSettingsStorageTask<T>(host: object, task: () => Promise<T>): Promise<T> {
  const owner = host as Record<symbol, SettingsStorageQueue | undefined>;
  const queue = owner[SETTINGS_STORAGE_QUEUE] ??= { tail: Promise.resolve() };
  const operation = queue.tail.then(task);
  queue.tail = operation.catch(() => undefined);
  return operation;
}
