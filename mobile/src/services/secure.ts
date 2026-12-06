import * as SecureStore from 'expo-secure-store';

const KEY = 'vortex.ai.key';
const URL = 'vortex.ai.url';
const MODEL = 'vortex.ai.model';

export type AiSettings = { apiKey: string; apiUrl: string; model: string };

async function read(name: string): Promise<string> {
  try {
    return (await SecureStore.getItemAsync(name)) ?? '';
  } catch {
    return '';
  }
}

async function write(name: string, value: string): Promise<void> {
  if (!value) {
    try {
      await SecureStore.deleteItemAsync(name);
    } catch {
      // Nothing stored yet.
    }
    return;
  }
  await SecureStore.setItemAsync(name, value);
}

/** The API key stays in the phone keychain (iPhone) or keystore (Android). */
export async function loadAiSettings(): Promise<AiSettings> {
  const [apiKey, apiUrl, model] = await Promise.all([read(KEY), read(URL), read(MODEL)]);
  return { apiKey, apiUrl, model };
}

export async function saveAiSettings(settings: AiSettings): Promise<void> {
  await write(KEY, settings.apiKey.trim());
  await write(URL, settings.apiUrl.trim());
  await write(MODEL, settings.model.trim());
}
