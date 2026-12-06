import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ink } from '../theme/ink';
import { useBrowser } from '../state/BrowserProvider';
import { Sheet } from './Sheet';

export function AccountSheet() {
  const { browser, setPanel, sessionEmail, signup, login, logout, authBusy } = useBrowser();
  const accent = browser.settings.accent;
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [field, setField] = useState('');

  async function submit() {
    setError('');
    setField('');
    const result = mode === 'signup' ? await signup(email, password, confirm) : await login(email, password);
    if (!result.ok) {
      setError(result.error);
      setField(result.field ?? '');
      return;
    }
    setPanel(null);
  }

  return (
    <Sheet title="ACCOUNT" accent={accent} onClose={() => setPanel(null)}>
      <View style={styles.body}>
        {sessionEmail ? (
          <>
            <Text style={styles.email}>{sessionEmail}</Text>
            <Text style={styles.hint}>This account stays on this phone. The password is stored as a hash.</Text>
            <Pressable onPress={logout} style={[styles.button, { backgroundColor: accent }]}>
              <Text style={styles.buttonText}>Log out</Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.tabs}>
              <Pressable onPress={() => setMode('signup')} style={[styles.tab, mode === 'signup' && { backgroundColor: accent }]}>
                <Text style={styles.buttonText}>Sign up</Text>
              </Pressable>
              <Pressable onPress={() => setMode('login')} style={[styles.tab, mode === 'login' && { backgroundColor: accent }]}>
                <Text style={styles.buttonText}>Log in</Text>
              </Pressable>
            </View>
            <Text style={styles.label}>Email</Text>
            <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" style={[styles.input, field === 'email' && styles.bad]} />
            <Text style={styles.label}>Password</Text>
            <TextInput value={password} onChangeText={setPassword} secureTextEntry style={[styles.input, field === 'password' && styles.bad]} />
            {mode === 'signup' ? (
              <>
                <Text style={styles.label}>Confirm password</Text>
                <TextInput value={confirm} onChangeText={setConfirm} secureTextEntry style={[styles.input, field === 'confirm' && styles.bad]} />
              </>
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable disabled={authBusy} onPress={() => void submit()} style={[styles.button, { backgroundColor: accent, opacity: authBusy ? 0.6 : 1 }]}>
              <Text style={styles.buttonText}>{authBusy ? 'Working…' : mode === 'signup' ? 'Create account' : 'Log in'}</Text>
            </Pressable>
            <Text style={styles.hint}>Accounts stay on this phone. Passwords are stored as a hash, never as plain text.</Text>
          </>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 8 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, backgroundColor: ink.button, borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  label: { color: ink.hint, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', marginTop: 6 },
  input: { backgroundColor: ink.input, color: ink.text, borderRadius: 8, borderWidth: 1, borderColor: ink.line, padding: 12 },
  bad: { borderColor: ink.danger },
  button: { borderRadius: 8, paddingVertical: 12, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#fff', fontWeight: '800' },
  error: { color: ink.danger },
  hint: { color: ink.hint, lineHeight: 18, marginTop: 8 },
  email: { color: ink.text, fontSize: 16 },
});
