import { Injectable, signal } from '@angular/core';

export type CookieCategory = 'functional' | 'analytics' | 'marketing';
export interface CookiePreferences {
  necessary: true;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  version: number;
  updatedAt: string;
}

const STORAGE_KEY = 'koleksiyon_cookie_consent';
const CONSENT_VERSION = 1;

@Injectable({ providedIn: 'root' })
export class CookieConsentService {
  readonly visible = signal(false);
  readonly managing = signal(false);
  readonly preferences = signal<CookiePreferences>(this.defaults());

  constructor() {
    const saved = this.read();
    if (saved) this.preferences.set(saved);
    else this.visible.set(true);
  }

  open() {
    this.managing.set(true);
    this.visible.set(true);
  }

  showDetails() {
    this.managing.set(true);
  }

  acceptAll() {
    this.save({ functional: true, analytics: true, marketing: true });
  }

  rejectOptional() {
    this.save({ functional: false, analytics: false, marketing: false });
  }

  saveSelection(selection: Pick<CookiePreferences, CookieCategory>) {
    this.save(selection);
  }

  allows(category: CookieCategory) {
    return this.preferences()[category];
  }

  private save(selection: Pick<CookiePreferences, CookieCategory>) {
    const preferences: CookiePreferences = {
      necessary: true,
      ...selection,
      version: CONSENT_VERSION,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    this.preferences.set(preferences);
    this.managing.set(false);
    this.visible.set(false);
    window.dispatchEvent(new CustomEvent('cookie-consent-changed', { detail: preferences }));
  }

  private read(): CookiePreferences | null {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!value || value.version !== CONSENT_VERSION || value.necessary !== true) return null;
      return { ...this.defaults(), ...value, necessary: true };
    } catch {
      return null;
    }
  }

  private defaults(): CookiePreferences {
    return {
      necessary: true,
      functional: false,
      analytics: false,
      marketing: false,
      version: CONSENT_VERSION,
      updatedAt: '',
    };
  }
}
