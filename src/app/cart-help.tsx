import React from 'react';
import { Linking, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../components/Screen';
import { Button, Card, Row, Txt } from '../components/ui';
import { useApp } from '../store/AppContext';
import { useCart } from '../services/useCart';
import { SUPPORT_PHONE } from '../config';
import { colors, spacing } from '../theme';
import type { TranslationKey } from '../i18n';

const STEPS: { key: TranslationKey; emoji: string }[] = [
  { key: 'tr1', emoji: '🔌' },
  { key: 'tr2', emoji: '📶' },
  { key: 'tr3', emoji: '📏' },
  { key: 'tr4', emoji: '🔋' },
  { key: 'tr5', emoji: '🔄' },
  { key: 'tr6', emoji: '📞' },
];

export default function CartHelp() {
  const { t } = useApp();
  const { status, connectSaved, battery, errorReason } = useCart();
  const retry = async () => {
    const res = await connectSaved();
    if (res === 'needsScan') router.push('/cart-connect');
  };
  return (
    <Screen
      back
      title={t('troubleshooting')}
      footer={
        status === 'connected' ? (
          <Button title={t('cartConnected')} icon="checkmark-circle" variant="ghost" />
        ) : (
          <Button title={t('retry')} icon="bluetooth" onPress={retry} loading={status === 'connecting'} />
        )
      }
    >
      {status === 'error' && errorReason ? (
        <Card style={{ marginTop: spacing.lg, backgroundColor: colors.downBg }}>
          <Txt variant="label" color={colors.down}>
            {t(`cartErr_${errorReason}`)}
          </Txt>
          {errorReason === 'bluetoothOff' || errorReason === 'permission' ? (
            <Button small variant="secondary" title={t('openSettings')} icon="settings-outline" onPress={() => Linking.openSettings()} style={{ marginTop: spacing.md }} />
          ) : null}
        </Card>
      ) : null}
      <Card style={{ marginTop: spacing.lg }}>
        {STEPS.map((s, i) => (
          <Row key={s.key} style={{ gap: spacing.md, paddingVertical: spacing.md, alignItems: 'flex-start' }}>
            <View
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontSize: 20 }}>{s.emoji}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="small">{i + 1}</Txt>
              <Txt variant="body">{t(s.key)}</Txt>
            </View>
          </Row>
        ))}
      </Card>
      {status === 'connected' && battery !== null ? (
        <Txt variant="small" center style={{ marginTop: spacing.md }}>
          {t('battery', { n: battery })}
        </Txt>
      ) : null}
      <Button title={t('callSupport')} icon="call" variant="secondary" onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)} style={{ marginTop: spacing.lg }} />
    </Screen>
  );
}
