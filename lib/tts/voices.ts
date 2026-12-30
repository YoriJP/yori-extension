export interface VoiceInfo {
  name: string;
  lang: string;
  /** Remote voices send the text to the voice's maker to be spoken. */
  isRemote: boolean;
}

// macOS lists its joke voices and robotic Eloquence voices next to the natural ones, first in the
// alphabet, with nothing but the name to tell them apart.
const UNNATURAL_VOICES =
  /^(albert|bad news|bahh|bells|boing|bubbles|cellos|eddy|flo|fred|good news|grandma|grandpa|jacques|jester|junior|kathy|organ|ralph|reed|rocko|sandy|shelley|superstar|trinoids|whisper|wobble|zarvox)\b/i;

/**
 * Picks the best on-device voice for a locale. Remote voices are never used: Yori promises that text
 * goes only to the AI provider. With no voice to name, callers must fail rather than let the browser
 * choose, because its choice may be remote.
 */
export function pickVoice<T>(
  voices: T[],
  locale: string,
  describe: (voice: T) => VoiceInfo,
): T | undefined {
  const language = locale.split('-')[0];
  return voices
    .map((voice) => {
      const info = describe(voice);
      // Android writes en_US.
      return { voice, info: { ...info, lang: info.lang.replace('_', '-') } };
    })
    .filter(({ info }) => !info.isRemote && info.lang.split('-')[0] === language)
    .sort((a, b) => scoreVoice(b.info, locale) - scoreVoice(a.info, locale))[0]?.voice;
}

function scoreVoice({ name, lang }: VoiceInfo, locale: string): number {
  let score = 0;
  if (lang === locale) score += 100;
  if (UNNATURAL_VOICES.test(name)) score -= 200;
  if (/natural|enhanced|premium/i.test(name)) score += 8;
  if (/siri|microsoft/i.test(name)) score += 4;
  return score;
}
