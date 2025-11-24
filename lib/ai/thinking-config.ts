export type ThinkingLevel = 'default' | 'off' | 'low' | 'high';

type ThinkingType = 'thinkingLevel' | 'thinkingBudget' | 'reasoningEffort';

interface ModelThinkingConfig {
  type: ThinkingType;
  levels: ('off' | 'low' | 'high')[];
  values: Record<string, string | number>;
}

export const THINKING_CONFIG: Record<string, ModelThinkingConfig> = {
  'gemini-3': {
    type: 'thinkingLevel',
    levels: ['low', 'high'],
    values: { low: 'low', high: 'high' },
  },
  'gemini-2.5': {
    type: 'thinkingBudget',
    levels: ['off', 'low', 'high'],
    values: { off: 0, low: 1024, high: -1 },
  },
  'gpt-5.1': {
    type: 'reasoningEffort',
    levels: ['off', 'low', 'high'],
    values: { off: 'none', low: 'low', high: 'high' },
  },
  'gpt-5': {
    type: 'reasoningEffort',
    levels: ['low', 'high'],
    values: { low: 'low', high: 'high' },
  },
};

export function getThinkingConfig(modelId: string): ModelThinkingConfig | null {
  const sortedPrefixes = Object.keys(THINKING_CONFIG).sort((a, b) => b.length - a.length);

  for (const prefix of sortedPrefixes) {
    if (modelId.startsWith(prefix)) {
      return THINKING_CONFIG[prefix];
    }
  }
  return null;
}

export function buildThinkingOptions(
  provider: 'google' | 'openai',
  modelId: string,
  level: ThinkingLevel
): object | undefined {
  if (level === 'default') return undefined;

  const config = getThinkingConfig(modelId);
  if (!config) return undefined;

  if (!config.levels.includes(level as 'off' | 'low' | 'high')) return undefined;

  const value = config.values[level];
  if (value === undefined) return undefined;

  if (provider === 'google') {
    if (config.type === 'thinkingLevel') {
      return { google: { thinkingConfig: { thinkingLevel: value } } };
    }
    if (config.type === 'thinkingBudget') {
      return { google: { thinkingConfig: { thinkingBudget: value } } };
    }
  }

  if (provider === 'openai' && config.type === 'reasoningEffort') {
    return { openai: { reasoningEffort: value } };
  }

  return undefined;
}
