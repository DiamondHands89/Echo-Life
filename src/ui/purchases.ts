// In-app purchase seam for Echo Life.
//
// This is a STUB so paid features can be developed and tested before store
// accounts exist. To ship real purchases, replace `purchase()` and
// `restorePurchases()` with a billing SDK (e.g. RevenueCat's
// `react-native-purchases`, which needs a development build rather than Expo
// Go) and create these products in App Store Connect and Google Play Console:
//   - one non-consumable per feature and per bundle (see storeProductId)
//   - one consumable per gem pack

import type { Entitlement } from '../engine';

export const PURCHASES_ARE_STUBBED = true;

/** Store product identifier for a feature, bundle or gem pack id. */
export function storeProductId(id: string): string {
  return `echo_life_${id.replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase()}`;
}

export async function purchase(_productId: string): Promise<boolean> {
  // Simulate the store sheet round trip.
  await new Promise((r) => setTimeout(r, 400));
  return true;
}

export async function restorePurchases(): Promise<Entitlement[]> {
  await new Promise((r) => setTimeout(r, 300));
  return [];
}
