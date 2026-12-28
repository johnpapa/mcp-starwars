/**
 * Logs to stderr. The stdio transport uses stdout for protocol messages only,
 * so anything else written there (including console.log) corrupts the stream.
 */
export const logger = {
  info(message: string): void {
    console.error(message);
  },
  error(message: string, error?: unknown): void {
    console.error(`ERROR: ${message}`, ...(error === undefined ? [] : [error]));
  },
};
