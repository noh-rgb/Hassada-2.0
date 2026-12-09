import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../store/AppContext';
import { colors, font, spacing } from '../../theme';
import type { IconName } from '../../components/ui';
import type { TranslationKey } from '../../i18n';

const TABS: Record<string, { icon: IconName; iconActive: IconName; label: TranslationKey }> = {
  index: { icon: 'home-outline', iconActive: 'home', label: 'tabHome' },
  prices: { icon: 'pricetags-outline', iconActive: 'pricetags', label: 'tabPrices' },
  stock: { icon: 'cube-outline', iconActive: 'cube', label: 'tabStock' },
  weigh: { icon: 'scale-outline', iconActive: 'scale', label: 'tabWeigh' },
};

/** Large, labelled tab bar: Home | Prices | Stock | Weigh (mirrored in Arabic). */
function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const { t, isRTL } = useApp();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm), flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
      {state.routes.map((route, i) => {
        const cfg = TABS[route.name];
        if (!cfg) return null;
        const focused = state.index === i;
        return (
          <Pressable
            key={route.key}
            onPress={() => navigateToTab(route.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={t(cfg.label)}
            style={styles.item}
          >
            <View style={[styles.pill, focused && { backgroundColor: colors.primaryTint }]}>
              <Ionicons name={focused ? cfg.iconActive : cfg.icon} size={24} color={focused ? colors.primary : colors.textMuted} />
            </View>
            <Text style={[styles.label, focused && { color: colors.primary, fontWeight: '700' }]} numberOfLines={1}>
              {t(cfg.label)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="prices" />
      <Tabs.Screen name="stock" />
      <Tabs.Screen name="weigh" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  item: { flex: 1, alignItems: 'center', minHeight: 56 },
  pill: { width: 60, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: font.xs, color: colors.textMuted, marginTop: 2 },
});
