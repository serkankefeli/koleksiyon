import { Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class ContentService {
  readonly pages = signal<Record<string, string>>({});

  constructor(private readonly api: ApiService) {}

  async load() {
    try {
      const data = await firstValueFrom(this.api.get<Record<string, string>>('/contracts'));
      this.pages.set(data || {});
    } catch {
      this.pages.set({});
    }
  }

  get(slug: string) {
    return this.pages()[slug] || '';
  }
}
