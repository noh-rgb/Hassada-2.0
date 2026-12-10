import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { colors, font, radius, spacing, TOUCH } from '../theme';
import { PRODUCT_ICONS, allProducts, type Product, type Unit } from '../data/products';
import { ProductIcon } from './ProductIcon';
import { parseNumber, trimNumber, unitLabel } from '../services/format';
import { Button, Field, Row, Segmented, Txt, useDir } from './ui';

// ---------- Brand ----------

export function Logo({ size = 88, light = true }: { size?: number; light?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        backgroundColor: light ? colors.textOnPrimary : colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontSize: size * 0.5 }}>🌾</Text>
    </View>
  );
}

// ---------- Price change pill ----------

export function PriceChange({ pct, compact }: { pct: number; compact?: boolean }) {
  const { t } = useApp();
  const up = pct > 0.5;
  const down = pct < -0.5;
  const color = up ? colors.up : down ? colors.down : colors.textMuted;
  const bg = up ? colors.upBg : down ? colors.downBg : colors.primaryTint;
  const icon = up ? 'trending-up' : down ? 'trending-down' : 'remove';
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 }}
      accessibilityLabel={`${up ? t('priceUp') : down ? t('priceDown') : t('priceSame')} ${Math.abs(Math.round(pct))}%`}
    >
      <Ionicons name={icon} size={14} color={color} />
      <Text style={{ color, fontWeight: '700', fontSize: font.xs }}>
        {up || down ? `${Math.abs(pct).toFixed(1)}%` : compact ? '0%' : t('priceSame')}
      </Text>
    </View>
  );
}

// ---------- 14-day bar chart (no extra native dependency) ----------

export function MiniChart({ values, height = 120, highlightLast = true }: { values: number[]; height?: number; highlightLast?: boolean }) {
  const { isRTL } = useDir();
  if (!values.length) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const data = isRTL ? [...values].reverse() : values;
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 4 }} accessibilityRole="image">
      {data.map((v, i) => {
        const isLast = isRTL ? i === 0 : i === data.length - 1;
        const h = 16 + ((v - min) / span) * (height - 24);
        return (
          <View
            key={i}
            style={{
              flex: 1,
              height: h,
              borderRadius: 6,
              backgroundColor: isLast && highlightLast ? colors.primary : colors.primarySoft,
            }}
          />
        );
      })}
    </View>
  );
}

// ---------- Product picker grid ----------

