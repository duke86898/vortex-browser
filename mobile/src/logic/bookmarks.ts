import { createId } from './ids';
import { resolveAddress } from './url';

export type Folder = { id: string; name: string };
export type Bookmark = { id: string; name: string; url: string; folderId: string };
export type BookmarkStore = { folders: Folder[]; items: Bookmark[] };

export function emptyBookmarks(): BookmarkStore {
  return { folders: [{ id: 'general', name: 'General' }], items: [] };
}

export function normalizeBookmarkUrl(text: string): string {
  return resolveAddress(text) ?? '';
}

function folder(store: BookmarkStore, id: string): Folder | undefined {
  return store.folders.find((item) => item.id === id);
}

export function addFolder(store: BookmarkStore, name: string): { store: BookmarkStore; error?: string } {
  const trimmed = name.trim();
  if (!trimmed) return { store, error: 'Type a folder name.' };
  if (store.folders.some((item) => item.name.toLowerCase() === trimmed.toLowerCase())) {
    return { store, error: 'A folder with that name already exists.' };
  }
  return { store: { ...store, folders: [...store.folders, { id: createId(), name: trimmed }] } };
}

export function renameFolder(store: BookmarkStore, id: string, name: string): BookmarkStore {
  const trimmed = name.trim();
  if (!trimmed) return store;
  return {
    ...store,
    folders: store.folders.map((item) => (item.id === id ? { ...item, name: trimmed } : item)),
  };
}

export function deleteFolder(store: BookmarkStore, id: string): { store: BookmarkStore; error?: string } {
  if (store.folders.length <= 1) return { store, error: 'Keep at least one folder.' };
  if (store.items.some((item) => item.folderId === id)) {
    return { store, error: 'Move or delete the bookmarks in this folder first.' };
  }
  return { store: { ...store, folders: store.folders.filter((item) => item.id !== id) } };
}

export function addBookmark(
  store: BookmarkStore,
  input: { name: string; url: string; folderId: string },
): { store: BookmarkStore; error?: string } {
  const url = normalizeBookmarkUrl(input.url);
  const name = input.name.trim() || url;
  if (!url) return { store, error: 'Enter a website, or open a page first.' };
  const folderId = folder(store, input.folderId) ? input.folderId : store.folders[0].id;
  if (store.items.some((item) => item.url === url && item.folderId === folderId)) {
    return { store, error: 'That page is already in this folder.' };
  }
  const item: Bookmark = { id: createId(), name, url, folderId };
  return { store: { ...store, items: [...store.items, item] } };
}

export function renameBookmark(store: BookmarkStore, id: string, name: string): BookmarkStore {
  const trimmed = name.trim();
  if (!trimmed) return store;
  return { ...store, items: store.items.map((item) => (item.id === id ? { ...item, name: trimmed } : item)) };
}

export function moveBookmark(store: BookmarkStore, id: string, folderId: string): BookmarkStore {
  if (!folder(store, folderId)) return store;
  return { ...store, items: store.items.map((item) => (item.id === id ? { ...item, folderId } : item)) };
}

export function deleteBookmark(store: BookmarkStore, id: string): BookmarkStore {
  return { ...store, items: store.items.filter((item) => item.id !== id) };
}

export function searchBookmarks(store: BookmarkStore, query: string, folderId: string | 'all' = 'all'): Bookmark[] {
  const q = query.trim().toLowerCase();
  return store.items.filter((item) => {
    if (folderId !== 'all' && item.folderId !== folderId) return false;
    if (!q) return true;
    return item.name.toLowerCase().includes(q) || item.url.toLowerCase().includes(q);
  });
}
