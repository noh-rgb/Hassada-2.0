import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { colors, radius, spacing } from '../theme';
import { Button, IconCircle, Row, Txt, type IconName } from '../components/ui';
import { Logo } from '../components/domain';

export default function Welcome() {
  const { t } = useApp();
  const insets = useSafeAreaInsets();
  const features: { icon: IconName; text: string }[] = [
    { icon: 'pricetags', text: t('actionPricesSub') },
    { icon: 'cube', text: t('actionStockSub') },
    { icon: 'scale', text: t('actionWeighSub') },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: colors.primary }}>
      <StatusBar style="light" />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: insets.top, paddingHorizontal: spacing.xl }}>
        <Pressable style={[styles.lang, { top: insets.top + spacing.md }]} onPress={() => router.push('/language')} accessibilityLabel={t('language')}>
          <Ionicons name="globe-outline" size={20} color="#fff" />
        </Pressable>
        <Logo size={110} />
        <Txt variant="title" center color="#fff" style={{ fontSize: 40, marginTop: spacing.xl }}>
          {t('appName')}
        </Txt>
        <Txt center color="rgba(255,255,255,0.85)" style={{ marginTop: spacing.sm }}>
          {t('tagline')}
        </Txt>
      </View>
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]}>
        <Txt variant="title">{t('welcomeTitle')}</Txt>
        <Txt variant="muted" style={{ marginTop: spacing.sm, marginBottom: spacing.lg }}>
          {t('welcomeText')}
        </Txt>
        {features.map((f) => (
          <Row key={f.icon} style={{ gap: spacing.md, marginBottom: spacing.md }}>
            <IconCircle icon={f.icon} size={40} />
            <Txt variant="h3" style={{ flex: 1 }}>
              {f.text}
            </Txt>
          </Row>
        ))}
        <Button title={t('createAccount')} icon="person-add" onPress={() => router.push('/register')} style={{ marginTop: spacing.md }} />
        <Button title={t('haveAccount')} variant="secondary" onPress={() => router.push('/login')} style={{ marginTop: spacing.md }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
  },
  lang: {
    position: 'absolute',
    right: spacing.lg,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
