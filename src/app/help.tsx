import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Button, Card, Divider, Row, SectionTitle, Txt } from '../components/ui';
import { useApp } from '../store/AppContext';
import { SUPPORT_PHONE, SUPPORT_WHATSAPP } from '../config';
import { colors, spacing } from '../theme';
import type { TranslationKey } from '../i18n';

const FAQ: [TranslationKey, TranslationKey][] = [
  ['faq1q', 'faq1a'],
  ['faq2q', 'faq2a'],
  ['faq3q', 'faq3a'],
  ['faq4q', 'faq4a'],
];

export default function Help() {
  const { t } = useApp();
  const [open, setOpen] = useState<number | null>(0);
  return (
    <Screen back title={t('helpTitle')}>
      <Row style={{ gap: spacing.sm, marginTop: spacing.lg }}>
        <Button title={t('callSupport')} icon="call" onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)} style={{ flex: 1 }} />
        <Button title={t('whatsapp')} icon="logo-whatsapp" variant="secondary" onPress={() => Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP}`)} style={{ flex: 1 }} />
      </Row>

      <SectionTitle>{t('faq')}</SectionTitle>
      <Card style={{ paddingVertical: spacing.xs }}>
        {FAQ.map(([q, a], i) => (
          <View key={q}>
            {i > 0 ? <Divider /> : null}
            <Pressable onPress={() => setOpen(open === i ? null : i)} style={{ paddingVertical: spacing.md }} accessibilityRole="button" accessibilityState={{ expanded: open === i }}>
              <Row style={{ gap: spacing.md }}>
                <Txt variant="h3" style={{ flex: 1 }}>
                  {t(q)}
                </Txt>
                <Ionicons name={open === i ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
              </Row>
              {open === i ? (
                <Txt variant="muted" style={{ marginTop: spacing.sm }}>
                  {t(a)}
                </Txt>
              ) : null}
            </Pressable>
          </View>
        ))}
      </Card>

      <Button title={t('troubleshooting')} icon="bluetooth" variant="ghost" onPress={() => router.push('/cart-help')} style={{ marginTop: spacing.lg }} />
    </Screen>
  );
}
