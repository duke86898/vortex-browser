import { useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { blockingScript } from '../logic/adblock';
import { activeTab, MAX_TABS, type Tab } from '../logic/browser';
import { displayHost, isWebUrl, resolveAddress } from '../logic/url';
import { useBrowser } from '../state/BrowserProvider';
import { ink } from '../theme/ink';
import { AccountSheet } from './AccountSheet';
import { BookmarksSheet } from './BookmarksSheet';
import { HelperSheet } from './HelperSheet';
import { HistorySheet } from './HistorySheet';
import { HomePane } from './HomePane';
import { ModsSheet } from './ModsSheet';
import { WebPane } from './WebPane';

const SCRIPT = blockingScript();

export function BrowserScreen() {
  const { ready, browser, dispatch, panel, setPanel, sessionEmail } = useBrowser();
  const tab = activeTab(browser);
  const accent = browser.settings.accent;
  const refs = useRef<Record<string, { goBack: () => void; goForward: () => void; reload: () => void } | null>>({});
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const shown = editing ? draft : tab.currentUrl ?? '';

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (panel) {
        setPanel(null);
        return true;
      }
      const current = activeTab(browser);
      if (!current.sourceUrl) return false;
      const ref = refs.current[current.id];
      if (current.canGoBack && ref) {
        ref.goBack();
        return true;
      }
      dispatch({ type: 'home', tabId: current.id });
      return true;
    });
    return () => sub.remove();
  }, [browser, dispatch, panel, setPanel]);

  function go(text: string) {
    const url = resolveAddress(text);
    if (!url) {
      Alert.alert('Check that address', 'Type a website like example.com, or a few words to search.');
      return;
    }
    dispatch({ type: 'navigate', tabId: tab.id, url });
    setEditing(false);
  }

  function addTab(isPrivate: boolean) {
    if (browser.tabs.length >= MAX_TABS) {
      Alert.alert('Too many tabs', 'Close a tab first. A phone keeps up to eight.');
      return;
    }
    dispatch({ type: 'new-tab', private: isPrivate });
    setEditing(false);
  }

  function goBack() {
    const ref = refs.current[tab.id];
    if (tab.sourceUrl && tab.canGoBack && ref) {
      ref.goBack();
      return;
    }
    if (tab.sourceUrl) dispatch({ type: 'home', tabId: tab.id });
  }

  if (!ready) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={[styles.boot, { color: accent }]}>VORTEX</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} keyboardShouldPersistTaps="handled">
        {browser.tabs.map((item) => (
          <View key={item.id} style={[styles.chip, item.id === tab.id && { borderColor: accent }]}>
            <Pressable onPress={() => dispatch({ type: 'select-tab', id: item.id })} style={styles.chipMain}>
              <Text numberOfLines={1} style={[styles.chipText, item.private && { color: accent }]}>{labelFor(item)}</Text>
            </Pressable>
            <Pressable accessibilityLabel={`Close ${labelFor(item)}`} hitSlop={8} onPress={() => dispatch({ type: 'close-tab', id: item.id })}>
              <Text style={styles.close}>✕</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.address, { borderBottomColor: accent }]}>
        <Tool label="Back" glyph="◀" disabled={!tab.sourceUrl} onPress={goBack} />
        <Tool label="Forward" glyph="▶" disabled={!tab.canGoForward} onPress={() => refs.current[tab.id]?.goForward()} />
        <Tool label="Reload" glyph="⟳" disabled={!tab.sourceUrl} onPress={() => refs.current[tab.id]?.reload()} />
        <TextInput
          value={shown}
          onChangeText={(value) => {
            setEditing(true);
            setDraft(value);
          }}
          onFocus={() => {
            setEditing(true);
            setDraft(tab.currentUrl ?? '');
          }}
          onBlur={() => setEditing(false)}
          onSubmitEditing={() => go(shown)}
          placeholder="Search or type a website"
          placeholderTextColor={ink.hint}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          selectTextOnFocus
          style={styles.input}
        />
        <Pressable accessibilityRole="button" accessibilityLabel="Go" onPress={() => go(shown)} style={[styles.go, { backgroundColor: accent }]}>
          <Text style={styles.goText}>Go</Text>
        </Pressable>
      </View>

      <View style={styles.stage}>
        {browser.tabs.map((item) => (
          <WebPane
            key={item.id}
            tab={item}
            active={item.id === tab.id}
            adBlock={browser.settings.adBlock}
            script={SCRIPT}
            accent={accent}
            onRef={(node) => {
              refs.current[item.id] = node;
            }}
            onBlocked={() => dispatch({ type: 'note-blocked' })}
            onNav={(update) =>
              dispatch({
                type: 'nav-update',
                tabId: item.id,
                url: update.url,
                title: update.title,
                canGoBack: update.canGoBack,
                canGoForward: update.canGoForward,
                loading: update.loading,
                now: Date.now(),
              })
            }
            onOpenWindow={(url) => {
              if (!isWebUrl(url)) return;
              if (browser.tabs.length >= MAX_TABS) {
                Alert.alert('Too many tabs', 'Close a tab first.');
                return;
              }
              dispatch({ type: 'new-tab', private: item.private, url });
            }}
          />
        ))}
        {!tab.sourceUrl ? (
          <HomePane
            tab={tab}
            settings={browser.settings}
            favorites={browser.favorites}
            onGo={go}
            onOpen={(url) => dispatch({ type: 'navigate', tabId: tab.id, url })}
          />
        ) : null}
        {browser.settings.scanlines ? <Scanlines /> : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tools} keyboardShouldPersistTaps="handled">
        <Tool label="Home" glyph="Home" onPress={() => dispatch({ type: 'home', tabId: tab.id })} />
        <Tool
          label={tab.currentUrl && browser.favorites.includes(tab.currentUrl) ? 'Unfavorite' : 'Favorite'}
          glyph="★"
          color={tab.currentUrl && browser.favorites.includes(tab.currentUrl) ? accent : ink.text}
          disabled={!isWebUrl(tab.currentUrl)}
          onPress={() => tab.currentUrl && dispatch({ type: 'toggle-favorite', url: tab.currentUrl })}
        />
        <Tool label="Bookmarks" glyph="🔖" onPress={() => setPanel('bookmarks')} />
        <Tool label="History" glyph="History" onPress={() => setPanel('history')} />
        <Tool label="Private tab" glyph="Private" color={accent} onPress={() => addTab(true)} />
        <Tool label="New tab" glyph="+" onPress={() => addTab(false)} />
        <Tool label={sessionEmail ? 'Account signed in' : 'Account'} glyph="👤" onPress={() => setPanel('account')} />
        <Tool label="Mods" glyph="MODS" color={accent} onPress={() => setPanel('mods')} />
        <Tool label="Helper" glyph="Helper" onPress={() => setPanel('helper')} />
        <Text style={styles.ads}>Ads {browser.blockedCount}</Text>
      </ScrollView>

      {panel === 'mods' ? <ModsSheet /> : null}
      {panel === 'bookmarks' ? <BookmarksSheet /> : null}
      {panel === 'history' ? <HistorySheet /> : null}
      {panel === 'account' ? <AccountSheet /> : null}
      {panel === 'helper' ? <HelperSheet /> : null}
    </SafeAreaView>
  );
}

