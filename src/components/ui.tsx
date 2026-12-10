import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
  type ScrollViewInstance,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { colors, font, radius, shadow, spacing, TOUCH } from '../theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Direction helpers — the app flips layouts for Arabic without needing a restart. */
export function useDir() {
  const { isRTL } = useApp();
  return {
    isRTL,
    row: (isRTL ? 'row-reverse' : 'row') as ViewStyle['flexDirection'],
    textAlign: (isRTL ? 'right' : 'left') as TextStyle['textAlign'],
    start: (isRTL ? 'flex-end' : 'flex-start') as ViewStyle['alignItems'],
    end: (isRTL ? 'flex-start' : 'flex-end') as ViewStyle['alignItems'],
    backIcon: (isRTL ? 'arrow-forward' : 'arrow-back') as IconName,
    chevron: (isRTL ? 'chevron-back' : 'chevron-forward') as IconName,
  };
}

// ---------- Text ----------

type Variant = 'title' | 'h2' | 'h3' | 'body' | 'muted' | 'small' | 'label';

const variantStyle: Record<Variant, TextStyle> = {
  title: { fontSize: font.xl, fontWeight: '700', color: colors.text },
  h2: { fontSize: font.lg, fontWeight: '700', color: colors.text },
  h3: { fontSize: font.md, fontWeight: '600', color: colors.text },
  body: { fontSize: font.md, color: colors.text, lineHeight: 24 },
  muted: { fontSize: font.sm, color: colors.textMuted, lineHeight: 21 },
  small: { fontSize: font.xs, color: colors.textMuted },
  label: { fontSize: font.sm, fontWeight: '600', color: colors.text },
};

export function Txt({ variant = 'body', style, center, color, ...rest }: TextProps & { variant?: Variant; center?: boolean; color?: string }) {
  const { textAlign, isRTL } = useDir();
  return (
    <Text
      {...rest}
      style={[
        variantStyle[variant],
        { textAlign: center ? 'center' : textAlign, writingDirection: isRTL ? 'rtl' : 'ltr' },
        color ? { color } : null,
        style,
      ]}
    />
  );
}

// ---------- Layout ----------

export function Row({ style, ...rest }: ViewProps) {
  const { row } = useDir();
  return <View {...rest} style={[{ flexDirection: row, alignItems: 'center' }, style]} />;
}

export function Card({ style, ...rest }: ViewProps) {
  return <View {...rest} style={[styles.card, style]} />;
}

export function Spacer({ h = spacing.md }: { h?: number }) {
  return <View style={{ height: h }} />;
}

export function SectionTitle({ children, action, onAction }: { children: React.ReactNode; action?: string; onAction?: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: spacing.xl, marginBottom: spacing.sm }}>
      <Txt variant="h2">{children}</Txt>
      {action ? (
        <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button">
          <Txt variant="label" color={colors.primary}>
            {action}
          </Txt>
        </Pressable>
      ) : null}
    </Row>
  );
}

/**
 * Horizontal chip scroller that starts from the right in Arabic.
 * (row-reverse inside a horizontal ScrollView is unreliable on Android/web,
 * so in RTL we reverse the children and scroll to the end instead.)
 */
export function HScroll({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { isRTL } = useDir();
  const ref = React.useRef<ScrollViewInstance>(null);
  const items = React.Children.toArray(children);
  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[{ marginHorizontal: -spacing.lg }, style]}
      contentContainerStyle={{ paddingHorizontal: spacing.lg }}
      onContentSizeChange={() => {
        if (isRTL) ref.current?.scrollToEnd({ animated: false });
      }}
    >
      {isRTL ? items.reverse() : items}
    </ScrollView>
  );
}

// ---------- Buttons ----------

interface ButtonProps {
  title: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}

