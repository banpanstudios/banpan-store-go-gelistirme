import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { adminSettings } from '@/lib/db/schema'
import { DEFAULT_STORE_RUNTIME, normalizeStoreStyle, type StoreRuntime } from '@/lib/store-style'

export async function getStoreRuntime(): Promise<StoreRuntime> {
  try {
    const [row] = await db.select({
      storeStyle: adminSettings.storeStyle,
      storeStyleUpdatedAt: adminSettings.storeStyleUpdatedAt,
      transitionDurationMs: adminSettings.transitionDurationMs,
      launchDurationMs: adminSettings.launchDurationMs,
    }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)
    if (!row) return DEFAULT_STORE_RUNTIME
    return {
      style: normalizeStoreStyle(row.storeStyle),
      revision: row.storeStyleUpdatedAt.toISOString(),
      transitionDurationMs: row.transitionDurationMs,
      launchDurationMs: row.launchDurationMs,
    }
  } catch {
    return DEFAULT_STORE_RUNTIME
  }
}
