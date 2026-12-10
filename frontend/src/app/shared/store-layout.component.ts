import { Component, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { CartService } from '../core/cart.service';
import { SettingsService } from '../core/settings.service';
import { WishlistService } from '../core/wishlist.service';
import { IconComponent } from './icon.component';
import { CookieConsentComponent } from './cookie-consent.component';
import { CookieConsentService } from '../core/cookie-consent.service';
import { SeoService } from '../core/seo.service';
import { ApiService } from '../core/api.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-store-layout',
  standalone: true,
  imports: [RouterLink, RouterOutlet, IconComponent, CookieConsentComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="app-frame">
      <header class="store-header" [style.background]="settings.value().navbarColor || 'var(--brand-700)'">
        <div class="container store-header-inner">
          <a routerLink="/" class="store-brand" (click)="menuOpen.set(false)">
            @if (settings.value().siteLogo) {
              <img [src]="settings.value().siteLogo" [alt]="settings.value().companyName || 'koleksiyon.me'" class="site-logo">
            } @else {
              <span>✦ {{ settings.value().companyName || 'koleksiyon.me' }}</span>
            }
          </a>
          <button type="button" class="store-menu-button" (click)="menuOpen.set(!menuOpen())"
                  [attr.aria-expanded]="menuOpen()" aria-label="Menüyü aç veya kapat">
            <app-icon [name]="menuOpen() ? 'x' : 'menu'" [size]="23" />
          </button>
          <nav class="store-nav" [class.open]="menuOpen()">
            @for (item of navigationItems; track item.id) {
              @if (isExternal(item.url)) {
                <a [href]="item.url" [attr.target]="item.newTab ? '_blank' : null" [attr.rel]="item.newTab ? 'noopener noreferrer' : null" (click)="menuOpen.set(false)">
                  @if (item.url === '/siparis-sorgula') { <app-icon name="search" [size]="17" /> }{{ item.label }}
                </a>
              } @else {
                <a [routerLink]="item.url" (click)="menuOpen.set(false)">
                  @if (item.url === '/siparis-sorgula') { <app-icon name="search" [size]="17" /> }{{ item.label }}
                </a>
              }
            }
            <a [routerLink]="auth.customer() ? '/hesap' : '/hesap/giris'" class="store-nav-item" (click)="menuOpen.set(false)">
              <app-icon name="user" [size]="18" /> {{ auth.customer()?.name?.split(' ')?.[0] || 'Giriş Yap' }}
            </a>
            @if (auth.customer()) {
              <a routerLink="/hesap/favorilerim" class="store-nav-item store-icon-link" (click)="menuOpen.set(false)">
                <app-icon name="heart" [size]="18" /> <span class="store-mobile-label">Favorilerim</span>
                @if (wishlist.count()) { <span class="nav-badge">{{ wishlist.count() }}</span> }
              </a>
            }
            <a routerLink="/sepet" class="store-nav-item store-cart-link" (click)="menuOpen.set(false)">
              <app-icon name="bag" [size]="19" /> Sepet
              @if (cart.itemCount()) { <span class="nav-badge">{{ cart.itemCount() }}</span> }
            </a>
          </nav>
        </div>
      </header>
      <nav class="store-category-bar" aria-label="Ürün grupları">
        <div class="container">
          <a routerLink="/urunler">Tüm Ürünler</a>
          @for (group of productGroups(); track group.slug) {
            <a routerLink="/urunler" [queryParams]="{ category: group.slug }">{{ group.label }}</a>
          }
          <a routerLink="/urunler" [queryParams]="{ campaign: 'true' }" class="muted-link">Kampanyalar</a>
        </div>
      </nav>
      <main class="store-main"><div class="container"><router-outlet /></div></main>
      <footer class="store-footer">
        <div class="container">
          <div class="footer-grid">
            <div>
              <h4>{{ settings.value().companyName || 'koleksiyon.me' }}</h4>
              <p>El işçiliğiyle hazırlanan tesbihler, özgün tablolar ve hobi ürünleri. Her sipariş özenle paketlenir.</p>
            </div>
            <div>
              <h4>Alışveriş</h4>
              <nav>
                @for (group of productGroups(); track group.slug) {
                  <a routerLink="/urunler" [queryParams]="{ category: group.slug }">{{ group.label }}</a>
                }
                <a routerLink="/siparis-sorgula">Siparişimi Bul</a>
                <a routerLink="/blog">Blog</a>
              </nav>
            </div>
            <div>
              <h4>Kurumsal</h4>
              <nav>
                <a routerLink="/hakkimizda">Hakkımızda</a>
                <a routerLink="/iletisim">İletişim</a>
                <a routerLink="/iade-ve-teslimat">İade ve Teslimat</a>
                <a routerLink="/mesafeli-satis-sozlesmesi">Mesafeli Satış Sözleşmesi</a>
                <a routerLink="/gizlilik-politikasi">Gizlilik Politikası</a>
                <a routerLink="/kvkk-aydinlatma-metni">KVKK Aydınlatma Metni</a>
                <button type="button" class="footer-cookie-button" (click)="consent.open()">Çerez Tercihleri</button>
              </nav>
            </div>
          </div>
          <div class="footer-bottom">
            <span>© {{ year }} koleksiyon.me — Tüm hakları saklıdır.</span>
            <span>Güvenli ödeme · iyzico</span>
          </div>
        </div>
      </footer>
      @if (settings.value().whatsappNumber && !consent.visible()) {
        <a class="whatsapp-fab" [href]="whatsappUrl" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp destek hattı" title="WhatsApp'tan yazın"><app-icon name="whatsapp" [size]="24" /></a>
      }
      <app-cookie-consent />
    </div>
  `
})
export class StoreLayoutComponent implements OnInit {
  readonly menuOpen = signal(false);
  readonly year = new Date().getFullYear();
  // Üst şeritteki ürün grupları: aktif ana kategoriler, admin panelindeki sırayla.
  // Kategoriler yüklenemezse bu varsayılan liste gösterilir.
  readonly productGroups = signal([
    { slug: 'tesbih', label: 'Tesbih' },
    { slug: 'tablo', label: 'Tablo' },
    { slug: 'hobi', label: 'Hobi Ürünleri' },
  ]);
  readonly defaultNavigationItems = [
    { id: 'products', label: 'Ürünler', url: '/urunler', active: true, newTab: false },
    { id: 'blog', label: 'Blog', url: '/blog', active: true, newTab: false },
    { id: 'order-lookup', label: 'Siparişimi Bul', url: '/siparis-sorgula', active: true, newTab: false },
  ];

  constructor(
    readonly auth: AuthService,
    readonly cart: CartService,
    readonly wishlist: WishlistService,
    readonly settings: SettingsService,
    readonly consent: CookieConsentService,
    private readonly seo: SeoService,
    private readonly api: ApiService
  ) {}

  get whatsappUrl() {
    const number = String(this.settings.value().whatsappNumber || '').replace(/\D/g, '');
    return `https://wa.me/${number}?text=${encodeURIComponent('Merhaba, bir sorum var.')}`;
  }

  get navigationItems() {
    const items = this.settings.value().navigationItems;
    return (Array.isArray(items) ? items : this.defaultNavigationItems)
      .filter((item: any) => item?.active && item?.label && item?.url);
  }

  isExternal(url: string) {
    return /^https:\/\//i.test(url || '');
  }

  private async loadProductGroups() {
    try {
      const categories = await firstValueFrom(this.api.get<any[]>('/categories'));
      const groups = categories.filter(item => !item.parentId && item.active !== false)
        .map(item => ({ slug: item.slug, label: item.name }));
      if (groups.length) this.productGroups.set(groups);
    } catch { /* varsayılan liste kalır */ }
  }

  async ngOnInit() {
    this.loadProductGroups();
    this.seo.setOrganization(this.settings.value());
    await this.auth.refreshCustomer();
    await this.wishlist.load();
  }
}
