import { describe, expect, it } from 'vitest';
import { addBookmark, addFolder, deleteFolder, emptyBookmarks, moveBookmark, searchBookmarks } from '../src/logic/bookmarks';

describe('bookmarks', () => {
  it('starts with a General folder', () => {
    const store = emptyBookmarks();
    expect(store.folders.map((folder) => folder.name)).toEqual(['General']);
    expect(store.items).toEqual([]);
  });

  it('saves a bookmark into a folder and normalizes the address', () => {
    const first = addBookmark(emptyBookmarks(), { name: 'Example', url: 'example.com', folderId: 'general' });
    expect(first.error).toBeUndefined();
    expect(first.store.items[0]).toMatchObject({ name: 'Example', url: 'https://example.com', folderId: 'general' });
  });

  it('refuses a duplicate in the same folder', () => {
    const first = addBookmark(emptyBookmarks(), { name: 'Example', url: 'https://example.com', folderId: 'general' });
    const second = addBookmark(first.store, { name: 'Again', url: 'https://example.com', folderId: 'general' });
    expect(second.error).toMatch(/already/);
    expect(second.store.items).toHaveLength(1);
  });

  it('adds, searches, and moves between folders', () => {
    let store = emptyBookmarks();
    store = addFolder(store, 'News').store;
    const folderId = store.folders.find((folder) => folder.name === 'News')!.id;
    store = addBookmark(store, { name: 'Example', url: 'https://example.com', folderId }).store;
    store = addBookmark(store, { name: 'Other', url: 'https://other.test', folderId: 'general' }).store;
    expect(searchBookmarks(store, 'example')).toHaveLength(1);
    const id = store.items[0].id;
    store = moveBookmark(store, id, 'general');
    expect(store.items.find((item) => item.id === id)?.folderId).toBe('general');
  });

  it('keeps the last folder and refuses to delete a folder that still has bookmarks', () => {
    let store = emptyBookmarks();
    expect(deleteFolder(store, 'general').error).toMatch(/at least one/);
    store = addFolder(store, 'News').store;
    const news = store.folders.find((folder) => folder.name === 'News')!.id;
    store = addBookmark(store, { name: 'Example', url: 'https://example.com', folderId: news }).store;
    expect(deleteFolder(store, news).error).toMatch(/Move or delete/);
    expect(addFolder(store, 'news').error).toMatch(/already exists/);
  });
});
