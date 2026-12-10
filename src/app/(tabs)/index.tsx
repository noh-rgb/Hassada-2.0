import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { Card, IconCircle, Row, SectionTitle, Txt, useDir, type IconName } from '../../components/ui';
import { PriceChange } from '../../components/domain';
import { Avatar } from '../../components/Avatar';
import { useApp } from '../../store/AppContext';
import { PRODUCTS, productById } from '../../data/products';
import { bestMarketFor, changePct } from '../../services/prices';
import { formatLongDate, formatPricePerUnit, formatWhen } from '../../services/format';
import { roundKm } from '../../services/geo';
import { colors, font, radius, shadow, spacing } from '../../theme';
import type { TranslationKey } from '../../i18n';
import { COMMUNITY_PRICES } from '../../config';
import { cropKeyOf, productForCrop } from '../../services/community';
import { Button } from '../../components/ui';

/** Home card in server mode: today's farmers' estimate for one of her products, or an invitation to declare. */
function CommunityHero() {
  const { t, lang, community, settings } = useApp();
  const mine = new Set(settings.preferredProducts.map(cropKeyOf));
  const ok = (community?.prices ?? []).filter((p) => p.status === 'ok');
  const pick = ok.find((p) => mine.has(p.crop)) ?? ok[0];
  const product = pick ? productForCrop({ ...pick, key: pick.crop }) : undefined;
  return (
    <View style={styles.hero}>
      <Row style={{ gap: spacing.sm }}>
        <Ionicons name="people" size={18} color={colors.primary} />
        <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>
          {t('estimateToday')}
        </Txt>
        {pick ? <Txt variant="small">{t('contributionsCount', { n: pick.contributions })}</Txt> : null}
      </Row>
      {pick && product && pick.median !== null ? (
        <Pressable onPress={() => router.push(`/community/${encodeURIComponent(pick.crop)}?unit=${pick.unit}`)} accessibilityRole="button">
          <Row style={{ marginTop: spacing.md, gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Txt variant="muted">{product.name[lang]}</Txt>
              <Txt style={styles.heroPrice}>{pick.median.toFixed(3)}</Txt>
              <Txt variant="label" color={colors.textMuted}>
                {t('currency')}/{t(`unit_${pick.unit}` as TranslationKey)} · {t('medianPrice')}
              </Txt>
            </View>
            <ProductIcon product={product} size={60} />
          </Row>
          {pick.q1 !== null && pick.q3 !== null ? (
            <Txt variant="small" style={{ marginTop: spacing.sm }}>
              {t('rangeQ', { q1: pick.q1.toFixed(3), q3: pick.q3.toFixed(3) })}
            </Txt>
          ) : null}
        </Pressable>
      ) : (
        <Txt variant="muted" style={{ marginTop: spacing.md }}>
          {t('noDataToday')}
        </Txt>
      )}
      <View style={styles.dash} />
      <Button small title={t('declareTitle')} icon="create-outline" onPress={() => router.push('/declare')} />
    </View>
  );
}
import { ProductIcon } from '../../components/ProductIcon';

export default function Home() {
  const { t, lang, user, prices, settings, location, unreadCount, profile, refreshing, refreshPrices } = useApp();
  const { row } = useDir();

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t('goodMorning') : hour < 18 ? t('goodAfternoon') : t('goodEvening');
  const firstName = user?.name.split(' ')[0] ?? '';

  // Best selling opportunity across the farmer's products.
  const highlight = useMemo(() => {
    const ids = settings.preferredProducts.length ? settings.preferredProducts : PRODUCTS.map((p) => p.id);
    let best: { productId: string; s: NonNullable<ReturnType<typeof bestMarketFor>>; score: number } | null = null;
    for (const id of ids) {
      const s = bestMarketFor(prices, id, location, settings.maxDistanceKm);
      const product = productById(id);
      if (!s || !product) continue;
      const score = s.best.price / product.basePrice;
      if (!best || score > best.score) best = { productId: id, s, score };
    }
    return best;
  }, [prices, settings.preferredProducts, settings.maxDistanceKm, location]);

  const lowCount = profile.stock.filter((s) => s.qty <= s.threshold).length;

  const actions: { key: string; icon: IconName; title: TranslationKey; sub: TranslationKey; href: string; badge?: number }[] = [
    { key: 'prices', icon: 'pricetags', title: 'actionPrices', sub: 'actionPricesSub', href: '/prices' },
    { key: 'stock', icon: 'cube', title: 'actionStock', sub: 'actionStockSub', href: '/stock' },
    { key: 'weigh', icon: 'scale', title: 'actionWeigh', sub: 'actionWeighSub', href: '/weigh' },
    { key: 'alerts', icon: 'notifications', title: 'actionAlerts', sub: 'actionAlertsSub', href: '/alerts', badge: unreadCount },
  ];

  const product = highlight ? productById(highlight.productId) : undefined;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        overlap={64}
        refreshing={refreshing}
        onRefresh={refreshPrices}
        headerContent={
          <Row style={{ marginTop: spacing.sm, gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Txt color="rgba(255,255,255,0.85)" variant="body">
                {greeting},
              </Txt>
              <Txt variant="title" color="#fff" style={{ fontSize: 26 }} numberOfLines={1}>
                {firstName}
              </Txt>
              <Txt variant="small" color="rgba(255,255,255,0.8)" style={{ marginTop: 2 }}>
                {formatLongDate(new Date(), lang)}
              </Txt>
            </View>
            <Pressable onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel={t('profileTitle')}>
              <Avatar name={user?.name} uri={user?.photoUri} size={52} />
            </Pressable>
          </Row>
        }
      >
        {COMMUNITY_PRICES ? <CommunityHero /> : (
          <>
        {/* Best price card (like the weather card in the mockup) */}
        <Pressable
          onPress={() => (product ? router.push(`/product/${product.id}`) : router.push('/prices'))}
          accessibilityRole="button"
          style={({ pressed }) => [styles.hero, pressed && { opacity: 0.95 }]}
        >
          <Row style={{ gap: spacing.sm }}>
            <Ionicons name="location" size={18} color={colors.primary} />
            <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>
              {settings.location?.label ?? location.label}
            </Txt>
            <Txt variant="small">{t('bestToday')}</Txt>
          </Row>
          {highlight && product ? (
            <>
              <Row style={{ marginTop: spacing.md, gap: spacing.md }}>
                <View style={{ flex: 1 }}>
                  <Txt variant="muted">{product.name[lang]}</Txt>
                  <Txt style={styles.heroPrice}>{highlight.s.best.price.toFixed(3)}</Txt>
                  <Txt variant="label" color={colors.textMuted}>
                    {t('currency')}/{t(`unit_${product.unit}` as TranslationKey)}
                  </Txt>
                </View>
                <View style={{ alignItems: 'center', gap: spacing.sm }}>
                  <ProductIcon product={product} size={60} />
                  <PriceChange pct={changePct(highlight.s.best)} />
                </View>
              </Row>
              <View style={styles.dash} />
              <Row style={{ gap: spacing.sm }}>
                <Ionicons name="storefront-outline" size={18} color={colors.primary} />
                <Txt variant="h3" style={{ flex: 1 }} numberOfLines={1}>
                  {highlight.s.best.market.name[lang]}
                </Txt>
                <Txt variant="small">{t('km', { km: roundKm(highlight.s.best.distance) })}</Txt>
              </Row>
              <Txt variant="small" style={{ marginTop: 4 }}>
                {t('updatedAt', { time: formatWhen(highlight.s.best.updatedAt, lang, t) })}
              </Txt>
            </>
          ) : (
            <Txt variant="muted" style={{ marginTop: spacing.md }}>
              {t('noPrices')}
            </Txt>
          )}
        </Pressable>
          </>
        )}

        {/* The four main actions */}
        <View style={[styles.grid, { flexDirection: row }]}>
          {actions.map((a) => (
            <Pressable
              key={a.key}
              onPress={() => router.push(a.href as never)}
              accessibilityRole="button"
              accessibilityLabel={t(a.title)}
              style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.98 }] }]}
            >
              <View>
                <IconCircle icon={a.icon} size={56} bg={a.key === 'alerts' && a.badge ? colors.warningBg : colors.primaryTint} color={a.key === 'alerts' && a.badge ? colors.warning : colors.primary} />
                {a.badge ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{a.badge > 9 ? '9+' : a.badge}</Text>
                  </View>
                ) : null}
              </View>
              <Txt variant="h3" center style={{ marginTop: spacing.md, fontSize: font.lg }}>
                {t(a.title)}
              </Txt>
              <Txt variant="small" center style={{ marginTop: 2 }}>
                {a.badge ? t('newAlerts', { n: a.badge }) : t(a.sub)}
              </Txt>
            </Pressable>
          ))}
        </View>

        {/* Today's summary */}
        <SectionTitle>{t('todaySummary')}</SectionTitle>
        <Card>
          <Row style={{ gap: spacing.md }}>
            <IconCircle icon="cube-outline" />
            <Txt variant="h3" style={{ flex: 1 }}>
              {t('productsInStock', { n: profile.stock.length })}
            </Txt>
          </Row>
          {lowCount ? (
            <Row style={{ gap: spacing.md, marginTop: spacing.md }}>
              <IconCircle icon="alert-circle-outline" color={colors.warning} bg={colors.warningBg} />
              <Txt variant="h3" style={{ flex: 1 }} color={colors.warning}>
                {t('lowStockCount', { n: lowCount })}
              </Txt>
            </Row>
          ) : null}
          {prices ? (
            <Row style={{ gap: spacing.md, marginTop: spacing.md }}>
              <IconCircle icon="time-outline" />
              <Txt variant="muted" style={{ flex: 1 }}>
                {t('updatedAt', { time: formatWhen(prices.fetchedAt, lang, t) })}
              </Txt>
            </Row>
          ) : null}
        </Card>
        {!COMMUNITY_PRICES && highlight && highlight.s.gain > 0.0005 && product ? (
          <Card style={{ marginTop: spacing.md, backgroundColor: colors.primary }}>
            <Row style={{ gap: spacing.md }}>
              <Ionicons name="bulb-outline" size={26} color={colors.sun} />
              <Txt color="#fff" style={{ flex: 1 }}>
                {product.name[lang]} — {t('moreThanNearest', { amount: formatPricePerUnit(highlight.s.gain, product.unit, t) })}
              </Txt>
            </Row>
          </Card>
        ) : null}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadow,
  },
  heroPrice: { fontSize: 46, fontWeight: '800', color: colors.text, lineHeight: 54 },
  dash: { borderBottomWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, marginVertical: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: spacing.lg, rowGap: spacing.md },
  tile: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    ...shadow,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.down,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    paddingHorizontal: 4,
  },
  badgeText: { color: '#fff', fontWeight: '800', fontSize: 12 },
});
