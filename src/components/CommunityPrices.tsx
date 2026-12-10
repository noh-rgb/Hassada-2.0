import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from './Screen';
import { ProfileButton } from './ProfileButton';
import { CommunityPriceCard } from './CommunityPrice';
import { Button, Card, Chip, EmptyState, HScroll, Row, Segmented, Spacer, Txt, useDir } from './ui';
import { useApp } from '../store/AppContext';
import { CATEGORIES, fetchCommunityPrices, type CommunityList, type CropCategory } from '../services/community';
import { governorateKey } from '../services/api';
import { formatWhen } from '../services/format';
import { colors, font, radius, spacing } from '../theme';
import type { TranslationKey } from '../i18n';

type Scope = 'all' | 'mine';

/** Prices tab in server mode: estimates computed from farmers' declarations. Nothing is invented. */
export function CommunityPrices() {
  const { t, lang, community, communityFromCache, refreshPrices, refreshing, settings, serverSignedIn } = useApp();
  const { textAlign } = useDir();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<CropCategory | null>(null);
  const [scope, setScope] = useState<Scope>('all');
  const [list, setList] = useState<CommunityList | null>(community);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const region = settings.location?.regionId;
  const filtered = !!q.trim() || !!category || scope === 'mine';

  const load = useCallback(async () => {
    if (!filtered) {
      setList(community);
      setFailed(!community);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchCommunityPrices({
        q: q.trim() || undefined,
        category: category ?? undefined,
        governorate: scope === 'mine' ? governorateKey(region) : undefined,
      });
      setList(res.data);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [filtered, community, q, category, scope, region]);

  useEffect(() => {
    const h = setTimeout(load, q ? 350 : 0);
    return () => clearTimeout(h);
  }, [load, q]);

  const prices = list?.prices ?? [];
  const minCount = list?.min_contributions ?? 3;

  return (
    <Screen
      title={t('pricesTitle')}
      right={<ProfileButton />}
      refreshing={refreshing}
      onRefresh={refreshPrices}
      footer={
        <Button
          title={t('declareTitle')}
          icon="create-outline"
          onPress={() => router.push('/declare')}
          disabled={!serverSignedIn}
        />
      }
    >
      <Card style={{ marginTop: spacing.lg, backgroundColor: colors.infoBg }}>
        <Row style={{ gap: spacing.sm, alignItems: 'flex-start' }}>
          <Ionicons name="people-outline" size={20} color={colors.info} />
          <Txt variant="small" color={colors.text} style={{ flex: 1 }}>
            {t('communityNote')}
          </Txt>
        </Row>
      </Card>

      {/* Search */}
      <Row style={styles.search}>
        <Ionicons name="search" size={20} color={colors.textMuted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t('declareSearch')}
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, { textAlign }]}
          returnKeyType="search"
          accessibilityLabel={t('declareSearch')}
        />
        {loading ? <ActivityIndicator color={colors.primary} /> : null}
      </Row>

      {/* Category */}
      <HScroll style={{ marginTop: spacing.md }}>
        <Chip label={t('all')} selected={!category} onPress={() => setCategory(null)} />
        {CATEGORIES.map((c) => (
          <Chip key={c} label={t(`category_${c}` as TranslationKey)} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </HScroll>

      {/* Where */}
      {region ? (
        <View style={{ marginTop: spacing.md }}>
          <Segmented<Scope>
            value={scope}
            onChange={setScope}
            options={[
              { value: 'all', label: t('allTunisia') },
              { value: 'mine', label: t('myGovernorate') },
            ]}
          />
        </View>
      ) : null}

      {list && !filtered && communityFromCache ? (
        <Txt variant="small" style={{ marginTop: spacing.md }}>
          {t('offlineBanner', { time: formatWhen((list as CommunityList & { savedAt?: string }).savedAt ?? list.date, lang, t) })}
        </Txt>
      ) : null}

      <Spacer h={spacing.md} />
      {!serverSignedIn ? (
        <EmptyState icon="log-in-outline" title={t('signInToDeclare')} />
      ) : failed && !prices.length ? (
        <EmptyState icon="cloud-offline-outline" title={t('errServer')} action={<Button title={t('retry')} icon="refresh" variant="ghost" onPress={refreshPrices} />} />
      ) : !list ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
      ) : prices.length === 0 ? (
        <EmptyState icon="pricetags-outline" title={t('noPrices')} />
      ) : (
        prices.map((p) => <CommunityPriceCard key={`${p.crop}-${p.unit}`} p={p} minCount={minCount} />)
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    marginTop: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    minHeight: 52,
  },
  searchInput: { flex: 1, minWidth: 0, fontSize: font.md, color: colors.text, paddingVertical: spacing.sm },
});
