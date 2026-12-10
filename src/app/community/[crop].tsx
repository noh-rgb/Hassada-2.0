import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { RangeChart } from '../../components/CommunityPrice';
import { MiniChart } from '../../components/domain';
import { ProductIcon } from '../../components/ProductIcon';
import { Button, Card, Divider, EmptyState, Row, SectionTitle, Txt } from '../../components/ui';
import { useApp } from '../../store/AppContext';
import { fetchHistory, productForCrop, type CommunityPrice } from '../../services/community';
import { governorateKey } from '../../services/api';
import { formatDay, formatWhen } from '../../services/format';
import type { Unit } from '../../data/products';
import { colors, spacing } from '../../theme';
import type { TranslationKey } from '../../i18n';

/** One product: today's estimate, and the daily median / Q1–Q3 / declarations over 30 days. */
export default function CommunityProduct() {
  const params = useLocalSearchParams<{ crop: string; unit?: string; scope?: string }>();
  const crop = decodeURIComponent(params.crop ?? '');
  const unit = (params.unit as Unit) || 'kg';
  const { t, lang, community, settings } = useApp();
  const [history, setHistory] = useState<CommunityPrice[] | null>(null);
  const [minCount, setMinCount] = useState(community?.min_contributions ?? 3);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchHistory(crop, unit, 30, params.scope === 'mine' ? governorateKey(settings.location?.regionId) : undefined)
      .then((r) => {
        setHistory(r.history);
        setMinCount(r.min_contributions);
      })
      .catch(() => setFailed(true));
  }, [crop, unit, params.scope, settings.location?.regionId]);

  const fromList = community?.prices.find((p) => p.crop === crop && p.unit === unit);
  const today = (history ?? []).find((h) => h.date === community?.date) ?? fromList;
  const info = fromList ?? history?.[0];
  const product = info ? productForCrop({ ...info, key: info.crop }) : undefined;
  const unitLabel = t(`unit_${unit}` as TranslationKey);
  const price = (v: number | null | undefined) => (v === null || v === undefined ? '—' : v.toFixed(3));

  // 30 slots, oldest first, so empty days show as gaps.
  const slots: CommunityPrice[] = [];
  if (history) {
    const byDate = new Map(history.map((h) => [h.date, h]));
    const end = new Date(community?.date ?? new Date().toISOString().slice(0, 10));
    for (let i = 29; i >= 0; i--) {
      const d = new Date(end);
      d.setDate(end.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      slots.push(byDate.get(key) ?? ({ date: key, status: 'none', contributions: 0 } as CommunityPrice));
    }
  }
  const hasChart = slots.some((s) => s.status === 'ok');

  return (
    <Screen
      back
      title={product?.name[lang] ?? crop}
      headerContent={
        <View style={{ alignItems: 'center', marginTop: spacing.sm }}>
          <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <ProductIcon product={product} size={40} />
          </View>
          <Txt variant="small" color="rgba(255,255,255,0.85)" style={{ marginTop: spacing.sm }}>
            {t('estimateToday')} · {t('medianPrice')}
          </Txt>
          {today?.status === 'ok' ? (
            <>
              <Txt variant="title" center color="#fff" style={{ fontSize: 36, fontWeight: '800' }}>
                {price(today.median)} {t('currency')}/{unitLabel}
              </Txt>
              <Txt center color="rgba(255,255,255,0.9)">
                {t('rangeQ', { q1: price(today.q1), q3: price(today.q3) })} · {t('contributionsCount', { n: today.contributions })}
              </Txt>
            </>
          ) : (
            <Txt variant="h3" center color="#fff" style={{ marginTop: 4 }}>
              {today?.status === 'insufficient' ? t('insufficientData', { n: today.contributions, min: minCount }) : t('noDataToday')}
            </Txt>
          )}
        </View>
      }
      footer={<Button title={t('declareTitle')} icon="create-outline" onPress={() => router.push('/declare')} />}
    >
      <Card style={{ marginTop: spacing.lg, backgroundColor: colors.infoBg }}>
        <Row style={{ gap: spacing.sm, alignItems: 'flex-start' }}>
          <Ionicons name="people-outline" size={20} color={colors.info} />
          <Txt variant="small" color={colors.text} style={{ flex: 1 }}>
            {t('communityNote')}
          </Txt>
        </Row>
      </Card>

      {today?.status === 'ok' ? (
        <>
          <SectionTitle>{t('estimateToday')}</SectionTitle>
          <Card>
            {[
              [t('medianPrice'), price(today.median)],
              [t('q1Label'), price(today.q1)],
              [t('q3Label'), price(today.q3)],
              [t('lowestHighest'), `${price(today.min)} – ${price(today.max)}`],
            ].map(([label, value], i) => (
              <View key={label}>
                {i > 0 ? <Divider /> : null}
                <Row style={{ justifyContent: 'space-between', paddingVertical: spacing.sm }}>
                  <Txt variant="label">{label}</Txt>
                  <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                    {value} {t('currency')}/{unitLabel}
                  </Text>
                </Row>
              </View>
            ))}
            <Divider />
            <Txt variant="small" style={{ marginTop: spacing.sm }}>
              {t('contributionsCount', { n: today.contributions })}
              {today.updated_at ? ` · ${t('updatedAt', { time: formatWhen(today.updated_at, lang, t) })}` : ''}
            </Txt>
            {today.outliers ? (
              <Txt variant="small" color={colors.warning} style={{ marginTop: 4 }}>
                {t('outliersNote', { n: today.outliers })}
              </Txt>
            ) : null}
          </Card>
        </>
      ) : null}

      <SectionTitle>{t('historyTitle')}</SectionTitle>
      <Card>
        {failed ? (
          <EmptyState icon="cloud-offline-outline" title={t('errServer')} />
        ) : !history ? (
          <ActivityIndicator color={colors.primary} />
        ) : !hasChart ? (
          <Txt variant="muted" center style={{ paddingVertical: spacing.lg }}>
            {t('noPriceHistory')}
          </Txt>
        ) : (
          <>
            <RangeChart days={slots} />
            <Row style={{ justifyContent: 'space-between', marginTop: spacing.sm }}>
              <Txt variant="small">{formatDay(`${slots[0].date}T12:00:00`, lang, t)}</Txt>
              <Txt variant="small">{t('today')}</Txt>
            </Row>
            <Txt variant="small" center style={{ marginTop: spacing.sm }}>
              {t('historyLegend')}
            </Txt>
            <Divider />
            <Txt variant="label" style={{ marginTop: spacing.md, marginBottom: spacing.sm }}>
              {t('contributionsCount', { n: '' }).trim()}
            </Txt>
            <MiniChart values={slots.map((s) => s.contributions ?? 0)} height={60} />
          </>
        )}
      </Card>
    </Screen>
  );
}