export function Button({ title, onPress, icon, variant = 'primary', disabled, loading, style, small }: ButtonProps) {
  const { row } = useDir();
  const fg =
    variant === 'primary' ? colors.textOnPrimary : variant === 'danger' ? colors.down : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.btn,
        small && { minHeight: 44, paddingHorizontal: spacing.lg },
        { flexDirection: row },
        variant === 'primary' && { backgroundColor: colors.primary },
        variant === 'secondary' && { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.primary },
        variant === 'ghost' && { backgroundColor: colors.primaryTint },
        variant === 'danger' && { backgroundColor: colors.downBg },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 18 : 22} color={fg} /> : null}
          <Text style={[styles.btnText, small && { fontSize: font.sm }, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  light,
  badge,
}: {
  icon: IconName;
  onPress?: () => void;
  label: string;
  light?: boolean;
  badge?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconBtn,
        { backgroundColor: light ? 'rgba(255,255,255,0.16)' : colors.card },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Ionicons name={icon} size={22} color={light ? colors.textOnPrimary : colors.text} />
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// ---------- Inputs ----------

export function Field({ label, error, hint, style, ...rest }: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const { textAlign, isRTL } = useDir();
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Txt variant="label" style={{ marginBottom: spacing.xs }}>
        {label}
      </Txt>
      <TextInput
        placeholderTextColor={colors.textMuted}
        {...rest}
        style={[
          styles.input,
          { textAlign, writingDirection: isRTL ? 'rtl' : 'ltr' },
          error ? { borderColor: colors.down } : null,
          style,
        ]}
      />
      {error ? (
        <Txt variant="small" color={colors.down} style={{ marginTop: 4 }}>
          {error}
        </Txt>
      ) : hint ? (
        <Txt variant="small" style={{ marginTop: 4 }}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: React.ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      {typeof icon === 'string' ? <Text style={{ fontSize: 18 }}>{icon}</Text> : icon ?? null}
      <Text style={[styles.chipText, selected && { color: colors.textOnPrimary }]}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const { row } = useDir();
  return (
    <View style={[styles.segment, { flexDirection: row }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.segmentItem, active && styles.segmentActive]} accessibilityRole="tab" accessibilityState={{ selected: active }}>
            <Text style={[styles.segmentText, active && { color: colors.primary }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Misc ----------

export function IconCircle({ icon, color = colors.primary, bg = colors.primaryTint, size = 44 }: { icon: IconName; color?: string; bg?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={size * 0.5} color={color} />
    </View>
  );
}

export function Emoji({ children, size = 28, bg = colors.primaryTint, box = 52 }: { children: string; size?: number; bg?: string; box?: number }) {
  return (
    <View style={{ width: box, height: box, borderRadius: radius.md, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size }}>{children}</Text>
    </View>
  );
}

export function ListRow({
  left,
  title,
  subtitle,
  right,
  onPress,
  showChevron = true,
}: {
  left?: React.ReactNode;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
}) {
  const { row, chevron } = useDir();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.listRow, { flexDirection: row }, pressed && { backgroundColor: colors.primaryTint }]}
    >
      {left}
      <View style={{ flex: 1, marginHorizontal: spacing.md }}>
        <Txt variant="h3" numberOfLines={2}>
          {title}
        </Txt>
        {subtitle ? <Txt variant="muted">{subtitle}</Txt> : null}
      </View>
      {right}
      {onPress && showChevron ? <Ionicons name={chevron} size={20} color={colors.textMuted} style={{ marginHorizontal: 4 }} /> : null}
    </Pressable>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 2 }} />;
}

export function EmptyState({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl * 1.5, paddingHorizontal: spacing.xl }}>
      <IconCircle icon={icon} size={84} />
      <Txt variant="h2" center style={{ marginTop: spacing.lg }}>
        {title}
      </Txt>
      {text ? (
        <Txt variant="muted" center style={{ marginTop: spacing.sm }}>
          {text}
        </Txt>
      ) : null}
      {action ? <View style={{ marginTop: spacing.xl, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

export function Badge({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ color, fontSize: font.xs, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function Dots({ step, total }: { step: number; total: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={{
            width: i === step - 1 ? 24 : 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: i < step ? colors.textOnPrimary : 'rgba(255,255,255,0.35)',
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    ...shadow,
  },
  btn: {
    minHeight: TOUCH,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  btnText: { fontSize: font.md, fontWeight: '700' },
  iconBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.down,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colors.card,
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  input: {
    minHeight: TOUCH,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.lg,
    fontSize: font.md,
    color: colors.text,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
    marginEnd: spacing.sm,
  },
  chipText: { fontSize: font.sm, fontWeight: '600', color: colors.text },
  segment: {
    backgroundColor: colors.primaryTint,
    borderRadius: radius.pill,
    padding: 4,
  },
  segmentItem: { flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: colors.card, ...shadow, shadowOpacity: 0.05 },
  segmentText: { fontSize: font.sm, fontWeight: '700', color: colors.textMuted },
  listRow: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    minHeight: TOUCH + 8,
  },
});
