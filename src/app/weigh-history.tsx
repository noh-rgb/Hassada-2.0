import React from 'react';
import { View } from 'react-native';
import { Screen } from '../components/Screen';
import { Badge, Card, Divider, EmptyState, Row, Txt } from '../components/ui';
import { useApp } from '../store/AppContext';
import { productById } from '../data/products';
import { formatQty, formatWhen, trimNumber } from '../services/format';
import { colors, spacing } from '../theme';
import { ProductIcon } from '../components/ProductIcon';

export default function WeighHistory() {
  const { t, lang, profile } = useApp();
  const total = profile.weighings.reduce((s, w) => s + w.weight, 0);
  return (
    <Screen
      back
      title={t('weighHistory')}
      headerContent={
        profile.weighings.length ? (
          <Txt center color="#fff" variant="title" style={{ marginTop: spacing.sm }}>
            {trimNumber(total, 1)} {t('unit_kg')}
          </Txt>
        ) : null
      }
    >
      {profile.weighings.length === 0 ? (
        <EmptyState icon="scale-outline" title={t('noWeighings')} />
      ) : (
        <Card style={{ marginTop: spacing.lg, paddingVertical: spacing.sm }}>
          {profile.weighings.map((w, i) => {
            const p = productById(w.productId);
            return (
              <View key={w.id}>
                {i > 0 ? <Divider /> : null}
                <Row style={{ gap: spacing.md, paddingVertical: spacing.md }}>
                  <ProductIcon product={p} size={28} />
                  <View style={{ flex: 1 }}>
                    <Txt variant="h3">{p?.name[lang]}</Txt>
                    <Txt variant="small">{formatWhen(w.at, lang, t)}</Txt>
                    <View style={{ marginTop: 4, alignSelf: 'flex-start' }}>
                      <Badge
                        label={w.addedToStock ? t('addedToStock') : t('notAddedToStock')}
                        color={w.addedToStock ? colors.up : colors.textMuted}
                        bg={w.addedToStock ? colors.upBg : colors.primaryTint}
                      />
                    </View>
                  </View>
                  <Txt variant="h2">{formatQty(w.weight, 'kg', t)}</Txt>
                </Row>
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}
