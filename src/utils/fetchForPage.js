// For page loaders. Retries once, and reports a page as missing only when the
// API itself answers 404: any other failure is "unavailable" (503, try again
// later), so a short API outage never tells Google a live page is gone.
export async function fetchForPage(url) {
  let res = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await fetch(url);
      if (res.ok) return { body: await res.json() };
      if (res.status === 404) return { missing: true };
    } catch {
      res = null;
    }
  }
  return { unavailable: true };
}

export const UNAVAILABLE = { status: 503, headers: { "Retry-After": "120" } };
