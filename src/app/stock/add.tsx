import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../../components/Screen';
import { IconCircle, Row, SectionTitle, Txt, useDir } from '../../components/ui';
import { ProductGrid, QuantityModal } from '../../components/domain';
import { useApp } from '../../store/AppContext';
import { allProducts, productById } from '../../data/products';
import { colors, radius, shadow, spacing } from '../../theme';
import { Ionicons } from '@expo/vector-icons';

export default function AddStock() {
  const { t, settings, addStock } = useApp();
  const { chevron } = useDir();
  const [selected, setSelected] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const product = selected ? productById(selected) : undefined;

  // Farmer's own products first.
  const ordered = allProducts().sort(
    (a, b) => Number(settings.preferredProducts.includes(b.id)) - Number(settings.preferredProducts.includes(a.id)),
  );

  return (
    <View style={{ flex: 1 }}>
      <Screen back title={t('addProduct')}>
        <SectionTitle>{t('chooseProduct')}</SectionTitle>
        <ProductGrid multi={false} products={ordered} selected={selected ? [selected] : []} onToggle={(id) => setSelected(id)} onAdd={(p) => setSelected(p.id)} />

        {product ? (
          <>
            <SectionTitle>{t('howToAdd')}</SectionTitle>
            <Pressable style={styles.option} onPress={() => setTyping(true)} accessibilityRole="button">
              <Row style={{ gap: spacing.md }}>
                <IconCircle icon="keypad" size={52} />
                <Txt variant="h3" style={{ flex: 1 }}>
                  {t('typeQuantity')}
                </Txt>
                <Ionicons name={chevron} size={22} color={colors.textMuted} />
              </Row>
            </Pressable>
            <Pressable
              style={[styles.option, product.unit !== 'kg' && { opacity: 0.45 }]}
              disabled={product.unit !== 'kg'}
              onPress={() => router.replace(`/weigh?product=${product.id}`)}
              accessibilityRole="button"
            >
              <Row style={{ gap: spacing.md }}>
                <IconCircle icon="scale" size={52} />
                <View style={{ flex: 1 }}>
                  <Txt variant="h3">{t('weighIt')}</Txt>
                  {product.unit !== 'kg' ? <Txt variant="small">{t('onlyKg')}</Txt> : null}
                </View>
                <Ionicons name={chevron} size={22} color={colors.textMuted} />
              </Row>
            </Pressable>
          </>
        ) : null}
      </Screen>

      {product ? (
        <QuantityModal
          visible={typing}
          product={product}
          title={t('addQuantity')}
          onClose={() => setTyping(false)}
          onSubmit={({ qty }) => {
            addStock(product.id, qty);
            setTyping(false);
            router.back();
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  option: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.sm, ...shadow },
});
