import React from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { colors, radius, spacing } from '../theme';
import { formatWhen } from '../services/format';
import { IconButton, Row, Txt, useDir } from './ui';
import { SpeakButton } from './SpeakButton';
import type { TranslationKey } from '../i18n';

interface ScreenProps {
  title?: string;
  back?: boolean;
  onBack?: () => void;
  right?: React.ReactNode;
  /** Content rendered inside the green header, under the title. */
  headerContent?: React.ReactNode;
  /** Lets the first card overlap the header (like the home weather card). */
  overlap?: number;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
  contentStyle?: ViewStyle;
  hideOffline?: boolean;
  /** Spoken explanation of the screen (🔊 button in the header). */
  explain?: TranslationKey;
}

export function OfflineBanner() {
  const { online, t, prices, lang, profile } = useApp();
  if (online && profile.pendingSync === 0) return null;
  const text = !online
    ? t('offlineBanner', { time: prices ? formatWhen(prices.fetchedAt, lang, t) : '—' })
    : t('pendingSync', { n: profile.pendingSync });
  return (
    <Row style={styles.offline}>
      <Ionicons name={online ? 'sync' : 'cloud-offline'} size={18} color={colors.warning} />
      <Txt variant="small" color={colors.text} style={{ flex: 1, marginHorizontal: spacing.sm }}>
        {text}
      </Txt>
    </Row>
  );
}

export function Screen({
  title,
  back,
  onBack,
  right,
  headerContent,
  overlap = 0,
  scroll = true,
  refreshing,
  onRefresh,
  footer,
  children,
  contentStyle,
  hideOffline,
  explain,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { backIcon } = useDir();
  const { t } = useApp();

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm, paddingBottom: spacing.xl + overlap }]}>
      {title || back || right || explain ? (
      <Row style={{ minHeight: 48 }}>
        <View style={{ width: 46 }}>
          {back ? <IconButton icon={backIcon} light label={t('back')} onPress={onBack ?? (() => router.back())} /> : null}
        </View>
        <Txt variant="h2" center color={colors.textOnPrimary} style={{ flex: 1 }} numberOfLines={1}>
          {title ?? ''}
        </Txt>
        <Row style={{ minWidth: 46, gap: spacing.sm, justifyContent: 'center' }}>
          {explain ? <SpeakButton explain={explain} /> : null}
          {right}
        </Row>
      </Row>
      ) : null}
      {headerContent}
    </View>
  );

  const body = (
    <View style={[{ paddingHorizontal: spacing.lg, marginTop: -overlap }, contentStyle]}>
      {!hideOffline ? <OfflineBanner /> : null}
      {children}
      <View style={{ height: spacing.xxl }} />
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: footer ? 0 : insets.bottom }}
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} /> : undefined}
        >
          {header}
          {body}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          {header}
          <View style={{ flex: 1 }}>{body}</View>
        </View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  offline: {
    backgroundColor: colors.warningBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
