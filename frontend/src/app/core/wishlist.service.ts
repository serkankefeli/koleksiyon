import { computed, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class WishlistService {
  readonly ids = signal<Set<string>>(new Set());
  readonly count = computed(() => this.ids().size);

  constructor(
    private readonly api: ApiService,
    private readonly auth: AuthService
  ) {}

  has(productId: string) {
    return this.ids().has(productId);
  }

  async load() {
    if (!this.auth.customer()) {
      this.ids.set(new Set());
      return;
    }
    try {
      const ids = await firstValueFrom(this.api.get<string[]>('/customers/wishlist/ids'));
      this.ids.set(new Set(ids));
    } catch {}
  }

  async toggle(productId: string) {
    if (!this.auth.customer()) return false;
    const next = new Set(this.ids());
    if (next.has(productId)) {
      next.delete(productId);
      this.ids.set(next);
      try { await firstValueFrom(this.api.delete(`/customers/wishlist/${productId}`)); } catch {}
      return false;
    }
    next.add(productId);
    this.ids.set(next);
    try { await firstValueFrom(this.api.post('/customers/wishlist', { productId })); } catch {}
    return true;
  }
}
