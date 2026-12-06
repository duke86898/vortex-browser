import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { ink } from '../theme/ink';
import { useBrowser } from '../state/BrowserProvider';
import { Sheet } from './Sheet';

export function HelperSheet() {
  const { browser, messages, sendHelper, helperBusy, setPanel, aiKey, aiUrl, aiModel, saveAi } = useBrowser();
  const accent = browser.settings.accent;
  const [text, setText] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [key, setKey] = useState(aiKey);
  const [url, setUrl] = useState(aiUrl);
  const [model, setModel] = useState(aiModel);
  const [status, setStatus] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    setKey(aiKey);
    setUrl(aiUrl);
    setModel(aiModel);
  }, [aiKey, aiUrl, aiModel]);

  useEffect(() => {
    const timer = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(timer);
  }, [messages, helperBusy]);

  return (
    <Sheet title="HELPER" accent={accent} onClose={() => setPanel(null)}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled">
          <Text style={styles.note}>I can’t see private tabs, and I never look at your screen. That can’t be turned off.</Text>
          {messages.map((message) => (
            <View key={message.id} style={[styles.bubble, message.role === 'user' ? { backgroundColor: accent, alignSelf: 'flex-end' } : styles.bot]}>
              <Text style={styles.bubbleText}>{message.text}</Text>
            </View>
          ))}
          {helperBusy ? <Text style={styles.note}>Working…</Text> : null}
        </ScrollView>
        <View style={styles.composer}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Ask me, or say help"
            placeholderTextColor={ink.hint}
            style={styles.input}
            multiline
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send"
            disabled={helperBusy}
            onPress={() => {
              const next = text;
              setText('');
              void sendHelper(next);
            }}
            style={[styles.send, { backgroundColor: accent, opacity: helperBusy ? 0.6 : 1 }]}
          >
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
        <Pressable onPress={() => setShowKey((value) => !value)} style={styles.keyToggle}>
          <Text style={{ color: accent, fontWeight: '700' }}>{showKey ? 'Hide AI key' : 'AI key (optional)'}</Text>
        </Pressable>
        {showKey ? (
          <View style={styles.keyBox}>
            <Text style={styles.note}>Paste a key to answer free-form questions. It is saved in this phone’s secure storage and is never written into the project.</Text>
            <TextInput value={key} onChangeText={setKey} placeholder="API key" placeholderTextColor={ink.hint} secureTextEntry autoCapitalize="none" autoCorrect={false} style={styles.field} />
            <TextInput value={url} onChangeText={setUrl} placeholder="https://api.openai.com/v1/chat/completions" placeholderTextColor={ink.hint} autoCapitalize="none" autoCorrect={false} style={styles.field} />
            <TextInput value={model} onChangeText={setModel} placeholder="Model, like gpt-4o-mini" placeholderTextColor={ink.hint} autoCapitalize="none" autoCorrect={false} style={styles.field} />
            <Pressable
              onPress={() => {
                void saveAi({ apiKey: key, apiUrl: url, model }).then(setStatus);
              }}
              style={[styles.send, { backgroundColor: accent, alignSelf: 'flex-start' }]}
            >
              <Text style={styles.sendText}>Save</Text>
            </Pressable>
            {status ? <Text style={styles.note}>{status}</Text> : null}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  messages: { padding: 16, gap: 8 },
  note: { color: ink.hint, lineHeight: 18 },
  bubble: { maxWidth: '90%', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  bot: { backgroundColor: ink.button, alignSelf: 'flex-start' },
  bubbleText: { color: '#fff', fontSize: 15, lineHeight: 20 },
  composer: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 8 },
  input: { flex: 1, backgroundColor: ink.input, color: ink.text, borderRadius: 10, borderWidth: 1, borderColor: ink.line, paddingHorizontal: 12, paddingVertical: 10, maxHeight: 120 },
  field: { backgroundColor: ink.input, color: ink.text, borderRadius: 10, borderWidth: 1, borderColor: ink.line, paddingHorizontal: 12, paddingVertical: 10 },
  send: { borderRadius: 10, paddingHorizontal: 14, justifyContent: 'center' },
  sendText: { color: '#fff', fontWeight: '800' },
  keyToggle: { padding: 12 },
  keyBox: { paddingHorizontal: 12, paddingBottom: 16, gap: 8 },
});
