import React from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { Badge, Button, Card, Divider, EmptyState, Row, SectionTitle, Txt, useDir } from '../../components/ui';
import { PriceChange } from '../../components/domain';
import { useApp } from '../../store/AppContext';
import { marketById } from '../../data/markets';
import { productById } from '../../data/products';
import { changePct, quotesForMarket } from '../../services/prices';
import { formatWhen, weekdayName } from '../../services/format';
import { distanceKm, roundKm } from '../../services/geo';
import { colors, radius, spacing } from '../../theme';
import type { TranslationKey } from '../../i18n';
import { ProductIcon } from '../../components/ProductIcon';

export default function MarketDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, prices, location, settings, toggleFavorite } = useApp();
  const { chevron } = useDir();
  const market = marketById(id ?? '');
  if (!market) return <Screen title="" back><EmptyState icon="help" title="—" /></Screen>;

  const quotes = quotesForMarket(prices, market.id);
  const fav = settings.favoriteMarkets.includes(market.id);
  const openToday = market.days.includes(new Date().getDay());
  const dist = roundKm(distanceKm(location, market));
  const updated = quotes[0]?.updatedAt;

  const openMaps = () => {
    const label = encodeURIComponent(market.name[lang]);
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${market.lat},${market.lng}&q=${label}`
        : `geo:${market.lat},${market.lng}?q=${market.lat},${market.lng}(${label})`;
    Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${market.lat},${market.lng}`));
  };

  return (
    <Screen
      back
      title={market.name[lang]}
      right={
        <Pressable onPress={() => toggleFavorite(market.id)} hitSlop={10} accessibilityLabel={fav ? t('removeFavorite') : t('addFavorite')}>
          <Ionicons name={fav ? 'star' : 'star-outline'} size={28} color={fav ? colors.sun : '#fff'} />
        </Pressable>
      }
      headerContent={
        <Row style={{ gap: spacing.sm, justifyContent: 'center', marginTop: spacing.sm, flexWrap: 'wrap' }}>
          <Badge label={market.type === 'wholesale' ? t('wholesale') : t('retail')} color={colors.primary} bg="#fff" />
          <Badge label={t('km', { km: dist })} color={colors.primary} bg="#fff" />
          <Badge label={openToday ? t('open') : t('closedToday')} color={openToday ? colors.up : colors.down} bg={openToday ? colors.upBg : colors.downBg} />
        </Row>
      }
    >
      <Card style={{ marginTop: spacing.lg }}>
        <Row style={{ gap: spacing.md }}>
          <Ionicons name="calendar-outline" size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Txt variant="label">{t('marketDays')}</Txt>
            <Row style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const on = market.days.includes(d);
                return (
                  <View
                    key={d}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                      borderRadius: radius.sm,
                      backgroundColor: on ? colors.primary : colors.primaryTint,
                    }}
                  >
                    <Text style={{ color: on ? '#fff' : colors.textMuted, fontWeight: '700', fontSize: 12 }}>{weekdayName(d, lang)}</Text>
                  </View>
                );
              })}
            </Row>
          </View>
        </Row>
        <Divider />
        <Row style={{ gap: spacing.md, marginTop: spacing.md }}>
          <Ionicons name="time-outline" size={22} color={colors.primary} />
          <Txt variant="label" style={{ flex: 1 }}>
            {t('hours')}: {market.opens} – {market.closes}
          </Txt>
        </Row>
        <Button title={t('directions')} icon="navigate" variant="ghost" small onPress={openMaps} style={{ marginTop: spacing.lg }} />
      </Card>

      <SectionTitle>{t('allPricesHere')}</SectionTitle>
      {updated ? (
        <Txt variant="small" style={{ marginTop: -spacing.xs, marginBottom: spacing.sm }}>
          {t('updatedAt', { time: formatWhen(updated, lang, t) })}
        </Txt>
      ) : null}
      <Card style={{ paddingVertical: spacing.sm }}>
        {quotes.length === 0 ? <EmptyState icon="pricetags-outline" title={t('noPrices')} /> : null}
        {quotes.map((q, i) => {
          const p = productById(q.productId)!;
          const preferred = settings.preferredProducts.includes(p.id);
          return (
            <View key={q.productId}>
              {i > 0 ? <Divider /> : null}
              <Pressable onPress={() => router.push(`/product/${p.id}`)} style={{ paddingVertical: spacing.md }} accessibilityRole="button">
                <Row style={{ gap: spacing.md }}>
                  <ProductIcon product={p} size={30} />
                  <View style={{ flex: 1 }}>
                    <Txt variant="h3">
                      {p.name[lang]} {preferred ? '•' : ''}
                    </Txt>
                    <PriceChange pct={changePct(q)} compact />
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>{q.price.toFixed(3)}</Text>
                    <Txt variant="small">
                      {t('currency')}/{t(`unit_${p.unit}` as TranslationKey)}
                    </Txt>
                  </View>
                  <Ionicons name={chevron} size={18} color={colors.textMuted} />
                </Row>
              </Pressable>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}
