import React, { useState } from 'react';
import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { AuthShell } from '../components/AuthShell';
import { Button, Field, Txt } from '../components/ui';
import { useApp } from '../store/AppContext';
import { colors, spacing } from '../theme';
import { normalizePhone } from '../services/format';

export default function Login() {
  const { t, login } = useApp();
  const [phone, setPhone] = useState('');
  const [pw, setPw] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const p = normalizePhone(phone);
    if (p.length !== 8) return setError(t('errPhone'));
    if (!pw) return setError(t('errRequired'));
    setBusy(true);
    const err = await login(p, pw);
    setBusy(false);
    if (err) return setError(t(err));
    router.replace('/');
  };

  return (
    <AuthShell
      title={t('login')}
      footer={
        <>
          <Button title={t('login')} icon="log-in-outline" onPress={submit} loading={busy} />
          <Pressable onPress={() => router.replace('/register')} style={{ padding: spacing.md }} accessibilityRole="link">
            <Txt center variant="label" color={colors.primary}>
              {t('noAccount')}
            </Txt>
          </Pressable>
        </>
      }
    >
      <Field label={t('phone')} value={phone} onChangeText={(v) => { setPhone(v); setError(null); }} keyboardType="phone-pad" autoComplete="tel" hint={t('phoneHint')} />
      <Field label={t('password')} value={pw} onChangeText={(v) => { setPw(v); setError(null); }} secureTextEntry autoComplete="current-password" error={error} />
      <Pressable onPress={() => router.push('/forgot')} style={{ paddingVertical: spacing.sm }} accessibilityRole="link">
        <Txt variant="label" color={colors.primary}>
          {t('forgotPassword')}
        </Txt>
      </Pressable>
    </AuthShell>
  );
}
