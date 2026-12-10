import React, { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import { isSpeaking, onSpeakingChange, playRecording, speak, stopSpeaking } from '../services/speech';
import { RECORDINGS } from '../services/voiceRecordings';
import { IconButton } from './ui';
import { makeT, type TranslationKey } from '../i18n';

/** 🔊 button that explains the current screen aloud (tap again to stop). */
export function SpeakButton({ explain, light = true }: { explain: TranslationKey; light?: boolean }) {
  const { t, lang } = useApp();
  const recording = lang === 'ar' ? RECORDINGS[explain] : undefined;
  // In Arabic a real Tunisian recording is played when there is one; otherwise the phone reads the text.
  const text = recording ? `rec:${explain}` : t(explain);
  const [playing, setPlaying] = useState(isSpeaking(text));

  useEffect(() => onSpeakingChange(() => setPlaying(isSpeaking(text))), [text]);
  // Stop talking when the screen closes.
  useEffect(() => () => {
    if (isSpeaking(text)) stopSpeaking();
  }, [text]);

  return (
    <IconButton
      icon={playing ? 'stop-circle' : 'volume-high'}
      light={light}
      label={playing ? t('stopListening') : t('listen')}
      onPress={() =>
        playing
          ? stopSpeaking()
          : recording
            ? playRecording(text, recording)
            : // Without an Arabic voice on the device, the French explanation is read instead of nothing.
            speak(text, lang, lang === 'ar' ? { text: makeT('fr')(explain), lang: 'fr' } : undefined)
      }
    />
  );
}
