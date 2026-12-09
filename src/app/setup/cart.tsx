import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AuthShell } from '../../components/AuthShell';
import { Button, Card, Row, Txt } from '../../components/ui';
import { useApp } from '../../store/AppContext';
import { useCart } from '../../services/useCart';
import { colors, spacing } from '../../theme';

export default function SetupCart() {
  const { t, completeOnboarding } = useApp();
  const { status, cart, simulated, errorReason } = useCart();

  const finish = () => {
    completeOnboarding();
    router.replace('/(tabs)');
  };

  const statusText =
    status === 'connected' ? t('cartConnected') : status === 'connecting' ? t('cartConnecting') : status === 'error' ? t('cartError') : t('cartDisconnected');
  const statusColor = status === 'connected' ? colors.up : status === 'error' ? colors.down : colors.textMuted;

  return (
    <AuthShell
      step={4}
      title={t('setupCartTitle')}
      subtitle={t('setupCartText')}
      footer={
        status === 'connected' ? (
          <Button title={t('done')} icon="checkmark" onPress={finish} />
        ) : (
          <>
            <Button title={t('findCart')} icon="bluetooth" onPress={() => router.push('/cart-connect')} loading={status === 'connecting'} />
            <Button title={t('connectLater')} variant="secondary" onPress={finish} />
          </>
        )
      }
    >
      <View style={{ alignItems: 'center', paddingVertical: spacing.xl }}>
        <View
          style={{
            width: 140,
            height: 140,
            borderRadius: 70,
            backgroundColor: status === 'connected' ? colors.upBg : colors.primaryTint,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={status === 'connected' ? 'checkmark-circle' : 'scale-outline'} size={72} color={status === 'connected' ? colors.up : colors.primary} />
        </View>
        <Txt variant="h2" center color={statusColor} style={{ marginTop: spacing.lg }}>
          {statusText}
        </Txt>
        {status === 'connected' ? (
          <Txt variant="muted" center>
            {cart.name}
          </Txt>
        ) : null}
      </View>
      {status === 'error' ? (
        <Card style={{ backgroundColor: colors.downBg }}>
          <Txt variant="label" color={colors.down}>
            {errorReason ? t(`cartErr_${errorReason}`) : t('a_cart_fail')}
          </Txt>
          <Button title={t('troubleshooting')} variant="ghost" small onPress={() => router.push('/cart-help')} style={{ marginTop: spacing.md }} />
        </Card>
      ) : null}
      {simulated ? (
        <Row style={{ gap: spacing.sm, justifyContent: 'center', marginTop: spacing.md }}>
          <Ionicons name="information-circle-outline" size={18} color={colors.info} />
          <Txt variant="small" color={colors.info}>
            {t('simulatedCart')}
          </Txt>
        </Row>
      ) : null}
    </AuthShell>
  );
}
