type Entry = Readonly<{ revision: number; attemptId: string; action: string }>;

/** The harness owns the reader. The application receives only the commit function. */
export function syntheticCounter() {
  const entries: Entry[] = [];
  return {
    commit(attemptId: string, action: string): void {
      entries.push(Object.freeze({ revision: entries.length + 1, attemptId, action }));
    },
    revision(): number {
      return entries.length;
    },
    effectsSince(revision: number): Entry[] {
      return entries.slice(revision);
    },
  };
}
