// Spoken explanations (text-to-speech on the phone, works offline).
// Arabic explanations are written in Tunisian Derja and read by the phone's Arabic voice.
import * as Speech from 'expo-speech';
import type { Lang } from '../i18n';

const VOICE_LANG: Record<Lang, string> = { ar: 'ar', fr: 'fr-FR', en: 'en-US' };

type Listener = (speaking: boolean) => void;
const listeners = new Set<Listener>();
let current: string | null = null;

const notify = () => listeners.forEach((l) => l(current !== null));

/** Read a text aloud, stopping anything already playing. */
export function speak(text: string, lang: Lang) {
  Speech.stop();
  current = text;
  notify();
  const done = () => {
    if (current === text) {
      current = null;
      notify();
    }
  };
  Speech.speak(text, { language: VOICE_LANG[lang], rate: 0.9, onDone: done, onStopped: done, onError: done });
}

export function stopSpeaking() {
  Speech.stop();
  current = null;
  notify();
}

export const isSpeaking = (text: string) => current === text;

export function onSpeakingChange(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
