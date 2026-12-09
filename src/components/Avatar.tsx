import React from 'react';
import { Image, Text, View } from 'react-native';
import { colors } from '../theme';

export function Avatar({ name, uri, size = 46, ring = true }: { name?: string; uri?: string; size?: number; ring?: boolean }) {
  const initials = (name ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.sun,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderWidth: ring ? 2 : 0,
        borderColor: 'rgba(255,255,255,0.8)',
      }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} />
      ) : (
        <Text style={{ fontSize: size * 0.38, fontWeight: '700', color: colors.primaryDark }}>{initials}</Text>
      )}
    </View>
  );
}
