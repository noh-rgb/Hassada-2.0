import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { ProfileButton } from '../../components/ProfileButton';
import { Button, Card, Chip, Divider, HScroll, Row, SectionTitle, Txt } from '../../components/ui';
import { useToast } from '../../components/domain';
import { useApp } from '../../store/AppContext';
import { useCart } from '../../services/useCart';
import { allProducts, productById } from '../../data/products';
import { formatQty, formatWhen } from '../../services/format';
import { colors, font, radius, spacing } from '../../theme';
import { ProductIcon } from '../../components/ProductIcon';

export default function Weigh() {
  const { t, lang, settings, profile, saveWeighing } = useApp();
  const params = useLocalSearchParams<{ product?: string }>();
  const { cart, status, reading, errorReason, connectSaved, disconnect, tare, simulated, hasSavedCart, savedCartName } = useCart();
  const toast = useToast();

  const kgProducts = useMemo(
    () =>
      allProducts().filter((p) => p.unit === 'kg').sort(
        (a, b) => Number(settings.preferredProducts.includes(b.id)) - Number(settings.preferredProducts.includes(a.id)),
      ),
    [settings.preferredProducts],
  );
  const [productId, setProductId] = useState<string | null>(params.product ?? null);
  const [toStock, setToStock] = useState(true);

  useEffect(() => {
    if (params.product) setProductId(params.product);
  }, [params.product]);

  const connected = status === 'connected';
  const weight = connected ? reading.weight : 0;
  const product = productId ? productById(productId) : undefined;

  let blocker: string | null = null;
  if (!connected) blocker = t('cartDisconnected');
  else if (weight < 0.05) blocker = t('weightTooLow');
  else if (!reading.stable) blocker = t('waitStable');
  else if (!product) blocker = t('selectProduct');

  const save = () => {
    if (blocker || !product) return;
    saveWeighing(product.id, weight, toStock);
    toast.show(`${t('weightSaved', { weight: formatQty(weight, product.unit, t), product: product.name[lang] })} · ${toStock ? t('addedToStock') : t('notAddedToStock')}`);
    simulated?.simulateUnload();
  };

  // Reconnect to the saved cart, or open the Bluetooth scan screen the first time.
  const connect = async () => {
    const res = await connectSaved();
    if (res === 'needsScan') router.push('/cart-connect');
  };

  const statusInfo = {
    scanning: { text: t('cartScanning'), color: colors.info, bg: colors.infoBg, icon: 'search' as const },
    connected: { text: t('cartConnected'), color: colors.up, bg: colors.upBg, icon: 'bluetooth' as const },
    connecting: { text: t('cartConnecting'), color: colors.info, bg: colors.infoBg, icon: 'sync' as const },
    error: { text: t('cartError'), color: colors.down, bg: colors.downBg, icon: 'warning' as const },
    disconnected: { text: t('cartDisconnected'), color: colors.textMuted, bg: colors.primaryTint, icon: 'bluetooth-outline' as const },
  }[status];

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title={t('weighTitle')}
        explain="explain_weigh"
        right={<ProfileButton />}
        footer={<Button title={t('saveWeight')} icon="save" onPress={save} disabled={!!blocker} />}
      >
        {/* Connection status */}
        <Card style={{ marginTop: spacing.lg }}>
          <Row style={{ gap: spacing.md }}>
            <View style={[styles.statusIcon, { backgroundColor: statusInfo.bg }]}>
              <Ionicons name={statusInfo.icon} size={24} color={statusInfo.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="h3" color={statusInfo.color}>
                {statusInfo.text}
              </Txt>
              <Txt variant="small">
                {connected
                  ? [cart.name, cart.battery !== null ? t('battery', { n: cart.battery }) : null].filter(Boolean).join(' · ')
                  : status === 'error' && errorReason
                    ? t(`cartErr_${errorReason}`)
                    : simulated
                      ? t('simulatedCart')
                      : savedCartName ?? t('notConnected')}
              </Txt>
            </View>
          </Row>
          <View style={{ marginTop: spacing.md }}>
            {connected ? (
              <Button small variant="secondary" title={t('disconnect')} icon="close-circle-outline" onPress={disconnect} />
            ) : (
              <Button
                small
                title={hasSavedCart ? t('connect') : t('findCart')}
                icon="bluetooth"
                onPress={connect}
                loading={status === 'connecting' || status === 'scanning'}
              />
            )}
          </View>
          <Row style={{ marginTop: spacing.md, justifyContent: 'space-between' }}>
            {hasSavedCart ? (
              <Pressable onPress={() => router.push('/cart-connect')} hitSlop={8} accessibilityRole="link">
                <Txt variant="label" color={colors.primary}>
                  {t('changeCart')}
                </Txt>
              </Pressable>
            ) : (
              <View />
            )}
            {!connected ? (
              <Pressable onPress={() => router.push('/cart-help')} hitSlop={8} accessibilityRole="link">
                <Txt variant="label" color={colors.primary}>
                  {t('troubleshooting')}
                </Txt>
              </Pressable>
            ) : null}
          </Row>
        </Card>

        {/* Live weight */}
        <View style={[styles.weightCard, !connected && { opacity: 0.55 }]}>
          <Txt variant="label" center color="rgba(255,255,255,0.85)">
            {connected ? (weight < 0.05 ? t('placeProduct') : reading.stable ? t('stable') : t('measuring')) : t('cartDisconnected')}
          </Txt>
          <Row style={{ justifyContent: 'center', alignItems: 'flex-end', gap: 8 }}>
            <Text style={styles.weight} accessibilityLiveRegion="polite">
              {weight.toFixed(2)}
            </Text>
            <Text style={styles.weightUnit}>{t('unit_kg')}</Text>
          </Row>
          <View style={[styles.stableDot, { backgroundColor: connected && reading.stable && weight >= 0.05 ? colors.sun : 'rgba(255,255,255,0.25)' }]} />
          <Row style={{ gap: spacing.sm, marginTop: spacing.md, justifyContent: 'center' }}>
            <Pressable onPress={tare} disabled={!connected} style={styles.weightBtn} accessibilityRole="button">
              <Ionicons name="refresh" size={18} color="#fff" />
              <Text style={styles.weightBtnText}>{t('zero')}</Text>
            </Pressable>
          </Row>
          {simulated && connected ? (
            <Row style={{ gap: spacing.sm, marginTop: spacing.sm, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Pressable onPress={() => simulated.simulateLoad()} style={[styles.weightBtn, styles.demoBtn]}>
                <Text style={styles.weightBtnText}>{t('demoPlace')}</Text>
              </Pressable>
              <Pressable onPress={() => simulated.simulateUnload()} style={[styles.weightBtn, styles.demoBtn]}>
                <Text style={styles.weightBtnText}>{t('demoRemove')}</Text>
              </Pressable>
            </Row>
          ) : null}
        </View>

        {/* Product */}
        <SectionTitle>{t('selectProduct')}</SectionTitle>
        <HScroll>
          {kgProducts.map((p) => (
            <Chip key={p.id} label={p.name[lang]} icon={<ProductIcon product={p} size={18} />} selected={p.id === productId} onPress={() => setProductId(p.id)} />
          ))}
        </HScroll>

        <Card style={{ marginTop: spacing.lg }}>
          <Row style={{ gap: spacing.md }}>
            <Ionicons name="cube-outline" size={24} color={colors.primary} />
            <Txt variant="h3" style={{ flex: 1 }}>
              {t('addToStock')}
            </Txt>
            <Switch value={toStock} onValueChange={setToStock} trackColor={{ true: colors.primaryLight, false: colors.border }} thumbColor={toStock ? colors.primary : '#fff'} />
          </Row>
        </Card>

        {blocker ? (
          <Txt variant="small" center style={{ marginTop: spacing.md }}>
            {blocker}
          </Txt>
        ) : null}

        {/* Recent weighings */}
        <SectionTitle action={profile.weighings.length ? t('seeAll') : undefined} onAction={() => router.push('/weigh-history')}>
          {t('weighHistory')}
        </SectionTitle>
        <Card style={{ paddingVertical: spacing.sm }}>
          {profile.weighings.length === 0 ? (
            <Txt variant="muted" center style={{ paddingVertical: spacing.lg }}>
              {t('noWeighings')}
            </Txt>
          ) : (
            profile.weighings.slice(0, 3).map((w, i) => {
              const p = productById(w.productId);
              return (
                <View key={w.id}>
                  {i > 0 ? <Divider /> : null}
                  <Row style={{ gap: spacing.md, paddingVertical: spacing.md }}>
                    <ProductIcon product={p} size={26} />
                    <View style={{ flex: 1 }}>
                      <Txt variant="h3">{p?.name[lang]}</Txt>
                      <Txt variant="small">{formatWhen(w.at, lang, t)}</Txt>
                    </View>
                    <Txt variant="h3">{formatQty(w.weight, 'kg', t)}</Txt>
                  </Row>
                </View>
              );
            })
          )}
        </Card>
      </Screen>
      {toast.node}
    </View>
  );
}

const styles = StyleSheet.create({
  statusIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  weightCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginTop: spacing.lg,
  },
  weight: { fontSize: 72, fontWeight: '800', color: '#fff', fontVariant: ['tabular-nums'] },
  weightUnit: { fontSize: font.xl, fontWeight: '700', color: 'rgba(255,255,255,0.85)', marginBottom: 14 },
  stableDot: { position: 'absolute', top: spacing.lg, right: spacing.lg, width: 14, height: 14, borderRadius: 7 },
  weightBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
  },
  demoBtn: { backgroundColor: 'rgba(242,179,61,0.35)' },
  weightBtnText: { color: '#fff', fontWeight: '700', fontSize: font.sm },
});
