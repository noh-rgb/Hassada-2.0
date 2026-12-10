import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { AuthShell } from '../../components/AuthShell';
import { ProductGrid } from '../../components/domain';
import { Button, Txt } from '../../components/ui';
import { useApp } from '../../store/AppContext';
import { colors, spacing } from '../../theme';

export default function SetupProducts() {
  const { t, settings, updateSettings } = useApp();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const [selected, setSelected] = useState<string[]>(settings.preferredProducts);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const next = () => {
    updateSettings({ preferredProducts: selected });
    if (edit) router.back();
    else router.push('/setup/markets');
  };

  return (
    <AuthShell
      step={edit ? undefined : 2}
      title={t('setupProductsTitle')}
      subtitle={t('setupProductsText')}
      footer={
        <>
          {!selected.length ? (
            <Txt variant="small" center color={colors.textMuted}>
              {t('selectAtLeastOne')}
            </Txt>
          ) : null}
          <Button title={edit ? t('save') : t('continue')} onPress={next} disabled={!selected.length} />
        </>
      }
    >
      <ProductGrid selected={selected} onToggle={toggle} onAdd={(p) => setSelected((s) => [...s, p.id])} />
      <Txt variant="small" center style={{ marginTop: spacing.lg }}>
        {selected.length}
      </Txt>
    </AuthShell>
  );
}
