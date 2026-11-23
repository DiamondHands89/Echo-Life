// In-app purchase seam for Echo Life Premium.
//
// This is a STUB so the premium gate can be developed and tested before store
// accounts exist. To ship real purchases, replace these two functions with a
// billing SDK (e.g. RevenueCat's `react-native-purchases`, which needs a
// development build rather than Expo Go) and configure an "echo_life_premium"
// non-consumable product in App Store Connect and Google Play Console.

export const PREMIUM_PRODUCT_ID = 'echo_life_premium';
export const PREMIUM_PRICE_LABEL = '$4.99';
export const PURCHASES_ARE_STUBBED = true;

export async function purchasePremium(): Promise<boolean> {
  // Simulate the store sheet round trip.
  await new Promise((r) => setTimeout(r, 400));
  return true;
}

export async function restorePurchases(): Promise<boolean> {
  await new Promise((r) => setTimeout(r, 300));
  return false;
}
