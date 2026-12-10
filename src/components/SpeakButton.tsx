import React, { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import { isSpeaking, onSpeakingChange, speak, stopSpeaking } from '../services/speech';
import { IconButton } from './ui';
import type { TranslationKey } from '../i18n';

/** 🔊 button that explains the current screen aloud (tap again to stop). */
export function SpeakButton({ explain, light = true }: { explain: TranslationKey; light?: boolean }) {
  const { t, lang } = useApp();
  const text = t(explain);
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
      onPress={() => (playing ? stopSpeaking() : speak(text, lang))}
    />
  );
}
