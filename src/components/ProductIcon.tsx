import React from 'react';
import { Text } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import type { Product } from '../data/products';

/** Products drawn as vector icons because Unicode has no emoji for them. */
const DRAWN: Record<string, (size: number) => React.ReactElement> = {
  fig: (size) => <FigIcon size={size} />,
  pistachio: (size) => <PistachioIcon size={size} />,
};

/** A pistachio: beige half-open shell with the green kernel showing. */
export function PistachioIcon({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityRole="image">
      <Defs>
        <LinearGradient id="pisShell" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F3E3C3" />
          <Stop offset="1" stopColor="#C9A97A" />
        </LinearGradient>
        <LinearGradient id="pisNut" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#B5D86A" />
          <Stop offset="0.6" stopColor="#6FA33B" />
          <Stop offset="1" stopColor="#7A4E7E" />
        </LinearGradient>
      </Defs>
      {/* back half of the shell */}
      <Path d="M14 40 C10 26 20 10 34 8 C48 7 56 20 52 34 C49 46 38 56 26 55 C19 54 16 48 14 40 Z" fill="url(#pisShell)" />
      {/* green kernel in the opening */}
      <Path d="M22 41 C20 30 27 18 37 15 C45 13 50 20 47 30 C44 40 36 47 29 47 C25 47 23 45 22 41 Z" fill="url(#pisNut)" />
      <Ellipse cx={33} cy={26} rx={3.5} ry={7} fill="#FFFFFF" fillOpacity={0.25} transform="rotate(35 33 26)" />
      {/* front lip of the shell */}
      <Path d="M14 40 C18 50 28 57 40 53 C34 54 24 52 19 45 C17 42 15 41 14 40 Z" fill="#B8935F" />
      <Path d="M52 34 C50 44 44 50 40 53" stroke="#A9824F" strokeWidth={1.6} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** A fig: purple teardrop body, green stem and leaf. */
export function FigIcon({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityRole="image">
      <Defs>
        <LinearGradient id="figBody" x1="0.2" y1="0.1" x2="0.8" y2="1">
          <Stop offset="0" stopColor="#9B5BA8" />
          <Stop offset="0.55" stopColor="#6B2F7A" />
          <Stop offset="1" stopColor="#3F1A4C" />
        </LinearGradient>
        <LinearGradient id="figLeaf" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#7DBA4A" />
          <Stop offset="1" stopColor="#3F7A2A" />
        </LinearGradient>
      </Defs>
      {/* body */}
      <Path
        d="M32 13 C27 20 13 29 13 43 C13 54 21.5 60 32 60 C42.5 60 51 54 51 43 C51 29 37 20 32 13 Z"
        fill="url(#figBody)"
      />
      {/* ribs */}
      <Path d="M32 16 C28 28 25 42 27 58" stroke="#2E1238" strokeOpacity={0.25} strokeWidth={1.4} fill="none" />
      <Path d="M32 16 C36 28 39 42 37 58" stroke="#2E1238" strokeOpacity={0.25} strokeWidth={1.4} fill="none" />
      {/* light */}
      <Ellipse cx={23} cy={40} rx={4.5} ry={9} fill="#FFFFFF" fillOpacity={0.22} transform="rotate(-15 23 40)" />
      {/* eye at the bottom */}
      <Ellipse cx={32} cy={58.5} rx={2.2} ry={1.2} fill="#2E1238" fillOpacity={0.6} />
      {/* stem */}
      <Path d="M32 14 C32 10 33 7 35 4" stroke="#5B7F2E" strokeWidth={3} strokeLinecap="round" fill="none" />
      {/* leaf */}
      <Path d="M34 9 C40 3 50 3 56 8 C50 14 40 15 34 9 Z" fill="url(#figLeaf)" />
      <Path d="M35 9 C42 8 48 8 55 8" stroke="#2F5E1E" strokeOpacity={0.6} strokeWidth={1} fill="none" />
    </Svg>
  );
}

/** Shows a product's icon: a drawn icon where one exists, otherwise its emoji. */
export function ProductIcon({ product, size = 28 }: { product: Product | undefined; size?: number }) {
  if (!product) return null;
  const drawn = DRAWN[product.id];
  if (drawn) return drawn(size * 1.2);
  return <Text style={{ fontSize: size, lineHeight: size * 1.25 }}>{product.emoji}</Text>;
}

/** Emoji to put inside plain text ("" for drawn icons, which can't go in a string). */
export const productEmojiText = (product: Product | undefined) => (product && !DRAWN[product.id] ? product.emoji : '');
