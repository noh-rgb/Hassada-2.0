// Spoken explanations (text-to-speech on the phone, works offline).
// Arabic explanations are written in Tunisian Derja and read by the phone's Arabic voice.
import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import type { Lang } from '../i18n';

const VOICE_LANG: Record<Lang, string> = { ar: 'ar', fr: 'fr-FR', en: 'en-US' };

type Listener = (speaking: boolean) => void;
const listeners = new Set<Listener>();
let current: string | null = null;

const notify = () => listeners.forEach((l) => l(current !== null));

// ---------- Web (browsers): pick a real voice, or the text is silently skipped ----------

type WebSynth = {
  getVoices(): { lang: string; name: string; default: boolean }[];
  speak(u: unknown): void;
  cancel(): void;
  resume(): void;
  addEventListener?(e: string, cb: () => void): void;
};
const synth = (): WebSynth | null =>
  Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window
    ? ((window as unknown as { speechSynthesis: WebSynth }).speechSynthesis)
    : null;

function voiceFor(lang: Lang) {
  const voices = synth()?.getVoices() ?? [];
  const prefix = VOICE_LANG[lang].slice(0, 2).toLowerCase();
  return voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ?? null;
}

// Voices load asynchronously in Chrome: ask once at start so they are ready at the first tap.
synth()?.getVoices();
synth()?.addEventListener?.('voiceschanged', () => synth()?.getVoices());

/**
 * Read a text aloud, stopping anything already playing.
 * `fallback` is read instead when the device has no voice for the language (some browsers have no Arabic voice).
 */
export function speak(text: string, lang: Lang, fallback?: { text: string; lang: Lang }) {
  const done = () => {
    if (current === text) {
      current = null;
      notify();
    }
  };
  current = text;
  notify();

  const s = synth();
  if (s) {
    s.cancel();
    let say = { text, lang };
    let voice = voiceFor(lang);
    if (!voice && fallback && voiceFor(fallback.lang)) {
      say = fallback;
      voice = voiceFor(fallback.lang);
    }
    const W = window as unknown as { SpeechSynthesisUtterance: new (t: string) => Record<string, unknown> };
    const u = new W.SpeechSynthesisUtterance(say.text);
    u.lang = voice?.lang ?? VOICE_LANG[say.lang];
    try {
      if (voice) u.voice = voice;
    } catch {
      /* the language code alone still selects a voice */
    }
    u.rate = 0.9;
    u.onend = done;
    u.onerror = done;
    s.speak(u);
    s.resume(); // Chrome sometimes starts paused
    return;
  }

  Speech.stop();
  speakNative(text, lang, fallback, done);
}

// ---------- Phones (iOS / Android) ----------

// Play even when the iPhone is on silent (otherwise iOS mutes spoken text in apps).
let audioReady: Promise<void> | null = null;
const prepareAudio = () =>
  (audioReady ??= setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined));

// The phone's own voice list: iPhones name their Arabic voice "ar-SA", never just "ar".
let nativeVoices: Promise<Speech.Voice[]> | null = null;
async function nativeVoiceFor(lang: Lang) {
  nativeVoices ??= Speech.getAvailableVoicesAsync().catch(() => []);
  const prefix = VOICE_LANG[lang].slice(0, 2).toLowerCase();
  const list = (await nativeVoices).filter((v) => v.language.toLowerCase().replace('_', '-').startsWith(prefix));
  // Prefer the better-quality voice when the phone has one.
  return list.find((v) => String(v.quality).toLowerCase().includes('enhanced')) ?? list[0] ?? null;
}

async function speakNative(text: string, lang: Lang, fallback: { text: string; lang: Lang } | undefined, done: () => void) {
  await prepareAudio();
  let say = { text, lang };
  let voice = await nativeVoiceFor(lang);
  if (!voice && fallback) {
    const other = await nativeVoiceFor(fallback.lang);
    if (other) {
      say = fallback;
      voice = other;
    }
  }
  if (current !== text) return; // stopped while preparing
  Speech.speak(say.text, {
    language: voice?.language ?? (say.lang === 'ar' ? 'ar-SA' : VOICE_LANG[say.lang]),
    voice: voice?.identifier,
    rate: 0.9,
    onDone: done,
    onStopped: done,
    onError: done,
  });
}

// ---------- Recorded voice ----------

let player: AudioPlayer | null = null;

function stopRecording() {
  if (player) {
    try {
      player.pause();
      player.remove();
    } catch {
      /* already released */
    }
    player = null;
  }
}

/** Play a recorded explanation (bundled audio file). `id` identifies it for the playing state. */
export async function playRecording(id: string, source: number) {
  stopSpeaking();
  current = id;
  notify();
  await prepareAudio();
  if (current !== id) return;
  const p = createAudioPlayer(source);
  player = p;
  p.addListener('playbackStatusUpdate', (st) => {
    if (st.didJustFinish && current === id) {
      stopRecording();
      current = null;
      notify();
    }
  });
  p.play();
}

export function stopSpeaking() {
  stopRecording();
  const s = synth();
  if (s) s.cancel();
  else Speech.stop();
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
