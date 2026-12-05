import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { wallpaperColors, type Settings } from '../logic/themes';

export function Wallpaper({ settings, children }: { settings: Settings; children?: ReactNode }) {
  const custom = settings.wallpaper === 'custom' && /^https?:\/\//i.test(settings.customWall.trim());
  const colors = wallpaperColors(settings);
  return (
    <View style={styles.fill}>
      {custom ? (
        <Image source={{ uri: settings.customWall.trim() }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <LinearGradient colors={colors} style={StyleSheet.absoluteFill} />
      )}
      {settings.wallpaper === 'neon' ? <NeonGrid accent={settings.accent} /> : null}
      {children}
    </View>
  );
}

function NeonGrid({ accent }: { accent: string }) {
  const lines = [];
  for (let i = 0; i < 14; i++) {
    lines.push(<View key={`h${i}`} style={[styles.h, { top: i * 48, backgroundColor: accent }]} />);
    lines.push(<View key={`v${i}`} style={[styles.v, { left: i * 48, backgroundColor: accent }]} />);
  }
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>{lines}</View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#0b0b10' },
  h: { position: 'absolute', left: 0, right: 0, height: 1, opacity: 0.28 },
  v: { position: 'absolute', top: 0, bottom: 0, width: 1, opacity: 0.28 },
});
