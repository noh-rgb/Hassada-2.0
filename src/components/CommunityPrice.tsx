import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { productForCrop, type CommunityPrice } from '../services/community';
import { formatWhen } from '../services/format';
import { colors, font, radius, spacing } from '../theme';
import { Badge, Row, Txt, useDir } from './ui';
import { ProductIcon } from './ProductIcon';
import type { TranslationKey } from '../i18n';

const unitKey = (u: string) => `unit_${u}` as TranslationKey;

/** One product's estimate of the day: median, Q1–Q3, number of declarations, last update. */
export function CommunityPriceCard({ p, minCount }: { p: CommunityPrice; minCount: number }) {
  const { t, lang } = useApp();
  const product = productForCrop({ ...p, key: p.crop });
  const unit = t(unitKey(p.unit));
  return (
    <Pressable
      onPress={() => router.push(`/community/${encodeURIComponent(p.crop)}?unit=${p.unit}`)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
    >
      <Row style={{ gap: spacing.md }}>
        <View style={styles.icon}>
          <ProductIcon product={product} size={30} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt variant="h3" numberOfLines={1}>
            {product.name[lang]}
          </Txt>
          <Txt variant="small">{t(`category_${p.category}` as TranslationKey)}</Txt>
        </View>
        {p.status === 'ok' && p.median !== null ? (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.price}>{p.median.toFixed(3)}</Text>
            <Txt variant="small">
              {t('currency')}/{unit}
            </Txt>
          </View>
        ) : (
          <Text style={[styles.price, { color: colors.border }]}>—</Text>
        )}
      </Row>

      {p.status === 'ok' && p.q1 !== null && p.q3 !== null ? (
        <Row style={{ marginTop: spacing.md, justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm }}>
          <Txt variant="small" color={colors.text}>
            {t('rangeQ', { q1: p.q1.toFixed(3), q3: p.q3.toFixed(3) })}
          </Txt>
          <Badge label={t('contributionsCount', { n: p.contributions })} color={colors.primary} bg={colors.primaryTint} />
        </Row>
      ) : (
        <Row style={{ marginTop: spacing.md, gap: spacing.sm }}>
          <Ionicons name={p.status === 'insufficient' ? 'hourglass-outline' : 'information-circle-outline'} size={16} color={colors.textMuted} />
          <Txt variant="small" style={{ flex: 1 }}>
            {p.status === 'insufficient' ? t('insufficientData', { n: p.contributions, min: minCount }) : `${t('noDataToday')} · ${t('beFirst')}`}
          </Txt>
        </Row>
      )}
      {p.updated_at ? (
        <Txt variant="small" style={{ marginTop: 4 }}>
          {t('updatedAt', { time: formatWhen(p.updated_at, lang, t) })}
        </Txt>
      ) : null}
    </Pressable>
  );
}

/** Daily range chart: a bar from Q1 to Q3 with the median as a dot. Days without an estimate stay empty. */
export function RangeChart({ days, height = 150 }: { days: CommunityPrice[]; height?: number }) {
  const { isRTL } = useDir();
  const ok = days.filter((d) => d.status === 'ok' && d.q1 !== null && d.q3 !== null && d.median !== null);
  if (!ok.length) return null;
  const lo = Math.min(...ok.map((d) => d.q1!));
  const hi = Math.max(...ok.map((d) => d.q3!));
  const span = hi - lo || 1;
  const y = (v: number) => 8 + ((v - lo) / span) * (height - 24);
  const data = isRTL ? [...days].reverse() : days;
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 3 }} accessibilityRole="image">
      {data.map((d, i) => {
        const has = d.status === 'ok' && d.q1 !== null && d.q3 !== null && d.median !== null;
        return (
          <View key={`${d.date}-${i}`} style={{ flex: 1, height, justifyContent: 'flex-end', alignItems: 'center' }}>
            {has ? (
              <>
                <View
                  style={{
                    position: 'absolute',
                    bottom: y(d.q1!),
                    height: Math.max(4, y(d.q3!) - y(d.q1!)),
                    width: '70%',
                    maxWidth: 14,
                    borderRadius: 4,
                    backgroundColor: colors.primarySoft,
                  }}
                />
                <View
                  style={{
                    position: 'absolute',
                    bottom: y(d.median!) - 4,
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: colors.primary,
                  }}
                />
              </>
            ) : (
              <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 6 }} />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.sm },
  icon: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  price: { fontSize: font.xl, fontWeight: '800', color: colors.text },
});
