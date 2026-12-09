import React from 'react';
import { Switch, View } from 'react-native';
import { Screen } from '../components/Screen';
import { Card, Divider, IconCircle, Row, Txt, type IconName } from '../components/ui';
import { useApp } from '../store/AppContext';
import { ALERT_CATEGORIES, type AlertCategory } from '../store/types';
import { colors, spacing } from '../theme';

const ICONS: Record<AlertCategory, { icon: IconName; color: string; bg: string }> = {
  bigChanges: { icon: 'trending-up', color: colors.down, bg: colors.downBg },
  prices: { icon: 'pricetags', color: colors.primary, bg: colors.primaryTint },
  lowStock: { icon: 'cube', color: colors.warning, bg: colors.warningBg },
  cart: { icon: 'scale', color: colors.info, bg: colors.infoBg },
  announcements: { icon: 'megaphone', color: colors.primary, bg: colors.primarySoft },
  closures: { icon: 'storefront', color: colors.warning, bg: colors.warningBg },
};

export default function AlertSettings() {
  const { t, settings, setAlertPref } = useApp();
  return (
    <Screen back title={t('alertSettings')}>
      <Card style={{ marginTop: spacing.lg, backgroundColor: colors.primaryTint }}>
        <Txt variant="body">{t('alertSettingsText')}</Txt>
      </Card>
      <Card style={{ marginTop: spacing.lg, paddingVertical: spacing.sm }}>
        {ALERT_CATEGORIES.map((cat, i) => {
          const s = ICONS[cat];
          const on = settings.alertPrefs[cat];
          return (
            <View key={cat}>
              {i > 0 ? <Divider /> : null}
              <Row style={{ gap: spacing.md, paddingVertical: spacing.md }}>
                <IconCircle icon={s.icon} color={s.color} bg={s.bg} />
                <View style={{ flex: 1 }}>
                  <Txt variant="h3">{t(`cat_${cat}`)}</Txt>
                  <Txt variant="small">{t(`catDesc_${cat}`)}</Txt>
                </View>
                <Switch
                  value={on}
                  onValueChange={(v) => setAlertPref(cat, v)}
                  trackColor={{ true: colors.primaryLight, false: colors.border }}
                  thumbColor={on ? colors.primary : '#fff'}
                  accessibilityLabel={t(`cat_${cat}`)}
                />
              </Row>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}
