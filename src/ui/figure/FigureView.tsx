import { useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { Text, View, type ViewStyle } from 'react-native';
import WebViewBase, { type WebViewMessageEvent } from 'react-native-webview';
import { figureMessage, HOSTED_FIGURE_URL, type FigureProps } from './shared';

// react-native-webview's typings resolve to `never` under React 19.3's types, so describe the few props used here.
interface WebViewHandle { injectJavaScript: (js: string) => void }
const WebView = WebViewBase as unknown as ComponentType<{
  ref?: Ref<WebViewHandle>;
  source: { uri: string };
  originWhitelist: string[];
  javaScriptEnabled?: boolean;
  scrollEnabled?: boolean;
  style?: ViewStyle;
  onError?: () => void;
  onMessage?: (e: WebViewMessageEvent) => void;
}>;

/** iOS and Android: the same Diamond Engine viewer, in a WebView. */
export function FigureView(props: FigureProps) {
  const view = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [uri] = useState(() => `${HOSTED_FIGURE_URL}#${encodeURIComponent(JSON.stringify(figureMessage(props)))}`);
  const msg = JSON.stringify(figureMessage(props));

  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => view.current?.injectJavaScript(`window.show && window.show(${msg}); true;`), 90);
    return () => clearTimeout(id);
  }, [msg, ready]);

  return (
    <View style={{ height: props.height ?? 320, borderRadius: 16, overflow: 'hidden', backgroundColor: props.background }}>
      {failed ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <Text style={{ color: '#9a94a8', textAlign: 'center' }}>The 3D view needs a connection the first time. Your look is saved either way.</Text>
        </View>
      ) : (
        <WebView
          ref={view}
          source={{ uri }}
          originWhitelist={['*']}
          javaScriptEnabled
          scrollEnabled={false}
          style={{ backgroundColor: props.background }}
          onError={() => setFailed(true)}
          onMessage={(e) => {
            try {
              if (JSON.parse(e.nativeEvent.data).type === 'ready') setReady(true);
            } catch {
              /* not the viewer */
            }
          }}
        />
      )}
    </View>
  );
}
