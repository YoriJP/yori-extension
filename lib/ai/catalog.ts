import { storage } from '@wxt-dev/storage';
import type { ModelConfig } from '../types';
import bundledModels from './models.json';

export type ModelCatalog = Record<string, ModelConfig>;

interface SavedCatalog {
  checkedAt: number;
  /** The Yori version that saved it. A new version starts over from the list it ships with. */
  version: string;
  /** JSON, because Chrome's storage sorts object keys and the order sets the default model. */
  models?: string;
}

export const MODEL_CATALOG_KEY = 'local:modelCatalog';

export const bundledCatalog = bundledModels as ModelCatalog;
let current = bundledCatalog;

/** The published model list as of the last settings read, or the one this build ships with. */
export function getModelCatalog(): ModelCatalog {
  return current;
}

export async function readSavedCatalog(): Promise<{
  checkedAt: number;
  models?: ModelCatalog;
} | null> {
  const saved = await storage.getItem<SavedCatalog>(MODEL_CATALOG_KEY);
  if (saved?.version !== browser.runtime.getManifest().version) return null;
  return { checkedAt: saved.checkedAt, models: saved.models && JSON.parse(saved.models) };
}

export async function saveCatalog(models: ModelCatalog | undefined): Promise<void> {
  await storage.setItem<SavedCatalog>(MODEL_CATALOG_KEY, {
    checkedAt: Date.now(),
    version: browser.runtime.getManifest().version,
    models: models && JSON.stringify(models),
  });
}

export async function loadModelCatalog(): Promise<void> {
  current = (await readSavedCatalog())?.models ?? bundledCatalog;
}
