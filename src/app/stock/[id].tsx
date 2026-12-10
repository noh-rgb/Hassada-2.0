import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '../../components/Screen';
import { Badge, Button, Card, Divider, EmptyState, IconCircle, Row, SectionTitle, Txt, type IconName } from '../../components/ui';
import { QuantityModal, useToast } from '../../components/domain';
import { useApp } from '../../store/AppContext';
import { productById } from '../../data/products';
import { bestMarketFor } from '../../services/prices';
import { formatPrice, formatQty, formatWhen, trimNumber } from '../../services/format';
import { colors, spacing } from '../../theme';
import type { MovementType } from '../../store/types';
import { ProductIcon } from '../../components/ProductIcon';

type Mode = 'add' | 'sale' | 'adjust' | 'threshold';

const MOVE_ICON: Record<MovementType, { icon: IconName; color: string; bg: string }> = {
  add: { icon: 'add', color: colors.primary, bg: colors.primaryTint },
  weigh: { icon: 'scale', color: colors.primary, bg: colors.primaryTint },
  sale: { icon: 'cash', color: colors.up, bg: colors.upBg },
  adjust: { icon: 'create', color: colors.info, bg: colors.infoBg },
};

export default function StockItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, profile, stockOf, prices, location, settings, addStock, recordSale, setQuantity, setThreshold, removeStockItem } = useApp();
  const [mode, setMode] = useState<Mode | null>(null);
  const toast = useToast();
  const product = productById(id ?? '');
  const item = stockOf(id ?? '');

  if (!product) return <Screen back title="—"><EmptyState icon="help" title="—" /></Screen>;

  const qty = item?.qty ?? 0;
  const threshold = item?.threshold ?? product.lowStock;
  const low = qty <= threshold;
  const history = profile.movements.filter((m) => m.productId === product.id);
  const earned = history.filter((m) => m.type === 'sale' && m.unitPrice).reduce((s, m) => s + Math.abs(m.qty) * (m.unitPrice ?? 0), 0);
  const nearest = bestMarketFor(prices, product.id, location, settings.maxDistanceKm)?.nearest.price;

  const confirmRemove = () =>
    Alert.alert(t('removeFromStock'), t('removeConfirm', { product: product.name[lang] }), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: () => {
          removeStockItem(product.id);
          router.back();
        },
      },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <Screen
        back
        title={product.name[lang]}
        headerContent={
          <View style={{ alignItems: 'center', marginTop: spacing.sm }}>
            <View style={{ width: 76, height: 76, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
              <ProductIcon product={product} size={48} />
            </View>
            <Txt variant="title" color="#fff" center style={{ fontSize: 40, fontWeight: '800' }}>
              {formatQty(qty, product.unit, t)}
            </Txt>
            {low ? <Badge label={t('lowStock')} color={colors.warning} bg={colors.warningBg} /> : <Txt color="rgba(255,255,255,0.8)">{t('inStock')}</Txt>}
          </View>
        }
      >
        <View style={styles.actions}>
          <Button title={t('addQuantity')} icon="add-circle" onPress={() => setMode('add')} style={styles.action} />
          <Button title={t('recordSale')} icon="cash" variant="secondary" onPress={() => setMode('sale')} disabled={qty <= 0} style={styles.action} />
          {product.unit === 'kg' ? (
            <Button title={t('weighIt')} icon="scale" variant="ghost" onPress={() => router.push(`/weigh?product=${product.id}`)} style={styles.action} />
          ) : null}
          <Button title={t('editQuantity')} icon="create-outline" variant="ghost" onPress={() => setMode('adjust')} style={styles.action} />
        </View>

        <Card style={{ marginTop: spacing.lg }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="label">{t('lowStockLimit')}</Txt>
            <Button small variant="ghost" title={formatQty(threshold, product.unit, t)} icon="notifications-outline" onPress={() => setMode('threshold')} />
          </Row>
          {earned > 0 ? (
            <>
              <Divider />
              <Row style={{ justifyContent: 'space-between', marginTop: spacing.md }}>
                <Txt variant="label">{t('earned')}</Txt>
                <Txt variant="h2" color={colors.up}>
                  {formatPrice(earned, t)}
                </Txt>
              </Row>
            </>
          ) : null}
        </Card>

        <SectionTitle>{t('stockHistory')}</SectionTitle>
        <Card style={{ paddingVertical: spacing.sm }}>
          {history.length === 0 ? (
            <Txt variant="muted" center style={{ paddingVertical: spacing.lg }}>
              {t('noHistory')}
            </Txt>
          ) : (
            history.slice(0, 40).map((m, i) => {
              const style = MOVE_ICON[m.type];
              return (
                <View key={m.id}>
                  {i > 0 ? <Divider /> : null}
                  <Row style={{ gap: spacing.md, paddingVertical: spacing.md }}>
                    <IconCircle icon={style.icon} color={style.color} bg={style.bg} size={40} />
                    <View style={{ flex: 1 }}>
                      <Txt variant="h3">{t(`mov_${m.type}`)}</Txt>
                      <Txt variant="small">
                        {formatWhen(m.at, lang, t)}
                        {m.unitPrice ? ` · ${formatPrice(m.unitPrice, t)}` : ''}
                      </Txt>
                    </View>
                    <Txt variant="h3" color={m.qty >= 0 ? colors.primary : colors.down}>
                      {m.qty >= 0 ? '+' : '−'}
                      {trimNumber(Math.abs(m.qty), 2)} {t(`unit_${product.unit}`)}
                    </Txt>
                  </Row>
                </View>
              );
            })
          )}
        </Card>

        {item ? <Button title={t('removeFromStock')} icon="trash-outline" variant="danger" onPress={confirmRemove} style={{ marginTop: spacing.xl }} /> : null}
      </Screen>

      <QuantityModal
        visible={mode !== null}
        product={product}
        title={
          mode === 'sale' ? t('recordSale') : mode === 'adjust' ? t('editQuantity') : mode === 'threshold' ? t('lowStockLimit') : t('addQuantity')
        }
        label={mode === 'sale' ? t('quantitySold', { unit: t(`unit_${product.unit}`) }) : undefined}
        initial={mode === 'adjust' ? qty : mode === 'threshold' ? threshold : undefined}
        max={mode === 'sale' ? qty : undefined}
        withPrice={mode === 'sale'}
        suggestedPrice={mode === 'sale' ? nearest : undefined}
        onClose={() => setMode(null)}
        onSubmit={({ qty: q, price }) => {
          if (mode === 'add') addStock(product.id, q);
          if (mode === 'sale') recordSale(product.id, q, price);
          if (mode === 'adjust') setQuantity(product.id, q);
          if (mode === 'threshold') setThreshold(product.id, q);
          setMode(null);
          toast.show(t('saved'));
        }}
      />
      {toast.node}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
  action: { flexGrow: 1, flexBasis: '45%' },
});
