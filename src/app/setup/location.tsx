import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { AuthShell } from '../../components/AuthShell';
import { Button, Card, Row, Txt } from '../../components/ui';
import { useApp } from '../../store/AppContext';
import { REGIONS } from '../../data/regions';
import { colors, font, radius, spacing } from '../../theme';
import type { FarmLocation } from '../../store/types';
import { distanceKm } from '../../services/geo';

export default function SetupLocation() {
  const { t, lang, settings, updateSettings, isRTL } = useApp();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const [loc, setLoc] = useState<FarmLocation | undefined>(settings.location);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);

  const useGps = async () => {
    setBusy(true);
    setDenied(false);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setDenied(true);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      let label = `${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)}`;
      try {
        const [place] = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        if (place) label = [place.city || place.subregion, place.region].filter(Boolean).join(', ') || label;
      } catch {
        // Reverse geocoding needs internet; coordinates are enough.
      }
      // Governorate = the closest region centre (used for local price estimates).
      const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const region = REGIONS.reduce((a, b) => (distanceKm(here, b) < distanceKm(here, a) ? b : a));
      setLoc({ ...here, label, regionId: region.id });
    } catch {
      setDenied(true);
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    if (!loc) return;
    updateSettings({ location: loc });
    if (edit) router.back();
    else router.push('/setup/products');
  };

  return (
    <AuthShell
      step={edit ? undefined : 1}
      title={t('setupLocationTitle')}
      subtitle={t('setupLocationText')}
      footer={<Button title={edit ? t('save') : t('continue')} onPress={next} disabled={!loc} />}
    >
      <Button title={busy ? t('locating') : t('useMyLocation')} icon="locate" onPress={useGps} loading={busy} />
      {loc ? (
        <Card style={{ marginTop: spacing.lg, backgroundColor: colors.primaryTint }}>
          <Row style={{ gap: spacing.md }}>
            <Ionicons name="location" size={26} color={colors.primary} />
            <Txt variant="h3" style={{ flex: 1 }}>
              {t('locationSet', { place: loc.label })}
            </Txt>
          </Row>
        </Card>
      ) : null}
      {denied ? (
        <Txt variant="muted" color={colors.warning} style={{ marginTop: spacing.md }}>
          {t('locationDenied')}
        </Txt>
      ) : null}

      <Txt variant="h3" style={{ marginTop: spacing.xl, marginBottom: spacing.md }}>
        {t('orChooseRegion')}
      </Txt>
      <View style={[styles.wrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        {REGIONS.map((r) => {
          const on = loc?.label === r.name[lang] && loc.lat === r.lat;
          return (
            <Pressable
              key={r.id}
              onPress={() => setLoc({ lat: r.lat, lng: r.lng, label: r.name[lang], regionId: r.id })}
              style={[styles.region, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
            >
              <Text style={[styles.regionText, on && { color: '#fff' }]}>{r.name[lang]}</Text>
            </Pressable>
          );
        })}
      </View>
      {busy ? <ActivityIndicator style={{ marginTop: spacing.lg }} color={colors.primary} /> : null}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  wrap: { flexWrap: 'wrap', gap: spacing.sm },
  region: {
    paddingHorizontal: spacing.lg,
    minHeight: 46,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  regionText: { fontSize: font.sm, fontWeight: '600', color: colors.text },
});
