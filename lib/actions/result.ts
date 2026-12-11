// What a server action sends back. Never throws to the screen: a failure is a message that says
// what to do next (project rule: errors say what to do next).

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; message: string };

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (message: string): ActionResult<never> => ({ ok: false, message });

const FALLBACK = "Something went wrong on our side. Try again in a moment.";

/** For a form that never reached the database. */
export const NO_CONNECTION = "Could not send. Check your connection and try again.";

/**
 * Turns a database error into something to show. The SQL functions raise plain-English messages
 * for the problems a person can fix (codes P0001, P0002 and 42501 from inside a function); those
 * pass through. Anything else, such as a constraint or connection error, is not for the screen.
 */
export function fromDbError(error: { code?: string; message: string }): ActionResult<never> {
  const { code = "", message } = error;
  if (code === "42501" && /^(permission denied|new row violates)/i.test(message)) {
    return fail("You do not have access to do this. Log in with the right account and try again.");
  }
  if (code === "P0001" || code === "P0002" || code === "42501") return fail(message);
  return fail(FALLBACK);
}
