import { User } from '../types';
import { getPlatformName, isNativePlatform } from '../utils/platform';

export interface SubscriptionEntitlement {
  isPremium: boolean;
  tier: 'free' | 'mefe_pro_monthly' | 'mefe_pro_annual' | 'admin_override';
  source: 'admin_override' | 'revenuecat_storekit' | 'revenuecat_play' | 'web_stripe' | 'free';
  expiresAt?: string | null;
}

export interface OfferingPlan {
  id: string;
  title: string;
  priceLabel: string;
  billingCycle: 'monthly' | 'annual';
  features: string[];
}

export const MEFE_PLANS: OfferingPlan[] = [
  {
    id: 'mefe_pro_monthly',
    title: 'MEFE Studio Monthly',
    priceLabel: '$7.99 / mo',
    billingCycle: 'monthly',
    features: [
      'Unlimited Outfit Studio Looks & Public Lookbooks',
      'Full Cost-Per-Wear & Mood Telemetry Breakdowns',
      'Unlimited Cloud Closet Backup across devices',
    ],
  },
  {
    id: 'mefe_pro_annual',
    title: 'MEFE Studio Annual',
    priceLabel: '$59.99 / yr',
    billingCycle: 'annual',
    features: [
      'Everything in Monthly — save 37%',
      'Unlimited High-Res Garment Cutouts & Calendar Planning',
      'Early access to seasonal Capsule Collections',
    ],
  },
];

/**
 * Entitlements service prepared for RevenueCat (StoreKit 2 on iOS & Google Play Billing on Android)
 * while strictly preserving Admin Dashboard `isPremium` override.
 */
export const subscriptionService = {
  getEntitlement(user: User): SubscriptionEntitlement {
    if (user.isPremium || user.role === 'admin') {
      return {
        isPremium: true,
        tier: 'admin_override',
        source: 'admin_override',
        expiresAt: null,
      };
    }

    const platform = getPlatformName();
    return {
      isPremium: false,
      tier: 'free',
      source: isNativePlatform()
        ? platform === 'ios'
          ? 'revenuecat_storekit'
          : 'revenuecat_play'
        : 'free',
      expiresAt: null,
    };
  },

  async restorePurchases(user: User): Promise<SubscriptionEntitlement> {
    // Hook point for `@revenuecat/purchases-capacitor` Purchases.restorePurchases()
    return this.getEntitlement(user);
  },

  isRevenueCatConfigured(): boolean {
    const platform = getPlatformName();
    if (platform === 'ios') return Boolean(import.meta.env.VITE_REVENUECAT_IOS_KEY);
    if (platform === 'android') return Boolean(import.meta.env.VITE_REVENUECAT_ANDROID_KEY);
    return false;
  },
};
