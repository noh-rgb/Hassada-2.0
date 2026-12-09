import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useApp } from '../store/AppContext';
import { colors, radius, spacing } from '../theme';
import { Dots, IconButton, Row, Txt, useDir } from './ui';
import { Logo } from './domain';

/** Shared layout for welcome, auth and first-time setup screens. */
export function AuthShell({
  title,
  subtitle,
  back = true,
  step,
  totalSteps = 4,
  footer,
  children,
  showLogo = false,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  step?: number;
  totalSteps?: number;
  footer?: React.ReactNode;
  children: React.ReactNode;
  showLogo?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { t } = useApp();
  const { backIcon } = useDir();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.primary }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      <View style={{ paddingTop: insets.top + spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.xl }}>
        <Row style={{ minHeight: 48, justifyContent: 'space-between' }}>
          <View style={{ width: 46 }}>
            {back && router.canGoBack() ? <IconButton icon={backIcon} light label={t('back')} onPress={() => router.back()} /> : null}
          </View>
          {step ? (
            <View style={{ alignItems: 'center' }}>
              <Dots step={step} total={totalSteps} />
              <Txt variant="small" color="rgba(255,255,255,0.8)" center style={{ marginTop: 6 }}>
                {t('step', { n: step, total: totalSteps })}
              </Txt>
            </View>
          ) : null}
          <View style={{ width: 46 }} />
        </Row>
        {showLogo ? (
          <View style={{ alignItems: 'center', marginTop: spacing.md }}>
            <Logo size={72} />
          </View>
        ) : null}
        <Txt variant="title" color={colors.textOnPrimary} style={{ marginTop: spacing.lg, fontSize: 28 }}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="body" color="rgba(255,255,255,0.85)" style={{ marginTop: spacing.sm }}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      <View style={styles.sheet}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxl }}>
          {children}
        </ScrollView>
        {footer ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>{footer}</View> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    overflow: 'hidden',
  },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.sm },
});
