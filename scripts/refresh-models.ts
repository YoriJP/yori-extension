import { appendFile } from 'node:fs/promises';
import previous from '../lib/ai/models.json';
import type { ModelConfig } from '../lib/types';
import { buildModelCatalog, fetchModelsDev } from './model-catalog';

const source = await fetchModelsDev();
const models = buildModelCatalog(source, new Date(), previous as Record<string, ModelConfig>);

await Bun.write(
  new URL('../lib/ai/models.json', import.meta.url),
  `${JSON.stringify(models, null, 2)}\n`,
);

const summary = [
  'One model per price level, picked from [models.dev](https://models.dev). Prices are USD per million tokens, in / out.',
  '',
  ...Object.entries(models).map(([id, config]) => {
    const cost = source[config.provider]?.models[id]?.cost;
    return `- ${config.provider}: \`${id}\` ($${cost?.input} / $${cost?.output})`;
  }),
].join('\n');
console.log(summary);

if (process.env.GITHUB_OUTPUT) {
  await appendFile(process.env.GITHUB_OUTPUT, `summary<<EOF\n${summary}\nEOF\n`);
}
