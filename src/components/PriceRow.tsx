import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { productById } from '../data/products';
import { changePct, type MarketQuote } from '../services/prices';
import { formatWhen } from '../services/format';
import { roundKm } from '../services/geo';
import { colors, font, radius, spacing } from '../theme';
import { Badge, Row, Txt, useDir } from './ui';
import { PriceChange } from './domain';
import type { TranslationKey } from '../i18n';

/** One market's price for a product: name, distance, update time, change and price. */
export function PriceRow({ q, isBest, maxPrice }: { q: MarketQuote; isBest?: boolean; maxPrice?: number }) {
  const { t, lang, settings, toggleFavorite } = useApp();
  const { row } = useDir();
  const product = productById(q.productId)!;
  const fav = settings.favoriteMarkets.includes(q.marketId);
  const pct = changePct(q);
  const share = maxPrice ? Math.max(0.15, q.price / maxPrice) : 0;

  return (
    <Pressable
      onPress={() => router.push(`/market/${q.marketId}`)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, isBest && styles.best, pressed && { opacity: 0.9 }]}
    >
      <Row style={{ alignItems: 'flex-start', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Row style={{ gap: spacing.sm, flexWrap: 'wrap' }}>
            <Txt variant="h3" numberOfLines={2} style={{ flexShrink: 1 }}>
              {q.market.name[lang]}
            </Txt>
            {isBest ? <Badge label="★" color="#fff" bg={colors.primary} /> : null}
          </Row>
          <Row style={{ gap: spacing.md, marginTop: 4 }}>
            <Row style={{ gap: 4 }}>
              <Ionicons name="navigate-outline" size={14} color={colors.textMuted} />
              <Txt variant="small">{t('km', { km: roundKm(q.distance) })}</Txt>
            </Row>
            <Row style={{ gap: 4 }}>
              <Ionicons name="time-outline" size={14} color={colors.textMuted} />
              <Txt variant="small">{formatWhen(q.updatedAt, lang, t)}</Txt>
            </Row>
          </Row>
        </View>
        <Pressable
          onPress={() => toggleFavorite(q.marketId)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={fav ? t('removeFavorite') : t('addFavorite')}
        >
          <Ionicons name={fav ? 'star' : 'star-outline'} size={26} color={fav ? colors.sun : colors.textMuted} />
        </Pressable>
      </Row>
      <Row style={{ marginTop: spacing.md, justifyContent: 'space-between' }}>
        <PriceChange pct={pct} />
        <Row style={{ gap: 4, alignItems: 'baseline' }}>
          <Txt style={styles.price}>{q.price.toFixed(3)}</Txt>
          <Txt variant="small">
            {t('currency')}/{t(`unit_${product.unit}` as TranslationKey)}
          </Txt>
        </Row>
      </Row>
      {maxPrice ? (
        <View style={[styles.track, { flexDirection: row }]}>
          <View style={[styles.fill, { width: `${share * 100}%` }, isBest && { backgroundColor: colors.primary }]} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  best: { borderColor: colors.primary },
  price: { fontSize: font.xl, fontWeight: '800', color: colors.text },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.primaryTint, marginTop: spacing.md, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.primarySoft },
});
