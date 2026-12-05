import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import type { Tab } from '../logic/browser';
import { displayHost } from '../logic/url';
import { ink } from '../theme/ink';
import { Wallpaper } from './Wallpaper';
import type { Settings } from '../logic/themes';

export function HomePane({
  tab,
  settings,
  favorites,
  onGo,
  onOpen,
}: {
  tab: Tab;
  settings: Settings;
  favorites: string[];
  onGo: (text: string) => void;
  onOpen: (url: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [clock, setClock] = useState(formatClock(new Date()));
  const width = useWindowDimensions().width;
  const tile = Math.min(104, Math.floor((width - 48) / 3));

  useEffect(() => {
    const timer = setInterval(() => setClock(formatClock(new Date())), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <Wallpaper settings={settings}>
      <View style={styles.body}>
        <Text style={styles.clock}>{clock}</Text>
        <Text style={[styles.logo, { color: settings.accent }, settings.glow && { textShadowColor: settings.accent, textShadowRadius: 16 }]}>
          VORTEX
        </Text>
        {tab.private ? (
          <Text style={styles.private}>
            Private tab. Vortex won’t save this tab in history, and the helper can’t see it.
          </Text>
        ) : (
          <Text style={styles.hint}>Search or open a site. Star a page to keep it here.</Text>
        )}
        <View style={styles.searchRow}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search or type a website"
            placeholderTextColor={ink.hint}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => {
              if (query.trim()) onGo(query);
            }}
            style={[styles.input, { borderColor: settings.accent }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go"
            onPress={() => query.trim() && onGo(query)}
            style={[styles.go, { backgroundColor: settings.accent }]}
          >
            <Text style={styles.goText}>Go</Text>
          </Pressable>
        </View>
        <View style={styles.grid}>
          {favorites.map((url) => (
            <Pressable
              key={url}
              accessibilityRole="button"
              accessibilityLabel={displayHost(url)}
              onPress={() => onOpen(url)}
              style={[styles.tile, { width: tile, borderColor: 'rgba(255,255,255,0.08)' }]}
            >
              <View style={[styles.mark, { backgroundColor: settings.accent }]}>
                <Text style={styles.markText}>{displayHost(url).slice(0, 1).toUpperCase()}</Text>
              </View>
              <Text numberOfLines={1} style={styles.tileLabel}>{displayHost(url)}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Wallpaper>
  );
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 12 },
  clock: { color: '#fff', fontSize: 56, fontWeight: '200', letterSpacing: 2 },
  logo: { fontSize: 28, fontWeight: '900', letterSpacing: 8 },
  hint: { color: 'rgba(255,255,255,0.7)', textAlign: 'center' },
  private: { color: '#fff', textAlign: 'center', lineHeight: 20, paddingHorizontal: 12 },
  searchRow: { flexDirection: 'row', gap: 8, width: '100%', maxWidth: 520 },
  input: {
    flex: 1,
    backgroundColor: 'rgba(10,10,14,0.75)',
    color: '#fff',
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  go: { borderRadius: 12, paddingHorizontal: 16, justifyContent: 'center' },
  goText: { color: '#fff', fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 8 },
  tile: {
    backgroundColor: 'rgba(20,20,26,0.75)',
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
    gap: 8,
  },
  mark: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  markText: { color: '#fff', fontWeight: '800' },
  tileLabel: { color: '#fff', fontSize: 12, maxWidth: 90 },
});
