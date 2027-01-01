import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { figureMessage, type FigureProps } from './shared';

/** Web: the viewer runs in an iframe next to the app (it is copied from public/figure on export). */
export function FigureView(props: FigureProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  // The first picture travels in the URL; later ones are posted, so the iframe never reloads.
  const [src] = useState(() => `figure/index.html#${encodeURIComponent(JSON.stringify(figureMessage(props)))}`);
  const msg = JSON.stringify(figureMessage(props));

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data !== 'string') return;
      try {
        if (JSON.parse(e.data).type === 'ready') setReady(true);
      } catch {
        /* not the viewer */
      }
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => frame.current?.contentWindow?.postMessage(msg, '*'), 90);
    return () => clearTimeout(id);
  }, [msg, ready]);

  return (
    <View style={{ height: props.height ?? 320, borderRadius: 16, overflow: 'hidden', backgroundColor: props.background }}>
      <iframe ref={frame} src={src} title="Character" style={{ border: 0, width: '100%', height: '100%', display: 'block' }} />
    </View>
  );
}
