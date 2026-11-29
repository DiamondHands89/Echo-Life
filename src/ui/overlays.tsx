import { Text } from 'react-native';
import { resolvePrompt } from '../engine';
import { Button, Sheet } from './components';
import { store, useStore } from './store';
import { useTheme } from './theme';

/** Shows pending life-event prompts first, then the results of the last action. */
export function Overlays() {
  const s = useStore();
  const t = useTheme();
  const g = s.g;
  if (!g) return null;
  const prompt = g.pending[0];
  if (prompt) {
    return (
      <Sheet visible title={prompt.title} body={prompt.body}>
        {prompt.choices.map((c, i) => (
          <Button key={`${prompt.key}-${i}`} title={c.label} kind={i === 0 ? 'primary' : 'secondary'} style={{ marginTop: 8 }} onPress={() => store.act((gg) => resolvePrompt(gg, prompt.key, i))} />
        ))}
      </Sheet>
    );
  }
  if (s.result.length) {
    return (
      <Sheet visible title="What happened" onClose={() => store.clearResult()}>
        {s.result.map((line, i) => (
          <Text key={i} style={{ color: t.text, fontSize: 16, lineHeight: 23, marginBottom: 8 }}>{line}</Text>
        ))}
        <Button title="OK" onPress={() => store.clearResult()} style={{ marginTop: 8 }} />
      </Sheet>
    );
  }
  return null;
}
