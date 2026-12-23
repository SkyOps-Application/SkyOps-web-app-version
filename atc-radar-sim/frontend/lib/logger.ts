/**
 * Debug logger for the browser.
 * Prints only in development, so production users don't see internal debug output.
 */

const isDev = process.env.NODE_ENV !== 'production';

export const logger = {
  debug: (...args: unknown[]) => {
    if (isDev) console.log(...args);
  },
};
