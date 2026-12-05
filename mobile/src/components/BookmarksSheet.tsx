import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { addBookmark, addFolder, deleteBookmark, deleteFolder, moveBookmark, renameBookmark, renameFolder } from '../logic/bookmarks';
import { activeTab } from '../logic/browser';
import { isWebUrl } from '../logic/url';
import { ink } from '../theme/ink';
import { useBrowser } from '../state/BrowserProvider';
import { Sheet } from './Sheet';

export function BookmarksSheet() {
  const { browser, dispatch, setPanel } = useBrowser();
  const accent = browser.settings.accent;
  const page = activeTab(browser);
  const pageUrl = isWebUrl(page.currentUrl) ? page.currentUrl : '';
  const [name, setName] = useState(pageUrl ? page.title : '');
  const [url, setUrl] = useState(pageUrl);
  const [folderId, setFolderId] = useState(browser.bookmarks.folders[0]?.id ?? 'general');
  const [folderName, setFolderName] = useState('');
  const [query, setQuery] = useState('');
  const [hint, setHint] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [renamingFolder, setRenamingFolder] = useState<string | null>(null);
  const [folderDraft, setFolderDraft] = useState('');

  function commit(next = browser.bookmarks, message = '') {
    dispatch({ type: 'set-bookmarks', bookmarks: next });
    setHint(message);
  }

  function save(bookmarkName: string, bookmarkUrl: string) {
    const result = addBookmark(browser.bookmarks, { name: bookmarkName, url: bookmarkUrl, folderId });
    if (result.error) {
      setHint(result.error);
      return;
    }
    const folder = result.store.folders.find((item) => item.id === (result.store.items.at(-1)?.folderId ?? folderId));
    commit(result.store, `Saved to ${folder?.name ?? 'bookmarks'}.`);
  }

  const q = query.trim().toLowerCase();

  return (
    <Sheet title="BOOKMARKS" accent={accent} onClose={() => setPanel(null)}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <TextInput value={query} onChangeText={setQuery} placeholder="Search bookmarks" placeholderTextColor={ink.hint} style={styles.input} />
        <Pressable onPress={() => (pageUrl ? save(page.title || pageUrl, pageUrl) : setHint('Open a website first, then bookmark it.'))} style={[styles.primary, { backgroundColor: accent }]}>
          <Text style={styles.primaryText}>Bookmark this page</Text>
        </Pressable>
        {page.private ? <Text style={styles.hint}>Saving a bookmark is your choice. This private tab still won’t be added to history.</Text> : null}
        <Text style={styles.section}>New bookmark</Text>
        <TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor={ink.hint} style={styles.input} />
        <TextInput value={url} onChangeText={setUrl} placeholder="URL" placeholderTextColor={ink.hint} autoCapitalize="none" autoCorrect={false} style={styles.input} />
        <View style={styles.wrap}>
          {browser.bookmarks.folders.map((folder) => (
            <Pressable key={folder.id} onPress={() => setFolderId(folder.id)} style={[styles.chip, folderId === folder.id && { backgroundColor: accent }]}>
              <Text style={styles.chipText}>{folder.name}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => save(name, url)} style={styles.secondary}><Text style={styles.secondaryText}>Add bookmark</Text></Pressable>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        <Text style={styles.section}>Folders</Text>
        <View style={styles.row}>
          <TextInput value={folderName} onChangeText={setFolderName} placeholder="New folder name" placeholderTextColor={ink.hint} style={[styles.input, { flex: 1 }]} />
          <Pressable
            onPress={() => {
              const result = addFolder(browser.bookmarks, folderName);
              if (result.error) setHint(result.error);
              else {
                setFolderName('');
                commit(result.store, 'Folder added.');
              }
            }}
            style={styles.secondary}
          >
            <Text style={styles.secondaryText}>Add</Text>
          </Pressable>
        </View>
        {browser.bookmarks.folders.map((folder) => {
          const items = browser.bookmarks.items.filter((item) => {
            if (item.folderId !== folder.id) return false;
            if (!q) return true;
            return item.name.toLowerCase().includes(q) || item.url.toLowerCase().includes(q);
          });
          if (q && !items.length && !folder.name.toLowerCase().includes(q)) return null;
          return (
            <View key={folder.id} style={styles.folder}>
              <View style={styles.row}>
                <Text style={styles.folderName}>{folder.name} ({items.length})</Text>
                <Pressable
                  onPress={() => {
                    setRenamingFolder(folder.id);
                    setFolderDraft(folder.name);
                  }}
                  style={styles.tiny}
                >
                  <Text style={styles.tinyText}>Rename</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    const result = deleteFolder(browser.bookmarks, folder.id);
                    if (result.error) setHint(result.error);
                    else commit(result.store, 'Folder deleted.');
                  }}
                  style={styles.tiny}
                >
                  <Text style={styles.tinyText}>✕</Text>
                </Pressable>
              </View>
              {renamingFolder === folder.id ? (
                <TextInput
                  value={folderDraft}
                  onChangeText={setFolderDraft}
                  onSubmitEditing={() => {
                    commit(renameFolder(browser.bookmarks, folder.id, folderDraft));
                    setRenamingFolder(null);
                  }}
                  onBlur={() => {
                    commit(renameFolder(browser.bookmarks, folder.id, folderDraft));
                    setRenamingFolder(null);
                  }}
                  style={styles.input}
                />
              ) : null}
              {items.map((item) => (
                <View key={item.id} style={styles.item}>
                  {editing === item.id ? (
                    <TextInput
                      value={draft}
                      onChangeText={setDraft}
                      onSubmitEditing={() => {
                        commit(renameBookmark(browser.bookmarks, item.id, draft));
                        setEditing(null);
                      }}
                      style={[styles.input, { flex: 1 }]}
                    />
                  ) : (
                    <Pressable
                      style={{ flex: 1 }}
                      onPress={() => {
                        dispatch({ type: 'navigate', tabId: page.id, url: item.url });
                        setPanel(null);
                      }}
                    >
                      <Text numberOfLines={1} style={styles.itemName}>{item.name}</Text>
                      <Text numberOfLines={1} style={styles.itemUrl}>{item.url}</Text>
                    </Pressable>
                  )}
                  <Pressable onPress={() => { setEditing(item.id); setDraft(item.name); }} style={styles.tiny}><Text style={styles.tinyText}>Edit</Text></Pressable>
                  <Pressable
                    onPress={() => {
                      const ids = browser.bookmarks.folders.map((entry) => entry.id);
                      const next = ids[(ids.indexOf(item.folderId) + 1) % ids.length];
                      commit(moveBookmark(browser.bookmarks, item.id, next));
                    }}
                    style={styles.tiny}
                  >
                    <Text style={styles.tinyText}>Move</Text>
                  </Pressable>
                  <Pressable onPress={() => commit(deleteBookmark(browser.bookmarks, item.id))} style={styles.tiny}><Text style={styles.tinyText}>✕</Text></Pressable>
                </View>
              ))}
            </View>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 8, paddingBottom: 48 },
  input: { backgroundColor: ink.input, color: ink.text, borderRadius: 8, borderWidth: 1, borderColor: ink.line, paddingHorizontal: 10, paddingVertical: 10 },
  primary: { borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '800' },
  secondary: { backgroundColor: ink.button, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, alignItems: 'center' },
  secondaryText: { color: ink.text, fontWeight: '700' },
  section: { color: ink.hint, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', marginTop: 8 },
  hint: { color: ink.hint, lineHeight: 18 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: ink.button, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { color: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  folder: { backgroundColor: ink.card, borderRadius: 10, padding: 10, gap: 8 },
  folderName: { color: ink.text, fontWeight: '800', flex: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemName: { color: ink.text, fontWeight: '600' },
  itemUrl: { color: ink.hint, fontSize: 12 },
  tiny: { backgroundColor: ink.button, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 6 },
  tinyText: { color: '#fff', fontSize: 12 },
});
