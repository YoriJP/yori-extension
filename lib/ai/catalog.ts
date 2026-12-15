import { storage } from '@wxt-dev/storage';
import type { ModelConfig } from '../types';
import bundledModels from './models.json';

export type ModelCatalog = Record<string, ModelConfig>;

interface SavedCatalog {
  checkedAt: number;
  /** The Yori version that saved it. A new version starts over from the list it ships with. */
  version: string;
  models?: ModelCatalog;
}

export const MODEL_CATALOG_KEY = 'local:modelCatalog';

export const bundledCatalog = bundledModels as ModelCatalog;
let current = bundledCatalog;

/** The published model list as of the last settings read, or the one this build ships with. */
export function getModelCatalog(): ModelCatalog {
  return current;
}

export async function readSavedCatalog(): Promise<SavedCatalog | null> {
  const saved = await storage.getItem<SavedCatalog>(MODEL_CATALOG_KEY);
  return saved?.version === browser.runtime.getManifest().version ? saved : null;
}

export async function saveCatalog(models: ModelCatalog | undefined): Promise<void> {
  await storage.setItem<SavedCatalog>(MODEL_CATALOG_KEY, {
    checkedAt: Date.now(),
    version: browser.runtime.getManifest().version,
    models,
  });
}

export async function loadModelCatalog(): Promise<void> {
  current = (await readSavedCatalog())?.models ?? bundledCatalog;
}
