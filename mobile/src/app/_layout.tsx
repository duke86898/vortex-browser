import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BrowserProvider } from '../state/BrowserProvider';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <BrowserProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#121212' } }} />
      </BrowserProvider>
    </SafeAreaProvider>
  );
}
