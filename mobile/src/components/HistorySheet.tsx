import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { activeTab } from '../logic/browser';
import { ink } from '../theme/ink';
import { useBrowser } from '../state/BrowserProvider';
import { Sheet } from './Sheet';

export function HistorySheet() {
  const { browser, dispatch, setPanel } = useBrowser();
  const accent = browser.settings.accent;
  return (
    <Sheet title="HISTORY" accent={accent} onClose={() => setPanel(null)}>
      <View style={styles.tools}>
        <Text style={styles.hint}>Private tabs are never added here.</Text>
        <Pressable
          onPress={() => {
            Alert.alert('Clear history?', 'This removes the list on this phone.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Clear', style: 'destructive', onPress: () => dispatch({ type: 'clear-history' }) },
            ]);
          }}
          style={styles.clear}
        >
          <Text style={styles.clearText}>Clear</Text>
        </Pressable>
      </View>
      <FlatList
        data={browser.history}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<Text style={styles.empty}>No history yet.</Text>}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              dispatch({ type: 'navigate', tabId: activeTab(browser).id, url: item.url });
              setPanel(null);
            }}
            style={styles.row}
          >
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.title}>{item.title}</Text>
              <Text numberOfLines={1} style={styles.url}>{item.url}</Text>
            </View>
            <Pressable onPress={() => dispatch({ type: 'remove-history', id: item.id })} hitSlop={8}>
              <Text style={{ color: ink.hint }}>✕</Text>
            </Pressable>
          </Pressable>
        )}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  tools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  hint: { color: ink.hint, flex: 1, paddingRight: 12 },
  clear: { backgroundColor: ink.button, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  clearText: { color: ink.text, fontWeight: '700' },
  empty: { color: ink.hint, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: ink.line },
  title: { color: ink.text, fontWeight: '700' },
  url: { color: ink.hint, marginTop: 2 },
});
