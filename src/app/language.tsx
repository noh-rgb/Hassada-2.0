import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AuthShell } from '../components/AuthShell';
import { useApp } from '../store/AppContext';
import { LANGUAGES, type Lang } from '../i18n';
import { colors, font, radius, shadow, spacing } from '../theme';
import { Button } from '../components/ui';

export default function LanguageScreen() {
  const { lang, setLang, hasChosenLang, user, t } = useApp();
  const [selected, setSelected] = React.useState<Lang>(lang);

  const confirm = () => {
    setLang(selected);
    if (hasChosenLang && user) router.back();
    else router.replace('/welcome');
  };

  return (
    <AuthShell
      showLogo
      back={hasChosenLang}
      title={'اختاري لغتك'}
      subtitle={'Choisissez votre langue · Choose your language'}
      footer={<Button title={t('continue')} icon="checkmark" onPress={confirm} />}
    >
      {LANGUAGES.map((l) => {
        const on = selected === l.code;
        return (
          <Pressable
            key={l.code}
            onPress={() => {
              setSelected(l.code);
              setLang(l.code);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.option, on && { borderColor: colors.primary, backgroundColor: colors.primaryTint }]}
          >
            <View style={[styles.radio, on && { borderColor: colors.primary }]}>{on ? <View style={styles.radioDot} /> : null}</View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{l.label}</Text>
            </View>
            {on ? <Ionicons name="checkmark-circle" size={26} color={colors.primary} /> : null}
          </Pressable>
        );
      })}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: 'transparent',
    padding: spacing.xl,
    marginBottom: spacing.md,
    ...shadow,
  },
  radio: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },
  label: { fontSize: font.xl, fontWeight: '700', color: colors.text },
});
