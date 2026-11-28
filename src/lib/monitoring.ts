import React from 'react';
import * as Sentry from '@sentry/react';
import { getPlatform, isNativePlatform } from '../utils/platform';

const APP_VERSION = import.meta.env.VITE_APP_VERSION || '2.3.0';
const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN || '';

interface CrashlyticsPlugin {
  recordException?: (options: { message: string }) => Promise<void>;
  setUserId?: (options: { userId: string }) => Promise<void>;
  setCustomKey?: (options: {
    key: string;
    value: string | number | boolean;
    type: 'string' | 'int' | 'boolean';
  }) => Promise<void>;
}

function getNativeCrashlytics(): CrashlyticsPlugin | null {
  if (typeof window === 'undefined' || !isNativePlatform()) return null;
  const win = window as unknown as {
    Capacitor?: { Plugins?: { FirebaseCrashlytics?: CrashlyticsPlugin } };
  };
  return win.Capacitor?.Plugins?.FirebaseCrashlytics || null;
}

let initialized = false;
let currentMonitoringUid: string | null = null;

export function initMonitoring(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const platform = getPlatform();

  if (SENTRY_DSN) {
    Sentry.init({
      dsn: SENTRY_DSN,
      release: `mefe@${APP_VERSION}`,
      environment: import.meta.env.MODE || 'production',
      tracesSampleRate: 0.2,
      initialScope: {
        tags: {
          platform,
          appVersion: APP_VERSION,
        },
      },
    });
  }

  const crashlytics = getNativeCrashlytics();
  if (crashlytics?.setCustomKey) {
    crashlytics.setCustomKey({ key: 'platform', value: platform, type: 'string' }).catch(() => {});
    crashlytics
      .setCustomKey({ key: 'appVersion', value: APP_VERSION, type: 'string' })
      .catch(() => {});
  }

  window.addEventListener('unhandledrejection', (event) => {
    const reason =
      event.reason instanceof Error
        ? event.reason
        : new Error(typeof event.reason === 'string' ? event.reason : 'Unhandled promise rejection');
    captureExceptionWithContext(reason, { source: 'unhandledrejection' });
  });

  window.addEventListener('error', (event) => {
    if (event.error instanceof Error) {
      captureExceptionWithContext(event.error, { source: 'window.onerror' });
    }
  });
}

export function setMonitoringUser(uid: string | null, username?: string): void {
  currentMonitoringUid = uid;
  const platform = getPlatform();

  if (SENTRY_DSN) {
    if (uid) {
      Sentry.setUser({ id: uid, username });
      Sentry.setTag('uid', uid);
    } else {
      Sentry.setUser(null);
    }
    Sentry.setTag('platform', platform);
    Sentry.setTag('appVersion', APP_VERSION);
  }

  const crashlytics = getNativeCrashlytics();
  if (crashlytics?.setUserId) {
    crashlytics.setUserId({ userId: uid || 'anonymous' }).catch(() => {});
  }
}

export function captureExceptionWithContext(
  error: Error,
  extra?: Record<string, unknown>
): void {
  const platform = getPlatform();
  if (SENTRY_DSN) {
    Sentry.withScope((scope) => {
      scope.setTag('platform', platform);
      scope.setTag('appVersion', APP_VERSION);
      if (currentMonitoringUid) scope.setTag('uid', currentMonitoringUid);
      if (extra) scope.setExtras(extra);
      Sentry.captureException(error);
    });
  }

  const crashlytics = getNativeCrashlytics();
  if (crashlytics?.recordException) {
    crashlytics.recordException({ message: `${error.name}: ${error.message}` }).catch(() => {});
  }
}

interface BoundaryProps {
  children: React.ReactNode;
}

interface BoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class MonitoringErrorBoundary extends React.Component<BoundaryProps, BoundaryState> {
  public state: BoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): BoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected application error.',
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    captureExceptionWithContext(error, { componentStack: info.componentStack });
  }

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return React.createElement(
        'div',
        {
          className:
            'min-h-[100dvh] bg-[#FAF7F2] text-[#3C2F2F] flex items-center justify-center p-6',
        },
        React.createElement(
          'div',
          {
            className:
              'max-w-md w-full p-6 rounded-3xl bg-white border border-[#D8CFC4] shadow-xl text-center space-y-4',
          },
          React.createElement(
            'h1',
            { className: 'font-serif font-extrabold text-2xl text-[#3C2F2F]' },
            'Something went wrong'
          ),
          React.createElement(
            'p',
            { className: 'text-xs text-[#6B5E58] leading-relaxed' },
            'MEFE encountered an unexpected error and logged diagnostics safely. Reload to return to your wardrobe.'
          ),
          this.state.errorMessage
            ? React.createElement(
                'p',
                {
                  className:
                    'text-[11px] font-mono text-rose-800 bg-rose-50 px-3 py-2 rounded-xl border border-rose-200 break-words',
                },
                this.state.errorMessage
              )
            : null,
          React.createElement(
            'button',
            {
              type: 'button',
              onClick: () => window.location.assign('/'),
              className:
                'w-full py-3 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[44px]',
            },
            'Reload MEFE'
          )
        )
      );
    }

    return this.props.children;
  }
}