export function ProductGrid({
  selected,
  onToggle,
  products,
  multi = true,
  disabledIds = [],
  onAdd,
  onAddPress,
}: {
  selected: string[];
  onToggle: (id: string) => void;
  products?: Product[];
  multi?: boolean;
  disabledIds?: string[];
  /** Shows a "+ Other" tile; called with the new product after the farmer adds one. */
  onAdd?: (product: Product) => void;
  /** Shows a "+ Other" tile that opens the caller's own form instead. */
  onAddPress?: () => void;
}) {
  const { lang, isRTL, t } = useApp();
  const [adding, setAdding] = useState(false);
  const list = products ?? allProducts();
  return (
    <View style={[styles.grid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
      {list.map((p) => {
        const on = selected.includes(p.id);
        const disabled = disabledIds.includes(p.id);
        return (
          <Pressable
            key={p.id}
            onPress={() => onToggle(p.id)}
            disabled={disabled}
            accessibilityRole={multi ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: on, disabled }}
            accessibilityLabel={p.name[lang]}
            style={({ pressed }) => [
              styles.tile,
              on && { borderColor: colors.primary, backgroundColor: colors.primaryTint },
              disabled && { opacity: 0.35 },
              pressed && { opacity: 0.8 },
            ]}
          >
            <ProductIcon product={p} size={34} />
            <Text style={styles.tileText} numberOfLines={2}>
              {p.name[lang]}
            </Text>
            {on ? (
              <View style={styles.check}>
                <Ionicons name="checkmark" size={14} color="#fff" />
              </View>
            ) : null}
          </Pressable>
        );
      })}
      {onAdd || onAddPress ? (
        <Pressable
          onPress={() => (onAddPress ? onAddPress() : setAdding(true))}
          accessibilityRole="button"
          accessibilityLabel={t('newProductTitle')}
          style={({ pressed }) => [styles.tile, styles.addTile, pressed && { opacity: 0.8 }]}
        >
          <View style={styles.addCircle}>
            <Ionicons name="add" size={30} color="#fff" />
          </View>
          <Text style={[styles.tileText, { color: colors.primary }]}>{t('otherProduct')}</Text>
        </Pressable>
      ) : null}
      {onAdd ? (
        <AddProductModal
          visible={adding}
          onClose={() => setAdding(false)}
          onAdded={(p) => {
            setAdding(false);
            onAdd(p);
          }}
        />
      ) : null}
    </View>
  );
}

// ---------- Add a product of her own ----------

export function AddProductModal({ visible, onClose, onAdded }: { visible: boolean; onClose: () => void; onAdded: (p: Product) => void }) {
  const { t, addCustomProduct, isRTL } = useApp();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<Unit>('kg');
  const [emoji, setEmoji] = useState(PRODUCT_ICONS[0]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setName('');
      setUnit('kg');
      setEmoji(PRODUCT_ICONS[0]);
      setError(null);
    }
  }, [visible]);

  const save = () => {
    if (!name.trim()) return setError(t('errRequired'));
    const p = addCustomProduct(name, unit, emoji);
    if (!p) return setError(t('productExists'));
    onAdded(p);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('close')} />
      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <Row style={{ gap: spacing.md, marginBottom: spacing.lg }}>
          <View style={styles.previewIcon}>
            <Text style={{ fontSize: 34 }}>{emoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="h2">{t('newProductTitle')}</Txt>
            <Txt variant="muted">{t('newProductText')}</Txt>
          </View>
        </Row>
        <Field
          label={t('productName')}
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError(null);
          }}
          placeholder={t('productNameHint')}
          maxLength={30}
          autoFocus
          error={error}
        />
        <Txt variant="label" style={{ marginBottom: spacing.xs }}>
          {t('soldBy')}
        </Txt>
        <Segmented<Unit>
          value={unit}
          onChange={setUnit}
          options={[
            { value: 'kg', label: t('unit_kg') },
            { value: 'L', label: t('unit_L') },
            { value: 'pcs', label: t('unit_pcs') },
          ]}
        />
        <Txt variant="label" style={{ marginTop: spacing.lg, marginBottom: spacing.sm }}>
          {t('chooseIcon')}
        </Txt>
        <View style={[styles.iconGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {PRODUCT_ICONS.map((e) => (
            <Pressable
              key={e}
              onPress={() => setEmoji(e)}
              accessibilityRole="radio"
              accessibilityState={{ checked: e === emoji }}
              style={[styles.iconChoice, e === emoji && { borderColor: colors.primary, backgroundColor: colors.primaryTint }]}
            >
              <Text style={{ fontSize: 24 }}>{e}</Text>
            </Pressable>
          ))}
        </View>
        <Row style={{ gap: spacing.md, marginTop: spacing.xl }}>
          <Button title={t('cancel')} variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button title={t('save')} icon="checkmark" onPress={save} style={{ flex: 1.4 }} />
        </Row>
      </View>
    </Modal>
  );
}

// ---------- Quantity entry sheet ----------

export interface QuantityResult {
  qty: number;
  price?: number;
}

