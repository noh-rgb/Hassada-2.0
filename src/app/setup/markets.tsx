import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AuthShell } from '../../components/AuthShell';
import { Badge, Button, Row, Txt } from '../../components/ui';
import { useApp } from '../../store/AppContext';
import { MARKETS } from '../../data/markets';
import { distanceKm, roundKm } from '../../services/geo';
import { colors, radius, shadow, spacing } from '../../theme';

export default function SetupMarkets() {
  const { t, lang, settings, location, updateSettings } = useApp();
  const { edit } = useLocalSearchParams<{ edit?: string }>();

  const sorted = useMemo(
    () => MARKETS.map((m) => ({ m, d: distanceKm(location, m) })).sort((a, b) => a.d - b.d),
    [location],
  );
  const suggestedIds = sorted.slice(0, 3).map((x) => x.m.id);
  const [selected, setSelected] = useState<string[]>(settings.preferredMarkets.length ? settings.preferredMarkets : suggestedIds);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const next = () => {
    updateSettings({
      preferredMarkets: selected,
      favoriteMarkets: settings.favoriteMarkets.length ? settings.favoriteMarkets : selected.slice(0, 2),
    });
    if (edit) router.back();
    else router.push('/setup/cart');
  };

  return (
    <AuthShell
      step={edit ? undefined : 3}
      title={t('setupMarketsTitle')}
      subtitle={t('setupMarketsText')}
      footer={<Button title={edit ? t('save') : t('continue')} onPress={next} disabled={!selected.length} />}
    >
      {sorted.map(({ m, d }) => {
        const on = selected.includes(m.id);
        return (
          <Pressable
            key={m.id}
            onPress={() => toggle(m.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={[styles.item, on && { borderColor: colors.primary, backgroundColor: colors.primaryTint }]}
          >
            <Row style={{ gap: spacing.md }}>
              <View style={[styles.box, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                {on ? <Ionicons name="checkmark" size={18} color="#fff" /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="h3">{m.name[lang]}</Txt>
                <Txt variant="muted">
                  {m.city[lang]} · {t('km', { km: roundKm(d) })}
                </Txt>
              </View>
              {suggestedIds.includes(m.id) ? <Badge label={t('suggested')} color={colors.primary} bg={colors.primarySoft} /> : null}
            </Row>
          </Pressable>
        );
      })}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  item: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: 'transparent',
    padding: spacing.lg,
    marginBottom: spacing.sm,
    ...shadow,
    shadowOpacity: 0.04,
  },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
