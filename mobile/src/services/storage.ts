import AsyncStorage from '@react-native-async-storage/async-storage';
import { fromPersisted, toPersisted, type PersistedData } from '../logic/persist';

const KEY = 'vortex-mobile-v1';

export async function loadSaved(): Promise<ReturnType<typeof fromPersisted>> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  return fromPersisted(JSON.parse(raw) as unknown);
}

export async function saveSaved(data: PersistedData): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(data));
}
