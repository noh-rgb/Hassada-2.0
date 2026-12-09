import React, { useState } from 'react';
import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { AuthShell } from '../components/AuthShell';
import { Button, Field, Txt } from '../components/ui';
import { useApp } from '../store/AppContext';
import { colors, spacing } from '../theme';
import type { TranslationKey } from '../i18n';
import { normalizePhone } from '../services/format';

export default function Register() {
  const { t, register } = useApp();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'name' | 'phone' | 'pw' | 'pw2', TranslationKey>>>({});

  const submit = () => {
    const e: typeof errors = {};
    const p = normalizePhone(phone);
    if (!name.trim()) e.name = 'errRequired';
    if (p.length !== 8) e.phone = 'errPhone';
    if (pw.length < 4) e.pw = 'errPasswordShort';
    if (pw !== pw2) e.pw2 = 'errPasswordMatch';
    setErrors(e);
    if (Object.keys(e).length) return;
    const err = register(name, p, pw);
    if (err) {
      setErrors({ phone: err });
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
          <Button title={t('createAccount')} icon="checkmark" onPress={submit} />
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
      <Field label={t('password')} value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" error={errors.pw && t(errors.pw)} />
      <Field label={t('confirmPassword')} value={pw2} onChangeText={setPw2} secureTextEntry error={errors.pw2 && t(errors.pw2)} />
    </AuthShell>
  );
}
