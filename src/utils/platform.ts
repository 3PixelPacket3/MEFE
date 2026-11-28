import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { App as CapacitorApp } from '@capacitor/app';
import { PushNotifications } from '@capacitor/push-notifications';
import { StatusBar, Style as StatusBarStyle } from '@capacitor/status-bar';

/**
 * Platform & Native Store Readiness Utilities (Ionic Capacitor 6+ / iOS 26 / Android 16 + Web PWA)
 * Works seamlessly in Web/PWA builds while invoking native Camera, Multi-Photo Picker,
 * APNs/FCM Push Notifications, Share Sheet, Universal/App Links, StatusBar, and Haptics
 * inside iOS & Android Capacitor shells.
 */

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getPlatform(): 'ios' | 'android' | 'web' {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'ios' || p === 'android') return p;
    return 'web';
  } catch {
    return 'web';
  }
}

export function getPlatformName(): 'ios' | 'android' | 'web' {
  return getPlatform();
}

export function isIOSWeb(): boolean {
  if (typeof navigator === 'undefined') return false;
  return !isNativePlatform() && /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export async function triggerHaptic(
  style: 'LIGHT' | 'MEDIUM' | 'HEAVY' = 'LIGHT'
): Promise<void> {
  if (isNativePlatform()) {
    try {
      const impactStyle =
        style === 'HEAVY'
          ? ImpactStyle.Heavy
          : style === 'MEDIUM'
          ? ImpactStyle.Medium
          : ImpactStyle.Light;
      await Haptics.impact({ style: impactStyle });
      return;
    } catch {
      // Ignore native haptic errors
    }
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(style === 'HEAVY' ? 24 : style === 'MEDIUM' ? 14 : 8);
    } catch {
      // Ignore web vibration errors
    }
  }
}

/**
 * Picks a single photo from native Camera or Photos library via Capacitor on iOS/Android.
 * Returns null on Web so components fall back to HTML file input / WebRTC camera.
 */
export async function pickNativePhoto(source: 'CAMERA' | 'PHOTOS'): Promise<string | null> {
  if (!isNativePlatform()) return null;
  try {
    const photo = await Camera.getPhoto({
      quality: 86,
      allowEditing: true,
      resultType: CameraResultType.DataUrl,
      source: source === 'CAMERA' ? CameraSource.Camera : CameraSource.Photos,
    });
    return photo.dataUrl || photo.webPath || null;
  } catch {
    return null;
  }
}

/**
 * Picks up to `limit` photos from native PHPickerViewController (iOS) / Android Photo Picker.
 */
export async function pickMultipleNativePhotos(limit = 10): Promise<string[]> {
  if (!isNativePlatform()) return [];
  try {
    const res = await Camera.pickImages({
      quality: 85,
      limit: Math.min(10, Math.max(1, limit)),
    });
    return (res.photos || []).map((p) => p.webPath).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Invokes native Share Sheet (or Web Share API on mobile browsers).
 * Returns true if shared via native/OS dialog, false if caller should fall back to clipboard.
 */
export async function shareNativeUrl(payload: {
  title?: string;
  text?: string;
  url: string;
}): Promise<boolean> {
  if (isNativePlatform()) {
    try {
      await Share.share({
        title: payload.title || 'MEFE',
        text: payload.text,
        url: payload.url,
        dialogTitle: payload.title || 'Share from MEFE',
      });
      return true;
    } catch {
      return false;
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Registers APNs / FCM push notifications on native iOS & Android shells.
 */
export async function registerNativePushNotifications(
  onToken: (token: string, platform: 'ios' | 'android') => void
): Promise<() => void> {
  if (!isNativePlatform()) return () => {};
  const plat = getPlatform();
  if (plat === 'web') return () => {};

  const handles: Array<{ remove: () => Promise<void> }> = [];
  try {
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === 'prompt') {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive !== 'granted') return () => {};

    const regHandle = await PushNotifications.addListener('registration', (token) => {
      if (token?.value) {
        onToken(token.value, plat);
      }
    });
    handles.push(regHandle);

    await PushNotifications.register();
  } catch {
    // Push registration unavailable on simulator/device without entitlement
  }

  return () => {
    handles.forEach((h) => h.remove().catch(() => {}));
  };
}

/**
 * Listens for iOS Universal Links & Android App Links (`https://mefe.app/p/...`, `/u/...`, `/auth/action`).
 */
export async function listenNativeAppUrlOpen(
  onRoute: (pathnameAndSearch: string) => void
): Promise<() => void> {
  if (!isNativePlatform()) return () => {};
  try {
    const handle = await CapacitorApp.addListener('appUrlOpen', (event) => {
      try {
        const parsed = new URL(event.url);
        onRoute(`${parsed.pathname}${parsed.search}${parsed.hash}`);
      } catch {
        // Ignore malformed deep link
      }
    });
    return () => {
      handle.remove().catch(() => {});
    };
  } catch {
    return () => {};
  }
}

export async function syncNativeStatusBar(theme: 'light' | 'dark'): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await StatusBar.setStyle({
      style: theme === 'dark' ? StatusBarStyle.Dark : StatusBarStyle.Light,
    });
    if (getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({
        color: theme === 'dark' ? '#1B1615' : '#FAF7F2',
      });
    }
  } catch {
    // Ignore status bar errors
  }
}
