import { prepareAnnouncementNotifications, runDueAnnouncements } from '../services/announcement.service.js';
import { logger } from '../utils/logger.js';

/**
 * Sends the notifications of announcements that have gone live: once at startup (to catch up on
 * anything missed while the server was asleep) and then every minute.
 */
export function startAnnouncementNotifier({ intervalMs = 60000, prepare = prepareAnnouncementNotifications, runDue = runDueAnnouncements } = {}) {
  let stopped = false;
  let prepared = false;
  let current = null;

  async function check() {
    try {
      if (!prepared) {
        await prepare(); // a failure here is tried again at the next check, and nothing is sent until it works
        prepared = true;
      }
      if (!stopped) await runDue({ shouldStop: () => stopped });
    } catch (err) {
      logger.error(`Announcement notification check failed: ${err.message}`);
    }
  }

  /** Starts a check, unless one is still running: then that one is returned instead. */
  function tick() {
    if (!stopped && !current) current = check().finally(() => { current = null; });
    return current ?? Promise.resolve();
  }

  const timer = setInterval(tick, intervalMs);
  tick();

  return {
    tick,
    /** Stops the timer and waits for a running check to finish. */
    async stop() {
      stopped = true;
      clearInterval(timer);
      await current;
    },
  };
}
