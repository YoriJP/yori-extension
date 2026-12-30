import { describe, expect, it } from 'bun:test';
import { type VoiceInfo, pickVoice } from '../lib/tts/voices';

const voice = (name: string, lang: string, isRemote = false): VoiceInfo => ({
  name,
  lang,
  isRemote,
});
const pick = (voices: VoiceInfo[], locale: string) => pickVoice(voices, locale, (v) => v)?.name;

describe('pickVoice', () => {
  it('uses the on-device voice even when a remote one matches better', () => {
    const voices = [voice('Google 日本語', 'ja-JP', true), voice('Kyoko', 'ja')];
    expect(pick(voices, 'ja-JP')).toBe('Kyoko');
  });

  it('matches languages written with an underscore', () => {
    expect(pick([voice('en-us-x-local', 'en_US')], 'en-US')).toBe('en-us-x-local');
  });

  it('picks nothing when every voice for the language is remote', () => {
    const voices = [voice('Google 日本語', 'ja-JP', true), voice('Samantha', 'en-US')];
    expect(pick(voices, 'ja-JP')).toBeUndefined();
  });

  it('prefers the exact region, then the better-sounding voice', () => {
    const voices = [
      voice('Daniel (Premium)', 'en-GB'),
      voice('Samantha', 'en-US'),
      voice('Ava (Premium)', 'en-US'),
    ];
    expect(pick(voices, 'en-US')).toBe('Ava (Premium)');
  });

  it('skips the joke and robotic voices macOS lists first', () => {
    const voices = [
      voice('Albert', 'en-US'),
      voice('Eddy (English (United States))', 'en-US'),
      voice('Samantha', 'en-US'),
      voice('Eddy (Japanese (Japan))', 'ja-JP'),
      voice('Kyoko', 'ja-JP'),
    ];
    expect(pick(voices, 'en-US')).toBe('Samantha');
    expect(pick(voices, 'ja-JP')).toBe('Kyoko');
  });
});
