import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { ProductGrid, useToast } from '../components/domain';
import { ProductIcon } from '../components/ProductIcon';
import { Badge, Button, Card, Chip, Divider, EmptyState, Field, HScroll, Row, SectionTitle, Segmented, Txt, useDir } from '../components/ui';
import { useApp } from '../store/AppContext';
import { PRODUCTS, type Product, type Unit } from '../data/products';
import {
  CATEGORIES,
  appCategory,
  createCrop,
  cropKeyOf,
  declarePrice,
  fetchCatalogue,
  fetchMine,
  productForCrop,
  type Contribution,
  type Crop,
  type CropCategory,
} from '../services/community';
import { ApiError } from '../services/api';
import { formatPricePerUnit, parseNumber } from '../services/format';
import { colors, font, radius, spacing } from '../theme';
import type { TranslationKey } from '../i18n';

const unitKey = (u: Unit) => `unit_${u}` as TranslationKey;

/** "Declare my price": the farmer picks a product, gives the price she sold at today, once per product per day. */
export default function Declare() {
  const { t, lang, settings, refreshPrices, serverSignedIn } = useApp();
  const toast = useToast();
  const [catalogue, setCatalogue] = useState<Crop[] | null>(null);
  const [mine, setMine] = useState<Contribution[]>([]);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Product | null>(null);
  const [adding, setAdding] = useState(false);
  const newIds = useRef<Set<string>>(new Set());
  const { textAlign } = useDir();

  const load = useCallback(async () => {
    try {
      const [c, m] = await Promise.all([fetchCatalogue(), fetchMine()]);
      setCatalogue(c.crops);
      setMine(m.contributions);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // One list: the shared catalogue, plus the app's products the server does not have yet
  // (they are proposed to the catalogue the first time someone declares them).
  const products = useMemo(() => {
    if (!catalogue) return [];
    const fromServer = catalogue.map((c) => productForCrop(c));
    const known = new Set(catalogue.map((c) => c.key));
    const fromApp = PRODUCTS.filter((p) => !known.has(cropKeyOf(p.id)));
    newIds.current = new Set(fromApp.map((p) => p.id));
    const all = [...fromServer, ...fromApp];
    const pref = settings.preferredProducts;
    const q = search.trim().toLowerCase();
    return all
      .filter((p) => !q || [p.name.ar, p.name.fr, p.name.en].some((n) => n.toLowerCase().includes(q)))
      .sort((a, b) => Number(pref.includes(b.id)) - Number(pref.includes(a.id)));
  }, [catalogue, search, settings.preferredProducts]);

  const declaredKeys = new Set(mine.filter((m) => m.status === 'valid').map((m) => m.crop));
  const declaredIds = products.filter((p) => declaredKeys.has(cropKeyOf(p.id))).map((p) => p.id);

  const onSaved = (c: Contribution) => {
    setMine((m) => [c, ...m]);
    setPicked(null);
    toast.show(t('declareSaved'));
    refreshPrices();
    load(); // the catalogue may have gained the product just declared
  };

  if (!serverSignedIn) {
    return (
      <Screen back title={t('declareTitle')}>
        <EmptyState icon="log-in-outline" title={t('signInToDeclare')} action={<Button title={t('login')} onPress={() => router.push('/login')} />} />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen
        back
        title={t('declareTitle')}
        explain="explain_declare"
        headerContent={
          <Txt center color="rgba(255,255,255,0.88)" style={{ marginTop: spacing.sm }}>
            {t('declareText')}
          </Txt>
        }
      >
        <Row style={styles.search}>
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('declareSearch')}
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { textAlign }]}
            accessibilityLabel={t('declareSearch')}
          />
        </Row>

        <SectionTitle>{t('chooseProduct')}</SectionTitle>
        {failed && !catalogue ? (
          <EmptyState icon="cloud-offline-outline" title={t('errServer')} action={<Button title={t('retry')} icon="refresh" variant="ghost" onPress={load} />} />
        ) : !catalogue ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
        ) : (
          <ProductGrid
            multi={false}
            products={products}
            selected={picked ? [picked.id] : []}
            disabledIds={declaredIds}
            onToggle={(id) => setPicked(products.find((p) => p.id === id) ?? null)}
            onAddPress={() => setAdding(true)}
          />
        )}

        <SectionTitle>{t('myDeclarations')}</SectionTitle>
        <Card style={{ paddingVertical: spacing.sm }}>
          {mine.length === 0 ? (
            <Txt variant="muted" center style={{ paddingVertical: spacing.lg }}>
              {t('noDeclarations')}
            </Txt>
          ) : (
            mine.map((m, i) => {
              const crop = catalogue?.find((c) => c.key === m.crop);
              const p = crop ? productForCrop(crop) : undefined;
              return (
                <View key={m.id}>
                  {i > 0 ? <Divider /> : null}
                  <Row style={{ gap: spacing.md, paddingVertical: spacing.md }}>
                    <ProductIcon product={p} size={26} />
                    <Txt variant="h3" style={{ flex: 1 }}>
                      {p?.name[lang] ?? m.crop}
                    </Txt>
                    <Txt variant="h3">{formatPricePerUnit(m.price, m.unit, t)}</Txt>
                    <Badge
                      label={m.status === 'rejected' ? '✕' : '✓'}
                      color={m.status === 'rejected' ? colors.down : colors.up}
                      bg={m.status === 'rejected' ? colors.downBg : colors.upBg}
                    />
                  </Row>
                </View>
              );
            })
          )}
        </Card>
      </Screen>

      {picked ? (
        <PriceSheet
          product={picked}
          isNew={newIds.current.has(picked.id)}
          onClose={() => setPicked(null)}
          onSaved={onSaved}
          onAlready={() => {
            setPicked(null);
            load();
          }}
        />
      ) : null}
      <NewProductSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onReady={(crop) => {
          setAdding(false);
          setCatalogue((c) => (c && !c.some((x) => x.key === crop.key) ? [...c, crop] : c));
          setPicked(productForCrop(crop));
        }}
      />
      {toast.node}
    </View>
  );
}

