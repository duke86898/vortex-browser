import { useState, type ComponentType, type RefAttributes } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import WebView, { type WebViewProps } from 'react-native-webview';

type BrowserHandle = { goBack: () => void; goForward: () => void; reload: () => void };

// The library's default generic intersects props with `undefined`, which becomes `never` under strict TypeScript.
const BrowserView = WebView as unknown as ComponentType<WebViewProps & RefAttributes<BrowserHandle>>;
import { parseBlockMessage, shouldBlockRequest } from '../logic/adblock';
import type { Tab } from '../logic/browser';
import { ink } from '../theme/ink';

type NavUpdate = { url: string; title: string; canGoBack: boolean; canGoForward: boolean; loading: boolean };

type Props = {
  tab: Tab;
  active: boolean;
  adBlock: boolean;
  script: string;
  accent: string;
  onNav: (update: NavUpdate) => void;
  onBlocked: () => void;
  onOpenWindow: (url: string) => void;
  onRef: (node: BrowserHandle | null) => void;
};

/**
 * iPhone builds use WKWebView through react-native-webview, which is the WebKit
 * engine Apple requires for browsers. The helper never receives this view.
 */
export function WebPane({ tab, active, adBlock, script, accent, onNav, onBlocked, onOpenWindow, onRef }: Props) {
  const [failed, setFailed] = useState(false);
  if (!tab.sourceUrl) return null;
  return (
    <View style={[styles.fill, !active && styles.hidden]} pointerEvents={active ? 'auto' : 'none'}>
      <BrowserView
        ref={onRef}
        source={{ uri: tab.sourceUrl }}
        style={styles.fill}
        incognito={tab.private}
        cacheEnabled={!tab.private}
        thirdPartyCookiesEnabled={!tab.private}
        sharedCookiesEnabled={!tab.private}
        setSupportMultipleWindows
        allowsBackForwardNavigationGestures
        originWhitelist={['*']}
        injectedJavaScriptBeforeContentLoaded={adBlock ? script : undefined}
        onShouldStartLoadWithRequest={(request) => {
          if (shouldBlockRequest(request.url, adBlock)) {
            onBlocked();
            return false;
          }
          return true;
        }}
        onNavigationStateChange={(nav) => {
          onNav({
            url: nav.url,
            title: nav.title ?? '',
            canGoBack: nav.canGoBack,
            canGoForward: nav.canGoForward,
            loading: nav.loading,
          });
        }}
        onMessage={(event) => {
          if (parseBlockMessage(event.nativeEvent.data)) onBlocked();
        }}
        onOpenWindow={(event) => {
          const url = event.nativeEvent.targetUrl;
          if (!url) return;
          if (shouldBlockRequest(url, adBlock)) {
            onBlocked();
            return;
          }
          onOpenWindow(url);
        }}
        onLoadStart={() => setFailed(false)}
        onError={() => setFailed(true)}
      />
      {tab.loading && active ? <View style={[styles.progress, { backgroundColor: accent }]} /> : null}
      {failed && active ? (
        <View style={styles.error}>
          <Text style={styles.errorText}>This page didn’t load. Tap reload in the toolbar.</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: ink.bg },
  hidden: { display: 'none' },
  progress: { position: 'absolute', top: 0, left: 0, right: 0, height: 2 },
  error: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 24,
    backgroundColor: ink.card,
    borderRadius: 12,
    padding: 14,
  },
  errorText: { color: ink.text, fontSize: 15 },
});
