import { computed, Injectable, signal } from '@angular/core';

export interface CartItem {
  variantId: string;
  productId?: string;
  productName: string;
  variantLabel?: string;
  imageUrl?: string;
  price: number;
  qty: number;
  maxStock?: number;
}

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly storageKey = 'koleksiyon_cart';
  readonly items = signal<CartItem[]>(this.load());
  readonly itemCount = computed(() => this.items().reduce((sum, item) => sum + item.qty, 0));
  readonly subtotal = computed(() => this.items().reduce((sum, item) => sum + Number(item.price) * item.qty, 0));

  add(item: Omit<CartItem, 'qty'>, qty = 1) {
    const current = this.items();
    const existing = current.find(row => row.variantId === item.variantId);
    const next = existing
      ? current.map(row => row.variantId === item.variantId
        ? { ...row, qty: Math.min(row.qty + qty, item.maxStock ?? 999) }
        : row)
      : [...current, { ...item, qty: Math.min(qty, item.maxStock ?? 999) }];
    this.save(next);
  }

  update(variantId: string, qty: number) {
    this.save(this.items().map(item => item.variantId === variantId
      ? { ...item, qty: Math.max(1, Math.min(Number(qty), item.maxStock ?? 999)) }
      : item));
  }

  remove(variantId: string) {
    this.save(this.items().filter(item => item.variantId !== variantId));
  }

  clear() {
    this.save([]);
  }

  private save(items: CartItem[]) {
    this.items.set(items);
    localStorage.setItem(this.storageKey, JSON.stringify(items));
  }

  private load(): CartItem[] {
    try {
      const saved = JSON.parse(localStorage.getItem(this.storageKey) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }
}