// ---------- Price entry ----------

function PriceSheet({
  product,
  isNew,
  onClose,
  onSaved,
  onAlready,
}: {
  product: Product;
  /** An app product the shared catalogue does not have yet: proposed to it before the declaration. */
  isNew: boolean;
  onClose: () => void;
  onSaved: (c: Contribution) => void;
  onAlready: () => void;
}) {
  const { t, lang } = useApp();
  const { textAlign } = useDir();
  const [unit, setUnit] = useState<Unit>(product.unit);
  const [price, setPrice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const value = parseNumber(price);
    if (!Number.isFinite(value) || value <= 0) return setError(t('priceInvalid'));
    setBusy(true);
    setError(null);
    try {
      let key = cropKeyOf(product.id);
      if (isNew) {
        try {
          const created = await createCrop({
            key, name: product.name.fr, name_ar: product.name.ar, name_fr: product.name.fr,
            category: appCategory(product), unit: product.unit,
          });
          key = created.crop.key;
        } catch (e) {
          // Already in the catalogue (maybe under another spelling): declare for that product.
          if (e instanceof ApiError && e.code === 'crop_exists') key = (e.details as { crop: Crop }).crop.key;
          else throw e;
        }
      }
      const res = await declarePrice(key, value, unit);
      onSaved(res.contribution);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'already_declared') {
        setError(t('alreadyDeclared'));
        setTimeout(onAlready, 1800);
      } else if (e instanceof ApiError && e.status === 401) setError(t('signInToDeclare'));
      else setError(t('errServer'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('close')} />
      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <Row style={{ gap: spacing.md, marginBottom: spacing.lg }}>
          <View style={styles.iconBox}>
            <ProductIcon product={product} size={34} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="h2">{product.name[lang]}</Txt>
            <Txt variant="muted">{t('declareTitle')}</Txt>
          </View>
        </Row>

        <Txt variant="label" style={{ marginBottom: spacing.xs }}>
          {t('soldBy')}
        </Txt>
        <Segmented<Unit>
          value={unit}
          onChange={setUnit}
          options={(['kg', 'L', 'pcs'] as Unit[]).map((u) => ({ value: u, label: t(unitKey(u)) }))}
        />

        <Txt variant="label" style={{ marginTop: spacing.lg }}>
          {t('priceSoldAt')} ({t('currency')}/{t(unitKey(unit))})
        </Txt>
        <Row style={[styles.priceBox, error ? { borderColor: colors.down } : null]}>
          <TextInput
            value={price}
            onChangeText={(v) => {
              setPrice(v);
              setError(null);
            }}
            keyboardType="decimal-pad"
            placeholder="0.000"
            placeholderTextColor={colors.textMuted}
            style={[styles.priceInput, { textAlign }]}
            autoFocus
            accessibilityLabel={t('priceSoldAt')}
          />
          <Txt variant="h2" color={colors.textMuted}>
            {t('currency')}
          </Txt>
        </Row>
        {error ? (
          <Txt variant="label" color={colors.down} style={{ marginTop: 6 }}>
            {error}
          </Txt>
        ) : (
          <Row style={{ gap: 6, marginTop: 6, alignItems: 'flex-start' }}>
            <Ionicons name="information-circle-outline" size={16} color={colors.warning} />
            <Txt variant="small" style={{ flex: 1 }}>
              {t('declareOnce')}
            </Txt>
          </Row>
        )}

        <Row style={{ gap: spacing.md, marginTop: spacing.xl }}>
          <Button title={t('cancel')} variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button title={t('declareConfirm')} icon="checkmark" onPress={save} loading={busy} style={{ flex: 1.6 }} />
        </Row>
      </View>
    </Modal>
  );
}

// ---------- New product (search first, then create in the shared catalogue) ----------

function NewProductSheet({ visible, onClose, onReady }: { visible: boolean; onClose: () => void; onReady: (c: Crop) => void }) {
  const { t, lang, isRTL } = useApp();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CropCategory>('vegetables');
  const [unit, setUnit] = useState<Unit>('kg');
  const [similar, setSimilar] = useState<Crop[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setName('');
      setCategory('vegetables');
      setUnit('kg');
      setSimilar([]);
      setError(null);
    }
  }, [visible]);

  // Search before creating, to avoid duplicates.
  useEffect(() => {
    const q = name.trim();
    if (q.length < 2) return setSimilar([]);
    const h = setTimeout(() => {
      fetchCatalogue(q)
        .then((r) => setSimilar(r.crops.slice(0, 6)))
        .catch(() => setSimilar([]));
    }, 300);
    return () => clearTimeout(h);
  }, [name]);

  const save = async () => {
    if (name.trim().length < 2) return setError(t('errRequired'));
    setBusy(true);
    try {
      const res = await createCrop({ name: name.trim(), category, unit, ...(isRTL ? { name_ar: name.trim() } : {}) });
      onReady(res.crop);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'crop_exists') onReady((e.details as { crop: Crop }).crop);
      else setError(e instanceof ApiError && e.status === 400 ? t('errRequired') : t('errServer'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('close')} />
      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <Txt variant="h2">{t('newProductTitle')}</Txt>
        <Txt variant="muted" style={{ marginBottom: spacing.lg }}>
          {t('newProductText')}
        </Txt>
        <Field
          label={t('productName')}
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError(null);
          }}
          placeholder={t('productNameHint')}
          maxLength={40}
          autoFocus
          error={error}
        />
        {similar.length ? (
          <View style={{ marginTop: -spacing.sm, marginBottom: spacing.md }}>
            <Txt variant="small" style={{ marginBottom: 6 }}>
              {t('similarProducts')}
            </Txt>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 6 }}>
              {similar.map((c) => (
                <Chip key={c.key} label={productForCrop(c).name[lang]} icon={<ProductIcon product={productForCrop(c)} size={16} />} onPress={() => onReady(c)} />
              ))}
            </View>
          </View>
        ) : null}
        <Txt variant="label" style={{ marginBottom: spacing.xs }}>
          {t('category')}
        </Txt>
        <HScroll>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={t(`category_${c}` as TranslationKey)} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </HScroll>
        <Txt variant="label" style={{ marginTop: spacing.lg, marginBottom: spacing.xs }}>
          {t('soldBy')}
        </Txt>
        <Segmented<Unit>
          value={unit}
          onChange={setUnit}
          options={(['kg', 'L', 'pcs'] as Unit[]).map((u) => ({ value: u, label: t(unitKey(u)) }))}
        />
        <Row style={{ gap: spacing.md, marginTop: spacing.xl }}>
          <Button title={t('cancel')} variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button title={t('save')} icon="checkmark" onPress={save} loading={busy} style={{ flex: 1.4 }} />
        </Row>
      </View>
    </Modal>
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
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
    paddingBottom: spacing.xxl + 8,
  },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.lg },
  iconBox: { width: 60, height: 60, borderRadius: radius.md, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  priceBox: {
    marginTop: spacing.xs,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    minHeight: 72,
  },
  priceInput: { flex: 1, minWidth: 0, fontSize: font.xxl, fontWeight: '700', color: colors.text, paddingVertical: spacing.sm },
});
