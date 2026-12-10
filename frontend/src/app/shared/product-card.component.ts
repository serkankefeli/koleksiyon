import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { WishlistService } from '../core/wishlist.service';
import { IconComponent } from './icon.component';
import { RevealDirective } from './reveal.directive';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, IconComponent, RevealDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <a [routerLink]="['/urun', product().slug]" [state]="{ product: product() }" class="card interactive product-card" appReveal (click)="markHero($event)">
      <div class="product-card-image">
        @if (primaryImage) {
          <img class="product-card-main" [src]="primaryImage" [alt]="product().name" loading="lazy" decoding="async"
               (load)="imageLoaded = true" [class.loaded]="imageLoaded" (error)="imageFailed = true" [class.hidden]="imageFailed">
          @if (secondaryImage && !imageFailed) { <img class="product-card-alt" [src]="secondaryImage" alt="" loading="lazy"> }
        }
        @if (!primaryImage || imageFailed) { <div class="image-placeholder">✦</div> }
        <div class="product-badges left">
          @if (product().isCampaign) { <span class="badge brand">KAMPANYA</span> }
          @if (product().isNew) { <span class="badge success">YENİ</span> }
        </div>
        <div class="product-badges right">
          @if (maxDiscount > 0) { <span class="badge sale">-%{{ maxDiscount }}</span> }
          @if ((product().totalStock ?? 0) <= 0) { <span class="badge danger">TÜKENDİ</span> }
        </div>
        @if (auth.customer()) {
          <button type="button" class="wishlist-button" (click)="toggleWishlist($event)"
                  [title]="wishlist.has(product().id) ? 'Favorilerden kaldır' : 'Favorilere ekle'">
            <app-icon name="heart" [size]="18" [filled]="wishlist.has(product().id)" />
          </button>
        }
      </div>
      <div class="product-card-body">
        @if (product().categoryName) { <div class="product-category">{{ product().categoryName }}</div> }
        <div class="product-name">{{ product().name }}</div>
        @if (product().reviewCount > 0) {
          <div class="product-rating">★★★★★ <span>({{ product().reviewCount }})</span></div>
        }
        <div class="product-price">{{ priceLabel }}</div>
      </div>
    </a>
  `
})
export class ProductCardComponent {
  readonly product = input.required<any>();
  imageFailed = false;
  imageLoaded = false;

  // Tıklanan kartın görseli, ürün sayfasındaki büyük görsele dönüşerek açılır (View Transitions "paylaşılan öğe").
  markHero(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const image = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('.product-card-main');
    if (!image) return;
    image.style.setProperty('view-transition-name', 'product-hero');
    setTimeout(() => image.style.removeProperty('view-transition-name'), 1200);
  }

  constructor(readonly auth: AuthService, readonly wishlist: WishlistService) {}

  get primaryImage() {
    const images = (this.product().images || []).filter((media: any) => media.mediaType !== 'video');
    return (images.find((image: any) => image.isPrimary) || images[0])?.url;
  }

  get secondaryImage() {
    const images = (this.product().images || []).filter((media: any) => media.mediaType !== 'video');
    const primary = this.primaryImage;
    return images.find((image: any) => image.url !== primary)?.url;
  }

  get maxDiscount() {
    const discounts = (this.product().variants || [])
      .filter((variant: any) => variant.compareAtPrice && variant.compareAtPrice > variant.price)
      .map((variant: any) => Math.round((1 - variant.price / variant.compareAtPrice) * 100));
    return discounts.length ? Math.max(...discounts) : 0;
  }

  get priceLabel() {
    const { min, max } = this.product().priceRange || {};
    if (min == null) return '—';
    return min === max ? this.money(min) : `${this.money(min)} – ${this.money(max)}`;
  }

  async toggleWishlist(event: Event) {
    event.preventDefault();
    event.stopPropagation();
    await this.wishlist.toggle(this.product().id);
  }

  private money(value: number) {
    return `₺${Number(value).toLocaleString('tr-TR')}`;
  }
}
