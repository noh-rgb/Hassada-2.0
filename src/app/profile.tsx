import React, { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Avatar } from '../components/Avatar';
import { Button, Card, Chip, Divider, HScroll, IconCircle, ListRow, Row, SectionTitle, Txt, useDir } from '../components/ui';
import { useApp } from '../store/AppContext';
import { useCart } from '../services/useCart';
import { LANGUAGES } from '../i18n';
import { marketById } from '../data/markets';
import { productById } from '../data/products';
import { colors, font, radius, spacing } from '../theme';
import { productEmojiText } from '../components/ProductIcon';

const DISTANCES = [20, 40, 60, 100, 200];

export default function Profile() {
  const { t, lang, user, settings, location, updateUser, updateSettings, logout } = useApp();
  const { status, cart, savedCartName } = useCart();
  const { textAlign } = useDir();
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(user?.name ?? '');

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 });
    if (!res.canceled && res.assets[0]) updateUser({ photoUri: res.assets[0].uri });
  };

  const saveName = () => {
    if (name.trim()) updateUser({ name: name.trim() });
    setEditingName(false);
  };

  const confirmLogout = () =>
    Alert.alert(t('logout'), t('logoutConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('logout'),
        style: 'destructive',
        onPress: () => {
          logout();
          router.dismissAll?.();
          router.replace('/welcome');
        },
      },
    ]);

  const productNames = settings.preferredProducts.map((id) => productById(id)).filter(Boolean).map((p) => `${productEmojiText(p)} ${p!.name[lang]}`.trim());
  const marketNames = settings.preferredMarkets.map((id) => marketById(id)?.name[lang]).filter(Boolean) as string[];

  return (
    <Screen
      back
      title={t('profileTitle')}
      explain="explain_profile"
      headerContent={
        <View style={{ alignItems: 'center', marginTop: spacing.sm }}>
          <Pressable onPress={pickPhoto} accessibilityRole="button" accessibilityLabel={t('changePhoto')}>
            <Avatar name={user?.name} uri={user?.photoUri} size={96} />
            <View
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: colors.sun,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2,
                borderColor: colors.primary,
              }}
            >
              <Ionicons name="camera" size={16} color={colors.primaryDark} />
            </View>
          </Pressable>
          {editingName ? (
            <Row style={{ marginTop: spacing.md, gap: spacing.sm }}>
              <TextInput
                value={name}
                onChangeText={setName}
                autoFocus
                onSubmitEditing={saveName}
                style={{
                  backgroundColor: '#fff',
                  borderRadius: radius.md,
                  paddingHorizontal: spacing.md,
                  minHeight: 46,
                  minWidth: 200,
                  fontSize: font.md,
                  textAlign,
                }}
              />
              <Pressable onPress={saveName} hitSlop={10} accessibilityLabel={t('save')}>
                <Ionicons name="checkmark-circle" size={36} color="#fff" />
              </Pressable>
            </Row>
          ) : (
            <Pressable onPress={() => setEditingName(true)} style={{ marginTop: spacing.md }} accessibilityLabel={t('edit')}>
              <Row style={{ gap: 6 }}>
                <Txt variant="title" color="#fff">
                  {user?.name}
                </Txt>
                <Ionicons name="pencil" size={16} color="rgba(255,255,255,0.8)" />
              </Row>
            </Pressable>
          )}
          <Txt color="rgba(255,255,255,0.8)" center>
            {'\u2066'}+216 {user?.phone}{'\u2069'}
          </Txt>
        </View>
      }
    >
      <SectionTitle>{t('settings')}</SectionTitle>
      <Card style={{ paddingVertical: spacing.xs }}>
        <ListRow
          left={<IconCircle icon="location" />}
          title={t('farmLocation')}
          subtitle={settings.location?.label ?? location.label}
          onPress={() => router.push('/setup/location?edit=1')}
        />
        <Divider />
        <ListRow
          left={<IconCircle icon="language" />}
          title={t('language')}
          subtitle={LANGUAGES.find((l) => l.code === lang)?.label}
          onPress={() => router.push('/language')}
        />
        <Divider />
        <ListRow
          left={<IconCircle icon="leaf" />}
          title={t('preferredProducts')}
          subtitle={productNames.join(' · ') || '—'}
          onPress={() => router.push('/setup/products?edit=1')}
        />
        <Divider />
        <ListRow
          left={<IconCircle icon="storefront" />}
          title={t('preferredMarkets')}
          subtitle={marketNames.join(' · ') || '—'}
          onPress={() => router.push('/setup/markets?edit=1')}
        />
      </Card>

      <Card style={{ marginTop: spacing.md }}>
        <Txt variant="h3">{t('maxDistance')}</Txt>
        <HScroll style={{ marginTop: spacing.md }}>
          {DISTANCES.map((d) => (
            <Chip key={d} label={t('km', { km: d })} selected={settings.maxDistanceKm === d} onPress={() => updateSettings({ maxDistanceKm: d })} />
          ))}
        </HScroll>
      </Card>

      <Card style={{ marginTop: spacing.md, paddingVertical: spacing.xs }}>
        <ListRow
          left={<IconCircle icon="scale" color={status === 'connected' ? colors.up : colors.primary} bg={status === 'connected' ? colors.upBg : colors.primaryTint} />}
          title={t('connectedCart')}
          subtitle={status === 'connected' ? `${t('cartConnected')} · ${cart.name}` : savedCartName ?? t('notConnected')}
          onPress={() => router.push('/cart-connect')}
        />
        <Divider />
        <ListRow left={<IconCircle icon="notifications" />} title={t('notifications')} onPress={() => router.push('/alert-settings')} />
        <Divider />
        <ListRow left={<IconCircle icon="help-buoy" />} title={t('helpSupport')} onPress={() => router.push('/help')} />
      </Card>

      <Button title={t('logout')} icon="log-out-outline" variant="danger" onPress={confirmLogout} style={{ marginTop: spacing.xl }} />
      <Txt variant="small" center style={{ marginTop: spacing.lg }}>
        {t('appName')} · v1.0.0
      </Txt>
    </Screen>
  );
}
