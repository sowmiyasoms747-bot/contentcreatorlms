/** Generate the next ID for a prefix from existing records, never duplicating. e.g. nextId('CRS', ids, 4) -> CRS-0007 */
export function nextId(prefix: string, existing: string[], width = 4): string {
  let max = 0;
  const re = new RegExp(`^${prefix.replace(/[-]/g, '\\-')}-(\\d+)$`);
  for (const id of existing) {
    const m = re.exec(id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  let n = max + 1;
  let id = `${prefix}-${String(n).padStart(width, '0')}`;
  const set = new Set(existing);
  while (set.has(id)) {
    n += 1;
    id = `${prefix}-${String(n).padStart(width, '0')}`;
  }
  return id;
}

let local = 0;
/** Short local id for nested rows (options, pairs). Not a domain id. */
export function uid(prefix = 'x'): string {
  local += 1;
  return `${prefix}-${Date.now().toString(36)}-${local.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
