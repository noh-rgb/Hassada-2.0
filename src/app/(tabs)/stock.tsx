import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { ProfileButton } from '../../components/ProfileButton';
import { Badge, Button, EmptyState, Row, SectionTitle, Txt } from '../../components/ui';
import { QuantityModal, useToast } from '../../components/domain';
import { useApp } from '../../store/AppContext';
import { productById, type Product } from '../../data/products';
import { bestMarketFor } from '../../services/prices';
import { formatQty, trimNumber } from '../../services/format';
import { colors, font, radius, shadow, spacing } from '../../theme';
import { COMMUNITY_PRICES } from '../../config';
import { cropKeyOf } from '../../services/community';
import { ProductIcon } from '../../components/ProductIcon';

type Sheet = { mode: 'add' | 'sale'; product: Product } | null;

export default function Stock() {
  const { t, lang, profile, prices, community, location, settings, addStock, recordSale } = useApp();
  const [sheet, setSheet] = useState<Sheet>(null);
  const toast = useToast();

  const nearestPrice = (id: string) =>
    COMMUNITY_PRICES
      ? community?.prices.find((p) => p.crop === cropKeyOf(id) && p.unit === productById(id)?.unit && p.status === 'ok')?.median ?? 0
      : bestMarketFor(prices, id, location, settings.maxDistanceKm)?.nearest.price ?? productById(id)?.basePrice ?? 0;

  const items = [...profile.stock].sort((a, b) => Number(b.qty <= b.threshold) - Number(a.qty <= a.threshold));
  const totalKg = profile.stock.filter((s) => productById(s.productId)?.unit === 'kg').reduce((s, i) => s + i.qty, 0);
  const value = profile.stock.reduce((s, i) => s + i.qty * nearestPrice(i.productId), 0);
  const lowCount = profile.stock.filter((s) => s.qty <= s.threshold).length;

  const stats = [
    { label: t('totalProducts'), value: String(profile.stock.length), icon: '🧺' },
    { label: t('totalWeight'), value: trimNumber(totalKg, 1), icon: '⚖️' },
    { label: `${t('estValue')} (${t('currency')})`, value: value >= 1000 ? `${trimNumber(value / 1000, 1)}k` : trimNumber(value, 0), icon: '💰' },
  ];

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title={t('stockTitle')}
        right={<ProfileButton />}
        overlap={40}
        headerContent={<View style={{ height: spacing.sm }} />}
        footer={<Button title={t('addProduct')} icon="add-circle" onPress={() => router.push('/stock/add')} />}
      >
        <Row style={{ gap: spacing.sm }}>
          {stats.map((s) => (
            <View key={s.label} style={styles.stat}>
              <Text style={{ fontSize: 22 }}>{s.icon}</Text>
              <Text style={styles.statValue}>{s.value}</Text>
              <Txt variant="small" center numberOfLines={2}>
                {s.label}
              </Txt>
            </View>
          ))}
        </Row>

        {lowCount ? (
          <Row style={styles.lowBanner}>
            <Ionicons name="alert-circle" size={22} color={colors.warning} />
            <Txt variant="label" style={{ flex: 1, marginHorizontal: spacing.sm }}>
              {t('lowStockCount', { n: lowCount })}
            </Txt>
          </Row>
        ) : null}

        {items.length === 0 ? (
          <EmptyState icon="cube-outline" title={t('emptyStock')} text={t('emptyStockText')} />
        ) : (
          <>
            <SectionTitle>{t('inStock')}</SectionTitle>
            {items.map((item) => {
              const p = productById(item.productId);
              if (!p) return null;
              const low = item.qty <= item.threshold;
              const ratio = Math.min(1, item.qty / Math.max(item.threshold * 3, 1));
              return (
                <Pressable key={item.productId} onPress={() => router.push(`/stock/${p.id}`)} style={[styles.item, low && { borderColor: colors.warning }]} accessibilityRole="button">
                  <Row style={{ gap: spacing.md }}>
                    <View style={styles.emoji}>
                      <ProductIcon product={p} size={30} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Row style={{ gap: spacing.sm }}>
                        <Txt variant="h3" style={{ flexShrink: 1 }}>
                          {p.name[lang]}
                        </Txt>
                        {low ? <Badge label={t('lowStockBadge')} color={colors.warning} bg={colors.warningBg} /> : null}
                      </Row>
                      <Txt style={styles.qty}>{formatQty(item.qty, p.unit, t)}</Txt>
                    </View>
                  </Row>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${Math.round(ratio * 100)}%` as `${number}%` }, low && { backgroundColor: colors.warning }]} />
                  </View>
                  <Row style={{ gap: spacing.sm, marginTop: spacing.md }}>
                    <Button small variant="ghost" icon="add" title={t('addQuantity')} onPress={() => setSheet({ mode: 'add', product: p })} style={{ flex: 1 }} />
                    <Button small variant="secondary" icon="cash-outline" title={t('recordSale')} onPress={() => setSheet({ mode: 'sale', product: p })} style={{ flex: 1 }} disabled={item.qty <= 0} />
                  </Row>
                </Pressable>
              );
            })}
          </>
        )}
      </Screen>

      {sheet ? (
        <QuantityModal
          visible
          product={sheet.product}
          title={sheet.mode === 'add' ? t('addQuantity') : t('recordSale')}
          label={sheet.mode === 'sale' ? t('quantitySold', { unit: t(`unit_${sheet.product.unit}`) }) : undefined}
          withPrice={sheet.mode === 'sale'}
          suggestedPrice={sheet.mode === 'sale' ? nearestPrice(sheet.product.id) : undefined}
          max={sheet.mode === 'sale' ? profile.stock.find((s) => s.productId === sheet.product.id)?.qty : undefined}
          onClose={() => setSheet(null)}
          onSubmit={({ qty, price }) => {
            if (sheet.mode === 'add') addStock(sheet.product.id, qty);
            else recordSale(sheet.product.id, qty, price);
            setSheet(null);
            toast.show(t('saved'));
          }}
        />
      ) : null}
      {toast.node}
    </View>
  );
}

const styles = StyleSheet.create({
  stat: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: 'center',
    ...shadow,
  },
  statValue: { fontSize: font.xl, fontWeight: '800', color: colors.text, marginVertical: 2 },
  lowBanner: { backgroundColor: colors.warningBg, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.lg },
  item: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  emoji: { width: 60, height: 60, borderRadius: radius.md, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  qty: { fontSize: font.xl, fontWeight: '800', color: colors.text, marginTop: 2 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.primaryTint, marginTop: spacing.md, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
});
