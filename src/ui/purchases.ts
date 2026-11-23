// In-app purchase seam for Echo Life's paid unlocks.
//
// This is a STUB so paid features can be developed and tested before store
// accounts exist. To ship real purchases, replace these two functions with a
// billing SDK (e.g. RevenueCat's `react-native-purchases`, which needs a
// development build rather than Expo Go) and configure one non-consumable
// product per entitlement in App Store Connect and Google Play Console:
//   echo_life_premium, echo_life_time_machine, echo_life_god_mode

import type { Entitlement } from '../engine';

export const PRODUCT_IDS: Record<Entitlement, string> = {
  premium: 'echo_life_premium',
  timeMachine: 'echo_life_time_machine',
  godMode: 'echo_life_god_mode',
};

export const PURCHASES_ARE_STUBBED = true;

export async function purchase(_e: Entitlement): Promise<boolean> {
  // Simulate the store sheet round trip.
  await new Promise((r) => setTimeout(r, 400));
  return true;
}

export async function restorePurchases(): Promise<Entitlement[]> {
  await new Promise((r) => setTimeout(r, 300));
  return [];
}
