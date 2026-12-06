/** Filtert Archiv- und verwaiste Datensätze aus den Admin-To-Dos heraus. */
export function buildActiveTenantIds(tenants: { id: string; archived_at?: string | null }[]): Set<string> {
  return new Set(tenants.filter((t) => !t.archived_at).map((t) => t.id));
}

export function filterActiveLandings<T extends { tenant_id?: string | null; archived_at?: string | null }>(
  landings: T[],
  activeTenantIds: Set<string>,
): T[] {
  return landings.filter((l) => !l.archived_at && Boolean(l.tenant_id) && activeTenantIds.has(l.tenant_id!));
}

export function isProfileForActiveTenant(
  profile: { tenant_id?: string | null },
  activeTenantIds: Set<string>,
): boolean {
  return Boolean(profile.tenant_id) && activeTenantIds.has(profile.tenant_id!);
}