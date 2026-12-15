import { z } from 'zod';
import { type ModelCatalog, bundledCatalog, readSavedCatalog, saveCatalog } from './catalog';

// The refresh-models workflow publishes to the `models` branch after testing every new model. Installed copies keep
// reading v1, so a format they can't parse needs a new folder.
export const MODEL_CATALOG_URL =
  'https://raw.githubusercontent.com/YoriJP/yori-extension/models/v1/models.json';

const CHECK_INTERVAL_MS = 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 10_000;

const catalogSchema = z
  .record(
    z.string().min(1),
    z.object({
      name: z.string().min(1),
      provider: z.string().min(1),
      price: z.number().positive().optional(),
      thinking: z
        .object({ type: z.enum(['thinkingBudget', 'thinkingLevel', 'reasoningEffort']) })
        .catchall(z.union([z.string(), z.number()]))
        .optional(),
      replaces: z.record(z.string(), z.number()).optional(),
    }),
  )
  // A provider without models would turn its model picker into a text field.
  .refine((models) => {
    const providers = new Set(Object.values(models).map((config) => config.provider));
    return Object.values(bundledCatalog).every((config) => providers.has(config.provider));
  }, 'A provider has no models');

export function parseModelCatalog(value: unknown): ModelCatalog {
  return catalogSchema.parse(value);
}

let pending: Promise<void> | null = null;

/** Gets the published model list, at most once an hour. If that fails, the last good list stays. */
export function updateModelCatalog(): Promise<void> {
  pending ??= checkForUpdate().finally(() => {
    pending = null;
  });
  return pending;
}

async function checkForUpdate(): Promise<void> {
  const saved = await readSavedCatalog();
  if (saved && Date.now() - saved.checkedAt < CHECK_INTERVAL_MS) return;

  let models = saved?.models;
  try {
    const response = await fetch(MODEL_CATALOG_URL, {
      credentials: 'omit',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    models = parseModelCatalog(await response.json());
  } catch (err) {
    console.warn('[Yori] Failed to update the model list:', err);
  }
  await saveCatalog(models);
}
