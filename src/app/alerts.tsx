import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../components/Screen';
import { Badge, Chip, EmptyState, IconButton, IconCircle, Row, Spacer, Txt, type IconName } from '../components/ui';
import { useApp } from '../store/AppContext';
import { alertText } from '../services/alerts';
import { formatWhen } from '../services/format';
import { colors, radius, spacing } from '../theme';
import type { AlertCategory, AppAlert } from '../store/types';

const CATEGORY_STYLE: Record<AlertCategory, { icon: IconName; color: string; bg: string }> = {
  bigChanges: { icon: 'trending-up', color: colors.down, bg: colors.downBg },
  prices: { icon: 'pricetags', color: colors.primary, bg: colors.primaryTint },
  lowStock: { icon: 'cube', color: colors.warning, bg: colors.warningBg },
  cart: { icon: 'scale', color: colors.info, bg: colors.infoBg },
  announcements: { icon: 'megaphone', color: colors.primary, bg: colors.primarySoft },
  closures: { icon: 'storefront', color: colors.warning, bg: colors.warningBg },
};

function target(a: AppAlert): string | null {
  const p = a.payload;
  if (p.kind === 'bigChange' || p.kind === 'summary') return `/product/${p.productId}`;
  if (p.kind === 'lowStock') return `/stock/${p.productId}`;
  if (p.kind === 'cartFail' || p.kind === 'cartBattery') return '/cart-help';
  return null;
}

export default function Alerts() {
  const { t, lang, alerts, markRead, markAllRead, unreadCount } = useApp();
  const [filter, setFilter] = useState<'all' | 'important'>('all');
  const list = filter === 'important' ? alerts.filter((a) => a.important) : alerts;

  return (
    <Screen
      back
      title={t('alertsTitle')}
      explain="explain_alerts"
      right={<IconButton icon="options-outline" light label={t('alertSettings')} onPress={() => router.push('/alert-settings')} />}
    >
      <Spacer h={spacing.lg} />
      <Row>
          <Chip label={t('all')} selected={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label={t('important')} icon="❗" selected={filter === 'important'} onPress={() => setFilter('important')} />
      </Row>
      {unreadCount ? (
        <Pressable onPress={markAllRead} style={{ paddingVertical: spacing.md }} accessibilityRole="button">
          <Txt variant="label" color={colors.primary}>
            ✓ {t('markAllRead')}
          </Txt>
        </Pressable>
      ) : (
        <Spacer />
      )}

      {list.length === 0 ? (
        <EmptyState icon="notifications-off-outline" title={t('noAlerts')} />
      ) : (
        list.map((a) => {
          const s = CATEGORY_STYLE[a.category];
          const { title, body } = alertText(a, t, lang);
          const icon: IconName =
            a.payload.kind === 'bigChange' ? (a.payload.pct >= 0 ? 'trending-up' : 'trending-down') : s.icon;
          const color = a.payload.kind === 'bigChange' ? (a.payload.pct >= 0 ? colors.up : colors.down) : s.color;
          const bg = a.payload.kind === 'bigChange' ? (a.payload.pct >= 0 ? colors.upBg : colors.downBg) : s.bg;
          const href = target(a);
          return (
            <Pressable
              key={a.id}
              onPress={() => {
                markRead(a.id);
                if (href) router.push(href as never);
              }}
              style={[styles.item, !a.read && styles.unread]}
              accessibilityRole="button"
            >
              <Row style={{ alignItems: 'flex-start', gap: spacing.md }}>
                <IconCircle icon={icon} color={color} bg={bg} size={46} />
                <View style={{ flex: 1 }}>
                  <Row style={{ gap: spacing.sm, flexWrap: 'wrap' }}>
                    <Txt variant="h3" style={{ flexShrink: 1 }}>
                      {title}
                    </Txt>
                    {a.important ? <Badge label={t('important')} color={colors.down} bg={colors.downBg} /> : null}
                  </Row>
                  <Txt variant="muted" style={{ marginTop: 2 }}>
                    {body}
                  </Txt>
                  <Txt variant="small" style={{ marginTop: spacing.sm }}>
                    {t(`cat_${a.category}`)} · {formatWhen(a.createdAt, lang, t)}
                  </Txt>
                </View>
                {!a.read ? <View style={styles.dot} /> : null}
              </Row>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.sm },
  unread: { borderWidth: 2, borderColor: colors.primarySoft },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.down, marginTop: 6 },
});
