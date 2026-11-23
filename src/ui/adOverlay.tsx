import { Modal, Pressable, Text, View } from 'react-native';
import { ADS_ARE_STUBBED } from './ads';
import { store, useStore } from './store';
import { useTheme } from './theme';

/** Full-screen placeholder for a rewarded video ad (development stub). */
export function AdOverlay() {
  const s = useStore();
  const t = useTheme();
  const ad = s.ad;
  if (!ad) return null;
  const done = ad.secondsLeft === 0;
  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={() => store.closeAd()}>
      <View style={{ flex: 1, backgroundColor: '#0E0B16', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: '#9C93B5', fontSize: 12, fontWeight: '700', letterSpacing: 1, position: 'absolute', top: 60, left: 24 }}>
          ADVERTISEMENT{ADS_ARE_STUBBED ? ' · SAMPLE' : ''}
        </Text>
        <Text style={{ fontSize: 72 }}>🥤</Text>
        <Text style={{ color: '#fff', fontSize: 28, fontWeight: '900', marginTop: 12, textAlign: 'center' }}>Fizzbolt Soda</Text>
        <Text style={{ color: '#C9C2DC', fontSize: 16, marginTop: 8, textAlign: 'center' }}>Taste the lightning. (This is a placeholder for a real rewarded ad.)</Text>
        <Pressable
          onPress={() => store.closeAd()}
          accessibilityRole="button"
          style={{ marginTop: 40, backgroundColor: done ? t.accent : '#2B2540', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 24 }}
        >
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{done ? 'Close & collect reward' : `Reward in ${ad.secondsLeft}s · Skip`}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}
