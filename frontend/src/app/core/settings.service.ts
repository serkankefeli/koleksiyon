import { Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  readonly value = signal<any>({});

  constructor(private readonly api: ApiService) {}

  async load() {
    try {
      const settings = await firstValueFrom(this.api.get('/settings/public'));
      this.value.set(settings || {});
      this.applyTheme(settings as any);
    } catch {
      this.value.set({});
      this.applyTheme({});
    }
  }

  private applyBrandColor(color?: string) {
    if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return;
    const root = document.documentElement.style;
    root.setProperty('--brand', color);
    root.setProperty('--brand-400', this.shade(color, 10));
    root.setProperty('--brand-500', color);
    root.setProperty('--brand-600', this.shade(color, -12));
    root.setProperty('--brand-700', this.shade(color, -24));
  }

  applyTheme(settings: any) {
    this.applyBrandColor(settings?.buttonColor);
    const colors: Record<string, string | undefined> = {
      '--navbar-text': settings?.navbarTextColor,
      '--button-text': settings?.buttonTextColor,
      '--text': settings?.bodyTextColor,
      '--heading-color': settings?.headingColor,
      '--text-muted': settings?.mutedTextColor,
      '--price-color': settings?.priceColor,
    };
    const root = document.documentElement.style;
    Object.entries(colors).forEach(([name, color]) => {
      if (color && /^#[0-9a-f]{6}$/i.test(color)) root.setProperty(name, color);
      else root.removeProperty(name);
    });
  }

  private shade(hex: string, percent: number) {
    const value = parseInt(hex.replace('#', ''), 16);
    const amount = Math.round(2.55 * percent);
    const red = Math.min(255, Math.max(0, (value >> 16) + amount));
    const green = Math.min(255, Math.max(0, ((value >> 8) & 0xff) + amount));
    const blue = Math.min(255, Math.max(0, (value & 0xff) + amount));
    return `#${(1 << 24 | red << 16 | green << 8 | blue).toString(16).slice(1)}`;
  }
}
