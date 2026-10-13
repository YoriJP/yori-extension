import type { en } from './locales/en';

export type MessageKey = keyof typeof en;

/** Every locale must translate every English message, so a missing key fails the type check. */
export type Messages = Record<MessageKey, string>;
