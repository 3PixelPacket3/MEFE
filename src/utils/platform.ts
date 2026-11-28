/**
 * Platform & Native Store Readiness Utilities (Ionic Capacitor + Web PWA)
 * Works seamlessly in Web/PWA builds without requiring native plugins to be bundled,
 * while automatically invoking Capacitor native Camera, Photos, and Haptics when
 * running inside an iOS or Android Capacitor shell.
 */

interface CapacitorBridge {
  isNativePlatform?: () => boolean;
  getPlatform?: () => 'ios' | 'android' | 'web';
  Plugins?: {
    Camera?: {
      getPhoto: (options: {
        quality?: number;
        allowEditing?: boolean;
        resultType: 'dataUrl' | 'uri' | 'base64';
        source: 'CAMERA' | 'PHOTOS' | 'PROMPT';
      }) => Promise<{ dataUrl?: string; webPath?: string }>;
    };
    Haptics?: {
      impact: (options: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<void>;
      notification: (options: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }) => Promise<void>;
    };
  };
}

function getCapacitor(): CapacitorBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { Capacitor?: CapacitorBridge };
  return win.Capacitor || null;
}

export function isNativePlatform(): boolean {
  const cap = getCapacitor();
  if (!cap?.isNativePlatform) return false;
  try {
    return cap.isNativePlatform();
  } catch {
    return false;
  }
}

export function getPlatformName(): 'ios' | 'android' | 'web' {
  const cap = getCapacitor();
  if (cap?.getPlatform) {
    try {
      return cap.getPlatform();
    } catch {
      return 'web';
    }
  }
  return 'web';
}

export function isIOSWeb(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export async function triggerHaptic(style: 'LIGHT' | 'MEDIUM' | 'HEAVY' = 'LIGHT'): Promise<void> {
  const cap = getCapacitor();
  if (isNativePlatform() && cap?.Plugins?.Haptics) {
    try {
      await cap.Plugins.Haptics.impact({ style });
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
 * Picks a photo from native Camera or Photos library via Capacitor when on iOS/Android.
 * Returns null on Web so components cleanly fall back to HTML file input / WebRTC camera.
 */
export async function pickNativePhoto(source: 'CAMERA' | 'PHOTOS'): Promise<string | null> {
  const cap = getCapacitor();
  if (!isNativePlatform() || !cap?.Plugins?.Camera) {
    return null;
  }
  try {
    const photo = await cap.Plugins.Camera.getPhoto({
      quality: 85,
      allowEditing: true,
      resultType: 'dataUrl',
      source,
    });
    return photo.dataUrl || photo.webPath || null;
  } catch {
    return null;
  }
}
