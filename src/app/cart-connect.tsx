import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Button, Card, IconCircle, Row, SectionTitle, Txt } from '../components/ui';
import { useApp } from '../store/AppContext';
import { useCart } from '../services/useCart';
import type { CartErrorReason, FoundCart } from '../services/cart';
import { colors, radius, spacing } from '../theme';
import type { TranslationKey } from '../i18n';

const SCAN_SECONDS = 15;

function SignalBars({ rssi }: { rssi: number | null }) {
  const level = rssi === null ? 1 : rssi > -65 ? 3 : rssi > -80 ? 2 : 1;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
      {[1, 2, 3].map((b) => (
        <View key={b} style={{ width: 5, height: 5 + b * 5, borderRadius: 2, backgroundColor: b <= level ? colors.primary : colors.border }} />
      ))}
    </View>
  );
}

const signalKey = (rssi: number | null): TranslationKey =>
  rssi === null ? 'signalWeak' : rssi > -65 ? 'signalStrong' : rssi > -80 ? 'signalMedium' : 'signalWeak';

/** Scan for nearby Bluetooth carts and connect to one. */
export default function CartConnect() {
  const { t } = useApp();
  const { cart, status, errorReason, connectTo, connectSaved, forget, hasSavedCart, savedCartName } = useCart();
  const [found, setFound] = useState<FoundCart[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [scanError, setScanError] = useState<CartErrorReason | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopScan = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    stopRef.current?.();
    stopRef.current = null;
    setScanning(false);
  }, []);

  const startScan = useCallback(
    async (all: boolean) => {
      stopScan();
      setFound([]);
      setScanError(null);
      setScanning(true);
      try {
        stopRef.current = await cart.scan(
          (c) =>
            setFound((list) => {
              const others = list.filter((x) => x.id !== c.id);
              return [...others, c].sort((a, b) => Number(b.isCart) - Number(a.isCart) || (b.rssi ?? -127) - (a.rssi ?? -127));
            }),
          { all },
        );
        timerRef.current = setTimeout(stopScan, SCAN_SECONDS * 1000);
      } catch (e) {
        setScanning(false);
        setScanError(((e as { reason?: CartErrorReason }).reason ?? 'failed') as CartErrorReason);
      }
    },
    [cart, stopScan],
  );

  useEffect(() => {
    if (status !== 'connected') startScan(showAll);
    return stopScan;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAll]);

  const pick = async (c: FoundCart) => {
    stopScan();
    setConnectingId(c.id);
    const ok = await connectTo(c.id, c.name);
    setConnectingId(null);
    if (ok) router.back();
  };

  const reconnectSaved = async () => {
    stopScan();
    setConnectingId('saved');
    const ok = await connectSaved();
    setConnectingId(null);
    if (ok === true) router.back();
  };

  const confirmForget = () =>
    Alert.alert(t('forgetCart'), t('forgetCartConfirm', { name: savedCartName ?? '' }), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('forgetCart'), style: 'destructive', onPress: () => { forget(); startScan(showAll); } },
    ]);

  const problem = scanError ?? (status === 'error' ? errorReason : null);

  return (
    <Screen
      back
      title={t('chooseCart')}
      headerContent={
        <Txt center color="rgba(255,255,255,0.85)" style={{ marginTop: spacing.sm }}>
          {t('chooseCartText')}
        </Txt>
      }
    >
      {/* Saved cart */}
      {hasSavedCart ? (
        <Card style={{ marginTop: spacing.lg }}>
          <Row style={{ gap: spacing.md }}>
            <IconCircle icon="bluetooth" color={status === 'connected' ? colors.up : colors.primary} bg={status === 'connected' ? colors.upBg : colors.primaryTint} />
            <View style={{ flex: 1 }}>
              <Txt variant="small">{t('savedCart')}</Txt>
              <Txt variant="h3">{savedCartName}</Txt>
              {status === 'connected' ? (
                <Txt variant="small" color={colors.up}>
                  {t('cartConnected')}
                </Txt>
              ) : null}
            </View>
          </Row>
          <Row style={{ gap: spacing.sm, marginTop: spacing.md }}>
            {status !== 'connected' ? (
              <Button small title={t('connect')} icon="bluetooth" onPress={reconnectSaved} loading={connectingId === 'saved'} style={{ flex: 1 }} />
            ) : null}
            <Button small variant="danger" title={t('forgetCart')} icon="trash-outline" onPress={confirmForget} style={{ flex: 1 }} />
          </Row>
        </Card>
      ) : null}

      {/* Problem */}
      {problem ? (
        <Card style={{ marginTop: spacing.lg, backgroundColor: colors.downBg }}>
          <Row style={{ gap: spacing.md, alignItems: 'flex-start' }}>
            <Ionicons name="warning" size={24} color={colors.down} />
            <Txt variant="label" color={colors.down} style={{ flex: 1 }}>
              {t(`cartErr_${problem}`)}
            </Txt>
          </Row>
          <Row style={{ gap: spacing.sm, marginTop: spacing.md }}>
            {problem === 'bluetoothOff' || problem === 'permission' ? (
              <Button small variant="secondary" title={t('openSettings')} icon="settings-outline" onPress={() => Linking.openSettings()} style={{ flex: 1 }} />
            ) : (
              <Button small variant="secondary" title={t('troubleshooting')} onPress={() => router.push('/cart-help')} style={{ flex: 1 }} />
            )}
            <Button small title={t('retry')} icon="refresh" onPress={() => startScan(showAll)} style={{ flex: 1 }} />
          </Row>
        </Card>
      ) : null}

      {/* Scan results */}
      <SectionTitle>{t('bluetoothCart')}</SectionTitle>
      <Card style={{ paddingVertical: spacing.sm }}>
        <Row style={{ gap: spacing.md, paddingVertical: spacing.sm }}>
          {scanning ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="bluetooth" size={20} color={colors.textMuted} />}
          <Txt variant="muted" style={{ flex: 1 }}>
            {scanning ? t('cartScanning') : found.length ? `${found.length}` : t('noCartFound')}
          </Txt>
          {!scanning ? (
            <Pressable onPress={() => startScan(showAll)} hitSlop={10} accessibilityRole="button">
              <Txt variant="label" color={colors.primary}>
                {t('scanAgain')}
              </Txt>
            </Pressable>
          ) : null}
        </Row>

        {found.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => pick(c)}
            disabled={!!connectingId}
            style={({ pressed }) => [styles.device, pressed && { backgroundColor: colors.primaryTint }]}
            accessibilityRole="button"
            accessibilityLabel={`${c.name}, ${t(signalKey(c.rssi))}`}
          >
            <Row style={{ gap: spacing.md }}>
              <IconCircle icon={c.isCart ? 'scale' : 'bluetooth'} bg={c.isCart ? colors.primaryTint : colors.bg} color={c.isCart ? colors.primary : colors.textMuted} />
              <View style={{ flex: 1 }}>
                <Txt variant="h3" numberOfLines={1}>
                  {c.name}
                </Txt>
                <Row style={{ gap: spacing.sm }}>
                  <SignalBars rssi={c.rssi} />
                  <Txt variant="small">{t(signalKey(c.rssi))}</Txt>
                </Row>
              </View>
              {connectingId === c.id ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="link" size={22} color={colors.primary} />}
            </Row>
          </Pressable>
        ))}

        {!scanning && found.length === 0 ? (
          <Txt variant="small" center style={{ paddingVertical: spacing.lg }}>
            {t('noCartFoundText')}
          </Txt>
        ) : null}
      </Card>

      {!cart.isSimulated ? (
        <Row style={{ gap: spacing.md, marginTop: spacing.lg, paddingHorizontal: spacing.sm }}>
          <Txt variant="label" style={{ flex: 1 }}>
            {t('showAllDevices')}
          </Txt>
          <Switch value={showAll} onValueChange={setShowAll} trackColor={{ true: colors.primaryLight, false: colors.border }} thumbColor={showAll ? colors.primary : '#fff'} />
        </Row>
      ) : (
        <Row style={{ gap: spacing.sm, justifyContent: 'center', marginTop: spacing.lg }}>
          <Ionicons name="information-circle-outline" size={18} color={colors.info} />
          <Txt variant="small" color={colors.info}>
            {t('simulatedCart')}
          </Txt>
        </Row>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  device: { paddingVertical: spacing.md, paddingHorizontal: spacing.xs, borderRadius: radius.md, borderTopWidth: 1, borderTopColor: colors.border },
});
