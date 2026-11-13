import { appendFile } from 'node:fs/promises';
import { buildModelCatalog, fetchModelsDev } from './model-catalog';

const { models, unlistedFamilies } = buildModelCatalog(await fetchModelsDev());

await Bun.write(
  new URL('../lib/ai/models.json', import.meta.url),
  `${JSON.stringify(models, null, 2)}\n`,
);

const lines = [
  'Models picked from [models.dev](https://models.dev):',
  '',
  ...Object.entries(models).map(([id, config]) => `- ${config.provider}: \`${id}\``),
];
if (unlistedFamilies.length > 0) {
  lines.push(
    '',
    'Model families not in `scripts/model-catalog.ts`. Add each to `MODEL_FAMILIES` or `IGNORED_FAMILIES`:',
    '',
    ...unlistedFamilies.map(
      ({ provider, family, modelId }) => `- ${provider}: \`${family}\` (newest: \`${modelId}\`)`,
    ),
  );
}
const summary = lines.join('\n');
console.log(summary);

for (const { provider, family } of unlistedFamilies) {
  console.log(`::warning::Unlisted model family ${provider}/${family}`);
}
if (process.env.GITHUB_OUTPUT) {
  await appendFile(
    process.env.GITHUB_OUTPUT,
    `summary<<EOF\n${summary}\nEOF\nunlisted=${unlistedFamilies.length > 0}\n`,
  );
}
