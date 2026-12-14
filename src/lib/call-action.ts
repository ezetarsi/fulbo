import { unstable_isUnrecognizedActionError } from "next/navigation";

/** Llama una server action; si la pestaña quedó de un deploy anterior, recarga en vez de fallar callado. */
export async function callAction<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (unstable_isUnrecognizedActionError(err)) {
      window.location.reload();
      return new Promise<T>(() => {});
    }
    throw err;
  }
}
