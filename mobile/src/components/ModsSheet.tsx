import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { COLORS, PRESETS, WALLPAPERS, type WallpaperId } from '../logic/themes';
import { ink } from '../theme/ink';
import { useBrowser } from '../state/BrowserProvider';
import { Sheet } from './Sheet';

export function ModsSheet() {
  const { browser, dispatch, setPanel } = useBrowser();
  const { settings } = browser;
  const [custom, setCustom] = useState(settings.customWall);
  const accent = settings.accent;

  return (
    <Sheet title="VORTEX MODS" accent={accent} onClose={() => setPanel(null)}>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.section}>Theme presets</Text>
        <View style={styles.wrap}>
          {PRESETS.map((preset) => (
            <Pressable
              key={preset.name}
              onPress={() => dispatch({ type: 'patch-settings', settings: { accent: preset.accent, wallpaper: preset.wallpaper } })}
              style={[styles.preset, { borderLeftColor: preset.accent }]}
            >
              <Text style={styles.presetText}>{preset.name}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.section}>Accent color</Text>
        <View style={styles.wrap}>
          {COLORS.map((color) => (
            <Pressable
              key={color}
              accessibilityLabel={color}
              onPress={() => dispatch({ type: 'patch-settings', settings: { accent: color } })}
              style={[styles.swatch, { backgroundColor: color }, color === accent && styles.swatchOn]}
            />
          ))}
        </View>
        <Text style={styles.section}>Wallpaper</Text>
        {(Object.keys(WALLPAPERS) as WallpaperId[]).map((id) => (
          <Pressable
            key={id}
            onPress={() => dispatch({ type: 'patch-settings', settings: { wallpaper: id } })}
            style={[styles.wall, settings.wallpaper === id && { borderColor: accent }]}
          >
            <View style={[styles.dot, { backgroundColor: WALLPAPERS[id].colors[0] }]} />
            <Text style={styles.rowText}>{WALLPAPERS[id].name}</Text>
          </Pressable>
        ))}
        <TextInput
          value={custom}
          onChangeText={setCustom}
          onEndEditing={() => dispatch({ type: 'patch-settings', settings: { wallpaper: 'custom', customWall: custom.trim() } })}
          placeholder="Image web address for a custom wallpaper"
          placeholderTextColor={ink.hint}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        <View style={styles.row}>
          <Text style={styles.rowText}>Ad blocker</Text>
          <Switch
            value={settings.adBlock}
            onValueChange={(adBlock) => dispatch({ type: 'patch-settings', settings: { adBlock } })}
            trackColor={{ true: accent, false: ink.line }}
          />
        </View>
        <Text style={styles.hint}>
          Stopped {browser.blockedCount} requests to known ad and tracker sites. On iPhone, some ads from the website itself can still appear.
        </Text>
        <View style={styles.row}>
          <Text style={styles.rowText}>Neon glow</Text>
          <Switch
            value={settings.glow}
            onValueChange={(glow) => dispatch({ type: 'patch-settings', settings: { glow } })}
            trackColor={{ true: accent, false: ink.line }}
          />
        </View>
        <View style={styles.row}>
          <Text style={styles.rowText}>Retro scanlines</Text>
          <Switch
            value={settings.scanlines}
            onValueChange={(scanlines) => dispatch({ type: 'patch-settings', settings: { scanlines } })}
            trackColor={{ true: accent, false: ink.line }}
          />
        </View>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 10, paddingBottom: 40 },
  section: { color: ink.hint, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', marginTop: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: { backgroundColor: ink.button, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, borderLeftWidth: 4 },
  presetText: { color: ink.text, fontWeight: '700' },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: 'transparent' },
  swatchOn: { borderColor: '#fff' },
  wall: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: ink.card, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: 'transparent' },
  dot: { width: 18, height: 18, borderRadius: 9 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  rowText: { color: ink.text, fontSize: 16, fontWeight: '600' },
  hint: { color: ink.hint, lineHeight: 18 },
  input: { backgroundColor: ink.input, color: ink.text, borderRadius: 8, borderWidth: 1, borderColor: ink.line, padding: 10 },
});
