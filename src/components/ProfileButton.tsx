import React from 'react';
import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../store/AppContext';
import { Avatar } from './Avatar';

/** Profile icon shown in the top corner of every main screen. */
export function ProfileButton() {
  const { user, t } = useApp();
  return (
    <Pressable onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel={t('profileTitle')} hitSlop={8}>
      <Avatar name={user?.name} uri={user?.photoUri} size={44} />
    </Pressable>
  );
}
