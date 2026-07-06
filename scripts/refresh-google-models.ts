import models from '../lib/ai/models.json';
import { fetchGoogleModelCatalog } from './google-models';

const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? '';
const catalog = await fetchGoogleModelCatalog(apiKey);
const nonGoogleModels = Object.fromEntries(
  Object.entries(models).filter(([_, config]) => config.provider !== 'google'),
);

await Bun.write(
  new URL('../lib/ai/models.json', import.meta.url),
  `${JSON.stringify({ ...catalog.models, ...nonGoogleModels }, null, 2)}\n`,
);

console.log(`Updated ${catalog.modelIds.length} Google models: ${catalog.modelIds.join(', ')}`);
