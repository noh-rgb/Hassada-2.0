import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { AuthShell } from '../components/AuthShell';
import { Button, Card, Field, IconCircle, Row, Txt } from '../components/ui';
import { useApp } from '../store/AppContext';
import { colors, spacing } from '../theme';
import { DEMO_RESET_CODE } from '../config';
import { normalizePhone } from '../services/format';

export default function Forgot() {
  const { t, accountExists, resetPassword } = useApp();
  const [stage, setStage] = useState<'phone' | 'code' | 'done'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [error, setError] = useState<string | null>(null);

  const sendCode = () => {
    const p = normalizePhone(phone);
    if (p.length !== 8) return setError(t('errPhone'));
    if (!accountExists(p)) return setError(t('errNoAccount'));
    // TODO: call your SMS backend here.
    setError(null);
    setStage('code');
  };

  const reset = () => {
    if (code.trim() !== DEMO_RESET_CODE) return setError(t('errCode'));
    if (pw.length < 4) return setError(t('errPasswordShort'));
    const err = resetPassword(normalizePhone(phone), pw);
    if (err) return setError(t(err));
    setStage('done');
  };

  return (
    <AuthShell
      title={t('resetTitle')}
      subtitle={stage === 'phone' ? t('resetText') : undefined}
      footer={
        stage === 'phone' ? (
          <Button title={t('sendCode')} icon="chatbubble-ellipses-outline" onPress={sendCode} />
        ) : stage === 'code' ? (
          <Button title={t('save')} icon="checkmark" onPress={reset} />
        ) : (
          <Button title={t('login')} icon="log-in-outline" onPress={() => router.replace('/login')} />
        )
      }
    >
      {stage === 'phone' ? (
        <Field label={t('phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" hint={t('phoneHint')} error={error} />
      ) : null}
      {stage === 'code' ? (
        <View>
          <Card style={{ backgroundColor: colors.infoBg, marginBottom: spacing.lg }}>
            <Txt variant="label" color={colors.info}>
              {t('demoCode', { code: DEMO_RESET_CODE })}
            </Txt>
          </Card>
          <Field label={t('code')} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
          <Field label={t('newPassword')} value={pw} onChangeText={setPw} secureTextEntry error={error} />
        </View>
      ) : null}
      {stage === 'done' ? (
        <Row style={{ gap: spacing.md }}>
          <IconCircle icon="checkmark" size={52} />
          <Txt variant="h3" style={{ flex: 1 }}>
            {t('resetDone')}
          </Txt>
        </Row>
      ) : null}
    </AuthShell>
  );
}