export function QuantityModal({
  visible,
  title,
  product,
  initial,
  max,
  withPrice,
  suggestedPrice,
  label,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  title: string;
  product: Product;
  initial?: number;
  max?: number;
  withPrice?: boolean;
  suggestedPrice?: number;
  label?: string;
  onClose: () => void;
  onSubmit: (r: QuantityResult) => void;
}) {
  const { t, lang } = useApp();
  const { textAlign } = useDir();
  const [qty, setQty] = useState('');
  const [price, setPrice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const unit = unitLabel(product.unit, t);
  const steps = product.unit === 'pcs' ? [1, 10, 30] : product.unit === 'L' ? [1, 5, 10] : [1, 5, 10];

  useEffect(() => {
    if (visible) {
      setQty(initial !== undefined ? trimNumber(initial, 3) : '');
      setPrice(suggestedPrice ? suggestedPrice.toFixed(3) : '');
      setError(null);
    }
  }, [visible, initial, suggestedPrice]);

  const bump = (d: number) => {
    const cur = parseNumber(qty) || 0;
    setQty(trimNumber(Math.max(0, cur + d), 3));
    setError(null);
  };

  const submit = () => {
    const q = parseNumber(qty);
    if (!Number.isFinite(q) || q < 0 || (q === 0 && initial === undefined)) {
      setError(t('errRequired'));
      return;
    }
    if (max !== undefined && q > max + 1e-9) {
      setError(t('notEnough', { qty: `${trimNumber(max, 2)} ${unit}` }));
      return;
    }
    const p = parseNumber(price);
    onSubmit({ qty: product.unit === 'pcs' ? Math.round(q) : q, price: withPrice && Number.isFinite(p) && p > 0 ? p : undefined });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('close')} />
      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <Row style={{ gap: spacing.md, marginBottom: spacing.lg }}>
          <ProductIcon product={product} size={36} />
          <View style={{ flex: 1 }}>
            <Txt variant="h2">{title}</Txt>
            <Txt variant="muted">{product.name[lang]}</Txt>
          </View>
        </Row>

        <Txt variant="label">{label ?? t('quantity', { unit })}</Txt>
        <Row style={[styles.qtyBox, error ? { borderColor: colors.down } : null]}>
          <TextInput
            value={qty}
            onChangeText={(v) => {
              setQty(v);
              setError(null);
            }}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            style={[styles.qtyInput, { textAlign }]}
            autoFocus
            accessibilityLabel={label ?? t('quantity', { unit })}
          />
          <Txt variant="h2" color={colors.textMuted}>
            {unit}
          </Txt>
        </Row>
        {error ? (
          <Txt variant="small" color={colors.down} style={{ marginTop: 4 }}>
            {error}
          </Txt>
        ) : null}
        <Row style={{ gap: spacing.sm, marginTop: spacing.md }}>
          {steps.map((s) => (
            <Pressable key={s} onPress={() => bump(s)} style={styles.step} accessibilityLabel={`+${s}`}>
              <Text style={styles.stepText}>+{s}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => bump(-1)} style={[styles.step, { backgroundColor: colors.downBg }]} accessibilityLabel="-1">
            <Text style={[styles.stepText, { color: colors.down }]}>−1</Text>
          </Pressable>
        </Row>

        {withPrice ? (
          <View style={{ marginTop: spacing.lg }}>
            <Txt variant="label">{t('pricePerUnit', { unit })}</Txt>
            <Row style={styles.qtyBox}>
              <TextInput
                value={price}
                onChangeText={setPrice}
                keyboardType="decimal-pad"
                placeholder="0.000"
                placeholderTextColor={colors.textMuted}
                style={[styles.qtyInput, { fontSize: font.xl, textAlign }]}
              />
              <Txt variant="h3" color={colors.textMuted}>
                {t('currency')}
              </Txt>
            </Row>
          </View>
        ) : null}

        <Row style={{ gap: spacing.md, marginTop: spacing.xl }}>
          <Button title={t('cancel')} variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button title={t('save')} icon="checkmark" onPress={submit} style={{ flex: 1.4 }} />
        </Row>
      </View>
    </Modal>
  );
}

// ---------- Toast ----------

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const h = setTimeout(() => setMsg(null), 2600);
    return () => clearTimeout(h);
  }, [msg]);
  const node = msg ? (
    <View style={styles.toast} pointerEvents="none" accessibilityLiveRegion="polite">
      <Ionicons name="checkmark-circle" size={22} color="#fff" />
      <Text style={styles.toastText}>{msg}</Text>
    </View>
  ) : null;
  return { show: setMsg, node };
}

const styles = StyleSheet.create({
  grid: { flexWrap: 'wrap', gap: spacing.sm },
  addTile: { borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: colors.bg },
  addCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  previewIcon: { width: 60, height: 60, borderRadius: radius.md, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  iconGrid: { flexWrap: 'wrap', gap: spacing.sm },
  iconChoice: { width: 46, height: 46, borderRadius: radius.sm, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  tile: {
    width: '31.5%',
    aspectRatio: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
  },
  tileText: { marginTop: 6, fontSize: font.sm, fontWeight: '600', color: colors.text, textAlign: 'center' },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
    paddingBottom: spacing.xxl + 8,
  },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.lg },
  qtyBox: {
    marginTop: spacing.xs,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    minHeight: 72,
  },
  qtyInput: { flex: 1, minWidth: 0, fontSize: font.xxl, fontWeight: '700', color: colors.text, paddingVertical: spacing.sm },
  step: {
    flex: 1,
    minHeight: TOUCH - 8,
    borderRadius: radius.md,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: font.md, fontWeight: '700', color: colors.primary },
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xxl,
    backgroundColor: colors.primaryDark,
    borderRadius: radius.md,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  toastText: { color: '#fff', fontSize: font.md, fontWeight: '600', flex: 1 },
});