function labelFor(tab: Tab): string {
  if (tab.private && !tab.currentUrl) return 'Private';
  if (!tab.currentUrl) return 'Home';
  try {
    return displayHost(tab.currentUrl);
  } catch {
    return tab.private ? 'Private' : 'Tab';
  }
}

function Tool({
  label,
  glyph,
  onPress,
  disabled,
  color,
}: {
  label: string;
  glyph: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={[styles.tool, disabled && { opacity: 0.35 }]}>
      <Text style={[styles.toolText, color ? { color } : null]}>{glyph}</Text>
    </Pressable>
  );
}

function Scanlines() {
  const lines = [];
  for (let i = 0; i < 80; i++) lines.push(<View key={i} style={styles.scan} />);
  return (
    <View pointerEvents="none" style={styles.scanWrap}>
      {lines}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: ink.bg },
  boot: { fontSize: 28, fontWeight: '900', letterSpacing: 8, textAlign: 'center', marginTop: 80 },
  tabs: { paddingHorizontal: 8, paddingTop: 6, gap: 6, alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: ink.card, borderRadius: 14, paddingLeft: 10, paddingRight: 8, paddingVertical: 6, borderWidth: 1, borderColor: 'transparent', maxWidth: 160 },
  chipMain: { maxWidth: 120 },
  chipText: { color: ink.text, fontSize: 13 },
  close: { color: ink.hint, fontSize: 12 },
  address: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: 2 },
  input: { flex: 1, backgroundColor: ink.input, color: ink.text, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: ink.line },
  go: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  goText: { color: '#fff', fontWeight: '800' },
  stage: { flex: 1 },
  tools: { alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 6, backgroundColor: ink.bar },
  tool: { backgroundColor: ink.button, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, minHeight: 40, justifyContent: 'center' },
  toolText: { color: ink.text, fontWeight: '700' },
  ads: { color: ink.hint, alignSelf: 'center', paddingHorizontal: 8 },
  scanWrap: { ...StyleSheet.absoluteFill, justifyContent: 'space-between' },
  scan: { height: 2, backgroundColor: 'rgba(0,0,0,0.18)' },
});
