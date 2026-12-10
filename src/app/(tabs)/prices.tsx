import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { ProfileButton } from '../../components/ProfileButton';
import { PriceRow } from '../../components/PriceRow';
import { Badge, Button, Card, Chip, HScroll, EmptyState, Row, Segmented, Spacer, Txt } from '../../components/ui';
import { useApp } from '../../store/AppContext';
import { PRODUCTS, productById } from '../../data/products';
import { bestMarketFor, nearbyMarkets, quotesForMarket, quotesForProduct } from '../../services/prices';
import { formatPricePerUnit, formatWhen } from '../../services/format';
import { roundKm } from '../../services/geo';
import { COMMUNITY_PRICES, USE_DEMO_DATA } from '../../config';
import { CommunityPrices } from '../../components/CommunityPrices';
import { colors, font, radius, spacing } from '../../theme';
import { ProductIcon } from '../../components/ProductIcon';

type Mode = 'product' | 'market';

/** Prices tab: farmers' declared prices when a server is configured, otherwise the labelled demo prices. */
export default function Prices() {
  return COMMUNITY_PRICES ? <CommunityPrices /> : <MarketPrices />;
}

function MarketPrices() {
  const { t, lang, prices, settings, location, refreshing, refreshPrices, toggleFavorite } = useApp();
  const params = useLocalSearchParams<{ product?: string }>();
  const [mode, setMode] = useState<Mode>('product');
  const [favOnly, setFavOnly] = useState(false);

  const orderedProducts = useMemo(() => {
    const pref = settings.preferredProducts;
    return [...PRODUCTS].sort((a, b) => Number(pref.includes(b.id)) - Number(pref.includes(a.id)));
  }, [settings.preferredProducts]);

  const [productId, setProductId] = useState<string>(params.product ?? orderedProducts[0].id);
  useEffect(() => {
    if (params.product) setProductId(params.product);
  }, [params.product]);

  const product = productById(productId)!;
  const maxKm = settings.maxDistanceKm;

  const quotes = useMemo(() => {
    let list = quotesForProduct(prices, productId, location);
    const inRange = list.filter((q) => q.distance <= maxKm);
    list = inRange.length ? inRange : list.slice(0, 3);
    if (favOnly) list = list.filter((q) => settings.favoriteMarkets.includes(q.marketId));
    return list;
  }, [prices, productId, location, maxKm, favOnly, settings.favoriteMarkets]);

  const suggestion = bestMarketFor(prices, productId, location, maxKm);
  const maxPrice = quotes.reduce((m, q) => Math.max(m, q.price), 0);
  const markets = nearbyMarkets(location, maxKm);
  const today = new Date().getDay();

  return (
    <Screen title={t('pricesTitle')} right={<ProfileButton />} refreshing={refreshing} onRefresh={refreshPrices}>
      <Spacer h={spacing.lg} />
      <Segmented<Mode>
        value={mode}
        onChange={setMode}
        options={[
          { value: 'product', label: t('byProduct') },
          { value: 'market', label: t('byMarket') },
        ]}
      />

      {mode === 'product' ? (
        <>
          <HScroll style={{ marginTop: spacing.lg }}>
            {orderedProducts.map((p) => (
              <Chip key={p.id} label={p.name[lang]} icon={<ProductIcon product={p} size={18} />} selected={p.id === productId} onPress={() => setProductId(p.id)} />
            ))}
          </HScroll>

          {suggestion ? (
            <Card style={styles.bestCard}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt variant="label" color="rgba(255,255,255,0.85)">
                  {t('bestMarket')}
                </Txt>
                <ProductIcon product={product} size={40} />
              </Row>
              <Txt variant="title" color="#fff" style={{ fontSize: 34, fontWeight: '800' }}>
                {formatPricePerUnit(suggestion.best.price, product.unit, t)}
              </Txt>
              <Txt variant="h3" color="#fff" style={{ marginTop: 2 }}>
                {suggestion.best.market.name[lang]} · {t('km', { km: roundKm(suggestion.best.distance) })}
              </Txt>
              <View style={styles.sep} />
              <Txt color="rgba(255,255,255,0.92)" variant="body">
                {suggestion.gain > 0.0005
                  ? t('moreThanNearest', { amount: formatPricePerUnit(suggestion.gain, product.unit, t) })
                  : t('nearestIsBest')}
              </Txt>
              <Txt variant="small" color="rgba(255,255,255,0.75)" style={{ marginTop: 4 }}>
                {t('bestMarketText', { km: maxKm })} · {t('updatedAt', { time: formatWhen(suggestion.best.updatedAt, lang, t) })}
              </Txt>
            </Card>
          ) : null}

          <Row style={{ justifyContent: 'space-between', marginTop: spacing.xl, marginBottom: spacing.sm }}>
            <Txt variant="h2">{t('compareMarkets')}</Txt>
            <Pressable
              onPress={() => setFavOnly((v) => !v)}
              style={[styles.favToggle, favOnly && { backgroundColor: colors.sun }]}
              accessibilityRole="switch"
              accessibilityState={{ checked: favOnly }}
            >
              <Ionicons name={favOnly ? 'star' : 'star-outline'} size={16} color={favOnly ? colors.text : colors.textMuted} />
              <Text style={styles.favText}>{t('favoritesOnly')}</Text>
            </Pressable>
          </Row>

          {quotes.length ? (
            quotes.map((q) => <PriceRow key={q.marketId} q={q} maxPrice={maxPrice} isBest={suggestion?.best.marketId === q.marketId} />)
          ) : (
            <EmptyState icon="pricetags-outline" title={favOnly ? t('noMarketsNearby') : t('noPrices')} />
          )}

          <Button title={t('compareHistory')} icon="stats-chart" variant="ghost" onPress={() => router.push(`/product/${productId}`)} style={{ marginTop: spacing.md }} />
        </>
      ) : (
        <View style={{ marginTop: spacing.lg }}>
          {markets.map(({ market: m, distance }) => {
            const fav = settings.favoriteMarkets.includes(m.id);
            const openToday = m.days.includes(today);
            const count = quotesForMarket(prices, m.id).length;
            return (
              <Pressable key={m.id} onPress={() => router.push(`/market/${m.id}`)} style={styles.marketCard} accessibilityRole="button">
                <Row style={{ gap: spacing.md }}>
                  <View style={styles.marketIcon}>
                    <Ionicons name="storefront" size={24} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt variant="h3">{m.name[lang]}</Txt>
                    <Txt variant="small">
                      {m.city[lang]} · {t('km', { km: roundKm(distance) })} · {count} 🧺
                    </Txt>
                    <Row style={{ gap: spacing.sm, marginTop: 6 }}>
                      <Badge
                        label={openToday ? t('open') : t('closedToday')}
                        color={openToday ? colors.up : colors.down}
                        bg={openToday ? colors.upBg : colors.downBg}
                      />
                      <Txt variant="small">
                        {m.opens}–{m.closes}
                      </Txt>
                    </Row>
                  </View>
                  <Pressable onPress={() => toggleFavorite(m.id)} hitSlop={12} accessibilityLabel={fav ? t('removeFavorite') : t('addFavorite')}>
                    <Ionicons name={fav ? 'star' : 'star-outline'} size={26} color={fav ? colors.sun : colors.textMuted} />
                  </Pressable>
                </Row>
              </Pressable>
            );
          })}
        </View>
      )}

      {USE_DEMO_DATA ? (
        <Txt variant="small" center style={{ marginTop: spacing.xl }}>
          ⓘ {t('demoData')}
        </Txt>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bestCard: { backgroundColor: colors.primary, marginTop: spacing.lg, borderRadius: radius.xl, padding: spacing.xl },
  sep: { height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: spacing.md },
  favToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    minHeight: 36,
  },
  favText: { fontSize: font.xs, fontWeight: '700', color: colors.text },
  marketCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.sm },
  marketIcon: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
});
