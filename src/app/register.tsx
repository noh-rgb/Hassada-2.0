import React, { useState } from 'react';
import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { AuthShell } from '../components/AuthShell';
import { Button, Field, Txt } from '../components/ui';
import { useApp } from '../store/AppContext';
import { colors, spacing } from '../theme';
import type { TranslationKey } from '../i18n';
import { normalizePhone } from '../services/format';
import { COMMUNITY_PRICES } from '../config';

export default function Register() {
  const { t, register } = useApp();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<'name' | 'phone' | 'pw' | 'pw2' | 'server', TranslationKey>>>({});

  const submit = async () => {
    const e: typeof errors = {};
    const p = normalizePhone(phone);
    if (!name.trim()) e.name = 'errRequired';
    if (p.length !== 8) e.phone = 'errPhone';
    if (COMMUNITY_PRICES ? pw.length < 8 || !/\d/.test(pw) || !/[^\d\s]/.test(pw) : pw.length < 4) {
      e.pw = COMMUNITY_PRICES ? 'errPasswordRule' : 'errPasswordShort';
    }
    if (pw !== pw2) e.pw2 = 'errPasswordMatch';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const err = await register(name, p, pw);
    setBusy(false);
    if (err) {
      setErrors(err === 'errExists' ? { phone: err } : err === 'errPasswordRule' ? { pw: err } : { server: err });
      return;
    }
    router.replace('/setup/location');
  };

  return (
    <AuthShell
      title={t('createAccount')}
      subtitle={t('welcomeText')}
      footer={
        <>
          <Button title={t('createAccount')} icon="checkmark" onPress={submit} loading={busy} />
          <Pressable onPress={() => router.replace('/login')} style={{ padding: spacing.md }} accessibilityRole="link">
            <Txt center variant="label" color={colors.primary}>
              {t('haveAccount')}
            </Txt>
          </Pressable>
        </>
      }
    >
      <Field label={t('fullName')} value={name} onChangeText={setName} autoComplete="name" textContentType="name" error={errors.name && t(errors.name)} />
      <Field
        label={t('phone')}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        autoComplete="tel"
        hint={t('phoneHint')}
        error={errors.phone && t(errors.phone)}
      />
      {errors.server ? (
        <Txt variant="label" color={colors.down} style={{ marginBottom: spacing.md }}>
          {t(errors.server)}
        </Txt>
      ) : null}
      <Field
        label={t('password')}
        value={pw}
        onChangeText={setPw}
        secureTextEntry
        autoComplete="new-password"
        hint={COMMUNITY_PRICES ? t('errPasswordRule') : undefined}
        error={errors.pw && t(errors.pw)}
      />
      <Field label={t('confirmPassword')} value={pw2} onChangeText={setPw2} secureTextEntry error={errors.pw2 && t(errors.pw2)} />
    </AuthShell>
  );
}
