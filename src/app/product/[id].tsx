import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Screen } from '../../components/Screen';
import { PriceRow } from '../../components/PriceRow';
import { Card, Chip, EmptyState, HScroll, Row, SectionTitle, Spacer, Txt } from '../../components/ui';
import { MiniChart, PriceChange } from '../../components/domain';
import { useApp } from '../../store/AppContext';
import { productById } from '../../data/products';
import { changePct, quotesForProduct } from '../../services/prices';
import { formatPricePerUnit, formatWhen } from '../../services/format';
import { colors, spacing } from '../../theme';
import { productEmojiText } from '../../components/ProductIcon';

export default function ProductPrices() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, prices, location, settings } = useApp();
  const product = productById(id ?? '');

  const all = useMemo(() => quotesForProduct(prices, id ?? '', location), [prices, id, location]);
  const defaultMarket =
    all.find((q) => settings.favoriteMarkets.includes(q.marketId))?.marketId ?? all[0]?.marketId ?? '';
  const [marketId, setMarketId] = useState(defaultMarket);
  const selected = all.find((q) => q.marketId === marketId) ?? all[0];

  if (!product) return <Screen title="" back><EmptyState icon="help" title="—" /></Screen>;

  const byPrice = [...all].sort((a, b) => b.price - a.price);
  const hist = selected?.history ?? [];
  const hi = hist.length ? Math.max(...hist) : 0;
  const lo = hist.length ? Math.min(...hist) : 0;
  const avg = hist.length ? hist.reduce((s, v) => s + v, 0) / hist.length : 0;

  return (
    <Screen
      back
      title={`${productEmojiText(product)}  ${product.name[lang]}`.trim()}
      headerContent={
        selected ? (
          <View style={{ alignItems: 'center', marginTop: spacing.md }}>
            <Txt variant="title" color="#fff" center style={{ fontSize: 36, fontWeight: '800' }}>
              {formatPricePerUnit(selected.price, product.unit, t)}
            </Txt>
            <Txt center color="rgba(255,255,255,0.85)">
              {selected.market.name[lang]}
            </Txt>
            <View style={{ marginTop: spacing.sm }}>
              <PriceChange pct={changePct(selected)} />
            </View>
          </View>
        ) : null
      }
    >
      {all.length === 0 ? (
        <EmptyState icon="pricetags-outline" title={t('noPrices')} />
      ) : (
        <>
          <HScroll style={{ marginTop: spacing.lg }}>
            {all.map((q) => (
              <Chip key={q.marketId} label={q.market.name[lang]} selected={q.marketId === selected?.marketId} onPress={() => setMarketId(q.marketId)} />
            ))}
          </HScroll>

          <SectionTitle>{t('priceHistory')}</SectionTitle>
          <Card>
            <MiniChart values={hist} />
            <Row style={{ justifyContent: 'space-between', marginTop: spacing.sm }}>
              <Txt variant="small">{t('daysAgo14')}</Txt>
              <Txt variant="small">{t('today')}</Txt>
            </Row>
            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: spacing.md }} />
            <Row style={{ justifyContent: 'space-between' }}>
              {[
                { label: t('highest'), v: hi, color: colors.up },
                { label: t('average'), v: avg, color: colors.text },
                { label: t('lowest'), v: lo, color: colors.down },
              ].map((s) => (
                <View key={s.label} style={{ alignItems: 'center', flex: 1 }}>
                  <Txt variant="small" center>
                    {s.label}
                  </Txt>
                  <Text style={{ fontSize: 18, fontWeight: '800', color: s.color }}>{s.v.toFixed(3)}</Text>
                </View>
              ))}
            </Row>
            {selected ? (
              <Txt variant="small" center style={{ marginTop: spacing.md }}>
                {t('updatedAt', { time: formatWhen(selected.updatedAt, lang, t) })}
              </Txt>
            ) : null}
          </Card>

          <SectionTitle>{t('compareMarkets')}</SectionTitle>
          {byPrice.map((q, i) => (
            <PriceRow key={q.marketId} q={q} maxPrice={byPrice[0].price} isBest={i === 0} />
          ))}
          <Spacer />
        </>
      )}
    </Screen>
  );
}
