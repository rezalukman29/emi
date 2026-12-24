import ax from '../service/axios';

// Reads every page of a paged list endpoint (the server caps a page at ~100 rows and may return fewer than asked).
// `strict` = throw instead: use it where a half-read list would show wrong numbers (late returns, item history).
// Stops at `maxPages` so a broken total can never loop forever. Errors → whatever was read so far.
export async function fetchAllPages<T = Record<string, unknown>>(url: string, params: Record<string, unknown>, maxPages = 50, strict = false): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const r = await ax.get(url, { params: { ...params, page } }).catch((error) => { if (strict) throw error; return null; });
    const box = r?.data?.data; const list = (box?.data ?? []) as T[];
    rows.push(...list);
    const pages = Number(box?.total_pages) || 1;
    if (!list.length || page >= pages) break;
  }
  return rows;
}
