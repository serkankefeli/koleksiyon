import { DatePipe, Location } from '@angular/common';
import { ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { CartService } from '../core/cart.service';
import { SettingsService } from '../core/settings.service';
import { WishlistService } from '../core/wishlist.service';
import { ProductCardComponent } from '../shared/product-card.component';
import { IconComponent } from '../shared/icon.component';
import { SeoService } from '../core/seo.service';

const money = (value: any) => `₺${Number(value || 0).toLocaleString('tr-TR')}`;
const messageOf = (error: any, fallback: string) => error?.error?.message || fallback;

@Component({
  standalone: true,
  imports: [RouterLink, ProductCardComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <section class="card home-hero">
      <h1>Tesbih, Tablo<br>ve Hobi Ürünleri</h1>
      <p>El işçiliğiyle hazırlanan tesbihler, özgün tablolar ve hobi malzemeleri.</p>
      <a routerLink="/urunler" class="btn">Tüm Ürünleri Gör</a>
      <div class="trust-row"><span>◆ El işçiliği</span><span>✓ Güvenli ödeme (iyzico)</span><span>▰ Hızlı kargo</span></div>
    </section>
    <div class="category-strip">
      <button [class]="selectedCategory ? 'btn secondary sm' : 'btn sm'" (click)="selectCategory('')">Tümü</button>
      @for (category of topCategories; track category.id) {
        <button [class]="selectedCategory === category.slug ? 'btn sm' : 'btn secondary sm'"
                (click)="selectCategory(category.slug)">{{ category.name }}</button>
      }
    </div>
    @if (loading()) { <p>Yükleniyor...</p> } @else {
      @if (campaignProducts.length) {
        <section class="home-section"><h2>Kampanyalı Ürünler <span class="badge brand">FIRSAT</span></h2>
          <div class="grid products">@for (product of campaignProducts; track product.id) { <app-product-card [product]="product" /> }</div>
        </section>
      }
      <section class="home-section"><h2>Öne Çıkanlar</h2>
        @if (featuredProducts.length) {
          <div class="grid products">@for (product of featuredProducts; track product.id) { <app-product-card [product]="product" /> }</div>
        } @else { <p class="muted">Bu kategoride öne çıkan ürün yok.</p> }
      </section>
    }
  `
})
export class HomePage implements OnInit {
  categories: any[] = [];
  campaignProducts: any[] = [];
  featuredProducts: any[] = [];
  selectedCategory = '';
  readonly loading = signal(true);
  get topCategories() { return this.categories.filter(category => !category.parentId); }

  constructor(private readonly api: ApiService) {}
  async ngOnInit() {
    try { this.categories = await firstValueFrom(this.api.get<any[]>('/categories')); } catch {}
    await this.load();
  }
  async selectCategory(slug: string) { this.selectedCategory = slug; await this.load(); }
  private async load() {
    this.loading.set(true);
    const params = { pageSize: 8, category: this.selectedCategory || undefined };
    try {
      const [campaign, featured]: any[] = await Promise.all([
        firstValueFrom(this.api.get('/catalog/products', { ...params, campaign: 'true' })),
        firstValueFrom(this.api.get('/catalog/products', { ...params, featured: 'true' }))
      ]);
      this.campaignProducts = campaign.products || [];
      this.featuredProducts = featured.products || [];
    } catch {} finally { this.loading.set(false); }
  }
}

@Component({
  standalone: true,
  imports: [FormsModule, ProductCardComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="catalog-layout">
      <button class="btn secondary catalog-filter-toggle" (click)="filtersOpen = true"><app-icon name="sliders" [size]="17" /> Filtreler</button>
      @if (filtersOpen) { <button class="catalog-filter-backdrop" aria-label="Filtreleri kapat" (click)="filtersOpen = false"></button> }
      <aside class="card catalog-filters" [class.open]="filtersOpen">
        <div class="catalog-filter-heading"><div><app-icon name="sliders" [size]="18" /><div><strong>Filtreler</strong><small>Ürünleri daraltın</small></div></div>@if (hasActiveFilters) { <button class="filter-reset-link" (click)="clear()">Sıfırla</button> }</div>
        <section class="filter-section">
          <strong class="filter-label">Kategori</strong>
          <div class="category-filter-list">
            <button class="category-filter" [class.active]="!category" (click)="setParam('category', '')"><span>Tüm Ürünler</span></button>
            @for (item of orderedCategories; track item.id) {
              <button class="category-filter" [class.child]="!!item.parentId" [class.active]="category === item.slug" (click)="setParam('category', item.slug)"><span>{{ item.name }}</span></button>
            }
          </div>
        </section>
        <section class="filter-section">
          <strong class="filter-label">Ürün Özellikleri</strong>
          <label class="filter-check"><input type="checkbox" [checked]="inStock" (change)="setParam('inStock', $any($event.target).checked ? 'true' : '')"><span><b>Stokta olanlar</b><small>Hemen gönderilebilen ürünler</small></span></label>
          <label class="filter-check"><input type="checkbox" [checked]="campaign" (change)="setParam('campaign', $any($event.target).checked ? 'true' : '')"><span><b>Kampanyalı</b><small>İndirimli ve fırsat ürünleri</small></span></label>
          <label class="filter-check"><input type="checkbox" [checked]="featured" (change)="setParam('featured', $any($event.target).checked ? 'true' : '')"><span><b>Öne çıkanlar</b><small>Özel seçilmiş ürünler</small></span></label>
        </section>
        <section class="filter-section">
          <strong class="filter-label">Fiyat Aralığı</strong>
          <div class="quick-price-list">
            <button (click)="setPrice('', 250)">₺250 altı</button><button (click)="setPrice(250, 500)">₺250–₺500</button><button (click)="setPrice(500, '')">₺500 üzeri</button>
          </div>
          <div class="filter-price-row"><label><span>En az</span><input class="input" type="number" min="0" placeholder="₺0" [(ngModel)]="minPrice"></label><label><span>En çok</span><input class="input" type="number" min="0" placeholder="₺5.000" [(ngModel)]="maxPrice"></label></div>
          <button class="btn sm full" (click)="applyPrices()">Fiyatı Uygula</button>
        </section>
        <button class="btn full filter-drawer-apply" (click)="filtersOpen = false">{{ result.total || 0 }} Ürünü Göster</button>
      </aside>
      <section class="catalog-results">
        <div class="catalog-toolbar">
          <div class="catalog-search"><app-icon name="search" [size]="18" /><input placeholder="Ürün adı veya özellik ara..." [(ngModel)]="search" (keyup.enter)="setParam('search', search)"><button (click)="setParam('search', search)">Ara</button></div>
          <select class="input catalog-sort" [(ngModel)]="sort" (ngModelChange)="setParam('sort', $event)">
            <option value="">Önerilen sıralama</option><option value="featured">Öne çıkanlar</option><option value="newest">En yeniler</option>
            <option value="price_asc">Fiyat: Düşükten Yükseğe</option><option value="price_desc">Fiyat: Yüksekten Düşüğe</option>
          </select>
        </div>
        <div class="catalog-result-head"><div><strong>{{ result.total || 0 }} ürün</strong><span>bulundu</span></div>
          @if (hasActiveFilters) { <div class="active-filter-list">
            @if (category) { <button (click)="setParam('category', '')">{{ selectedCategoryName }} <span>×</span></button> }
            @if (search) { <button (click)="setParam('search', '')">“{{ search }}” <span>×</span></button> }
            @if (inStock) { <button (click)="setParam('inStock', '')">Stokta <span>×</span></button> }
            @if (campaign) { <button (click)="setParam('campaign', '')">Kampanyalı <span>×</span></button> }
            @if (featured) { <button (click)="setParam('featured', '')">Öne çıkan <span>×</span></button> }
            @if (minPrice || maxPrice) { <button (click)="clearPrice()">{{ priceFilterLabel }} <span>×</span></button> }
          </div> }
        </div>
        @if (loading()) { <p>Yükleniyor...</p> }
        @else if (!result.products?.length) { <p class="muted">Ürün bulunamadı.</p> }
        @else {
          <div class="grid products">@for (product of result.products; track product.id) { <app-product-card [product]="product" /> }</div>
          @if (result.totalPages > 1) {
            <div class="pagination">@for (number of pages; track number) {
              <button [class]="page === number ? 'btn sm' : 'btn secondary sm'" (click)="setParam('page', number)">{{ number }}</button>
            }</div>
          }
        }
      </section>
    </div>
  `
})
export class CatalogPage implements OnInit {
  categories: any[] = [];
  result: any = { products: [], totalPages: 1 };
  readonly loading = signal(true);
  category = ''; search = ''; sort = ''; minPrice: any = ''; maxPrice: any = ''; page = 1;
  featured = false; campaign = false; inStock = false; filtersOpen = false;
  get pages() { return Array.from({ length: this.result.totalPages || 1 }, (_, i) => i + 1); }
  get hasActiveFilters() { return !!(this.category || this.search || this.minPrice || this.maxPrice || this.featured || this.campaign || this.inStock); }
  get selectedCategoryName() { return this.categories.find(item => item.slug === this.category)?.name || 'Kategori'; }
  // Ana kategoriyi hemen ardından kendi alt kategorileri izler.
  get orderedCategories() {
    const ordered: any[] = [];
    const visit = (parentId: string | null) => this.categories
      .filter(item => (item.parentId || null) === parentId)
      .forEach(item => { ordered.push(item); visit(item.id); });
    visit(null);
    return ordered.length ? ordered : this.categories;
  }
  get priceFilterLabel() {
    if (this.minPrice && this.maxPrice) return `₺${this.minPrice}–₺${this.maxPrice}`;
    if (this.minPrice) return `₺${this.minPrice} üzeri`;
    return `₺${this.maxPrice} altı`;
  }

  constructor(private readonly api: ApiService, private readonly route: ActivatedRoute, private readonly router: Router) {}
  ngOnInit() {
    firstValueFrom(this.api.get<any[]>('/categories')).then(data => { this.categories = data; this.redirectLegacyCategory(); }).catch(() => {});
    this.route.queryParamMap.subscribe(params => {
      this.category = params.get('category') || ''; this.search = params.get('search') || '';
      this.redirectLegacyCategory();
      this.sort = params.get('sort') || ''; this.minPrice = params.get('minPrice') || '';
      this.maxPrice = params.get('maxPrice') || ''; this.page = Number(params.get('page') || 1);
      this.featured = params.get('featured') === 'true'; this.campaign = params.get('campaign') === 'true';
      this.inStock = params.get('inStock') === 'true';
      this.load();
    });
  }
  // Eski kategori adresiyle gelen bağlantıyı (ör. paylaşılmış link) güncel adrese çevirir.
  private redirectLegacyCategory() {
    if (!this.category || this.categories.some(item => item.slug === this.category)) return;
    const current = this.categories.find(item => (item.legacySlugs || []).includes(this.category));
    if (current) this.router.navigate([], { relativeTo: this.route, queryParams: { category: current.slug }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  setParam(key: string, value: any) {
    this.router.navigate([], { relativeTo: this.route, queryParams: { [key]: value || null, ...(key !== 'page' ? { page: null } : {}) }, queryParamsHandling: 'merge' });
  }
  applyPrices() { this.router.navigate([], { relativeTo: this.route, queryParams: { minPrice: this.minPrice || null, maxPrice: this.maxPrice || null, page: null }, queryParamsHandling: 'merge' }); }
  setPrice(min: any, max: any) { this.minPrice = min; this.maxPrice = max; this.applyPrices(); }
  clearPrice() { this.minPrice = ''; this.maxPrice = ''; this.applyPrices(); }
  clear() { this.router.navigate([], { relativeTo: this.route, queryParams: {} }); }
  private async load() {
    this.loading.set(true);
    try {
      this.result = await firstValueFrom(this.api.get('/catalog/products', {
        category: this.category, search: this.search, sort: this.sort, minPrice: this.minPrice,
        maxPrice: this.maxPrice, featured: this.featured, campaign: this.campaign, inStock: this.inStock,
        page: this.page, pageSize: 24
      }));
    } catch {} finally { this.loading.set(false); }
  }
}

@Component({
  selector: 'app-order-summary',
  standalone: true,
  imports: [DatePipe],
  inputs: ['order'],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="card order-summary-card">
      <div class="order-summary-head"><div><small>Sipariş No</small><strong>{{ order.orderNumber }}</strong></div>
        <div class="right"><small>Durum</small><strong>{{ paymentLabels[order.paymentStatus] || order.paymentStatus }}</strong><small>{{ fulfillmentLabels[order.fulfillmentStatus] || order.fulfillmentStatus }}</small></div></div>
      <div class="order-status-progress" [attr.data-status]="order.fulfillmentStatus">
        @for (step of orderSteps; track step.key; let index = $index) {
          <div [class.active]="stepReached(order.fulfillmentStatus, index)" [class.cancelled]="order.fulfillmentStatus === 'cancelled' && index === 0">
            <span>{{ order.fulfillmentStatus === 'cancelled' && index === 0 ? '!' : (stepReached(order.fulfillmentStatus, index) ? '✓' : index + 1) }}</span>
            <small>{{ order.fulfillmentStatus === 'cancelled' && index === 0 ? 'İptal Edildi' : step.label }}</small>
          </div>
        }
      </div>
      @if (order.trackingNumber) {
        <div class="tracking-box"><div><strong>🚚 Kargo Bilgisi</strong><p>{{ carrierLabel(order.carrier) }} · {{ order.trackingNumber }}</p></div>
          @if (order.trackingUrl) { <a class="btn sm" [href]="order.trackingUrl" target="_blank" rel="noopener">Canlı Kargo Takibi</a> }</div>
      }
      @if (order.shipmentEvents?.length) {
        <div class="shipment-timeline"><h3>Kargo Hareketleri</h3>
          @for (event of order.shipmentEvents; track event.id) { <div><span class="shipment-event-dot"></span><p><strong>{{ shipmentLabels[event.status] || event.status }}</strong><br>{{ event.description }}<br><small>{{ event.occurredAt | date:'dd.MM.yyyy HH:mm' }}</small></p></div> }
        </div>
      }
      <table class="data-table"><thead><tr><th>Ürün</th><th>Adet</th><th>Tutar</th></tr></thead><tbody>
        @for (item of order.items || []; track $index) { <tr><td>{{ item.productName }}<small>{{ item.variantLabel }}</small></td><td>{{ item.quantity }}</td><td>{{ money(item.lineTotal) }}</td></tr> }
      </tbody></table>
      <div class="totals"><span>Ara Toplam <b>{{ money(order.subtotal) }}</b></span>
        @if (order.discountAmount > 0) { <span class="success">İndirim <b>-{{ money(order.discountAmount) }}</b></span> }
        <span>Kargo <b>{{ money(order.shippingFee) }}</b></span><span class="grand-total">Toplam <b>{{ money(order.total) }}</b></span></div>
      <p class="muted">Teslimat Adresi: {{ order.shippingAddress }}, {{ order.shippingDistrict }} / {{ order.shippingCity }}</p>
    </div>
  `
})
export class OrderSummaryComponent implements OnInit {
  order: any;
  carriers: any[] = [];
  readonly money = money;
  readonly orderSteps = [{ key: 'processing', label: 'Hazırlanıyor' }, { key: 'shipped', label: 'Kargoya Verildi' }, { key: 'delivered', label: 'Teslim Edildi' }];
  readonly paymentLabels: any = { pending: 'Ödeme Bekleniyor', paid: 'Ödendi', failed: 'Ödeme Başarısız', expired: 'Süresi Doldu', refunded: 'İade Edildi' };
  readonly fulfillmentLabels: any = { processing: 'Hazırlanıyor', shipped: 'Kargoya Verildi', delivered: 'Teslim Edildi', cancelled: 'İptal Edildi' };
  readonly shipmentLabels: any = { label_created: 'Kargo kaydı oluşturuldu', picked_up: 'Kargo teslim alındı', in_transit: 'Transfer merkezinde', out_for_delivery: 'Dağıtıma çıktı', delivered: 'Teslim edildi', exception: 'Teslimat sorunu' };
  constructor(private readonly api: ApiService) {}
  async ngOnInit() {
    try { this.carriers = await firstValueFrom(this.api.get<any[]>('/shipping/carriers')); } catch {}
  }
  carrierLabel(id: string) {
    const normalized = id === 'mng' ? 'dhl-ecommerce' : id;
    return this.carriers.find(carrier => carrier.id === normalized)?.name || (id === 'mng' ? 'DHL eCommerce' : id);
  }
  stepReached(status: string, index: number) {
    if (status === 'cancelled') return index === 0;
    return ['processing', 'shipped', 'delivered'].indexOf(status) >= index;
  }
}

@Component({
  standalone: true,
  imports: [FormsModule, IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (notFound) { <div class="empty-state"><h1>Ürün bulunamadı</h1><p>Aradığınız ürün kaldırılmış ya da adresi değişmiş olabilir.</p><a routerLink="/urunler" class="btn">Tüm Ürünlere Göz At</a></div> }
    @else if (!product) { <p>Yükleniyor...</p> } @else {
      <div class="product-detail">
        <section class="product-gallery" tabindex="0" (keydown.arrowleft)="showImage(-1)" (keydown.arrowright)="showImage(1)"><div class="card product-main-image"
             (touchstart)="touchStartX = $event.changedTouches[0].clientX" (touchend)="swipe($event)">
          @if (activeImage?.mediaType === 'video') { <video [src]="activeImage.url" controls playsinline preload="metadata"></video> }
          @else if (activeImage) { <img #mainImage class="product-hero-image" [src]="activeImage.url" [alt]="product.name + ' — fotoğraf ' + (activeIndex + 1)" (click)="openLightbox()" title="Büyütmek için tıklayın"> }
          @else { <span>✦</span> }
          @if (gallery.length > 1) {
            <button type="button" class="gallery-nav prev" (click)="showImage(-1)" aria-label="Önceki fotoğraf">‹</button>
            <button type="button" class="gallery-nav next" (click)="showImage(1)" aria-label="Sonraki fotoğraf">›</button>
            <span class="gallery-counter">{{ activeIndex + 1 }} / {{ gallery.length }}</span>
          }
        </div>
          <div class="product-thumbs">@for (media of gallery; track media.id; let i = $index) {
            <button class="card" [class.active]="activeImage?.id === media.id" (click)="select(media)" [attr.aria-label]="'Fotoğraf ' + (i + 1)">
              @if (media.mediaType === 'video') { <video [src]="media.url" muted preload="metadata"></video><span class="video-thumb-badge">▶</span> }
              @else { <img [src]="media.url" alt=""> }
            </button>
          }</div>
        </section>
        <dialog #lightbox class="gallery-lightbox" (click)="lightboxBackdrop($event)" (keydown.arrowleft)="showImage(-1)" (keydown.arrowright)="showImage(1)"
                (touchstart)="touchStartX = $event.changedTouches[0].clientX" (touchend)="swipe($event)" (close)="lightboxOpen = false">
          @if (lightboxOpen && activeImage && activeImage.mediaType !== 'video') {
            <figure>
              <img #lightboxImage [src]="activeImage.url" [alt]="product.name">
              <figcaption><b>{{ product.name }}</b><span>{{ product.categoryName }}</span>@if (gallery.length > 1) { <em>{{ activeIndex + 1 }} / {{ gallery.length }}</em> }</figcaption>
            </figure>
          }
          <button type="button" class="lightbox-close" (click)="closeLightbox()" aria-label="Kapat">×</button>
          @if (gallery.length > 1) {
            <button type="button" class="lightbox-nav prev" (click)="showImage(-1)" aria-label="Önceki fotoğraf">‹</button>
            <button type="button" class="lightbox-nav next" (click)="showImage(1)" aria-label="Sonraki fotoğraf">›</button>
          }
        </dialog>
        <section class="product-info">
          <p class="product-info-category">{{ product.categoryName }}</p><div class="product-title-row"><h1>{{ product.name }}</h1>
            @if (auth.customer()) { <button class="icon-button" (click)="wishlist.toggle(product.id)" aria-label="Favori durumunu değiştir"><app-icon name="heart" [size]="22" [filled]="wishlist.has(product.id)" /></button> }</div>
          @if (product.reviewCount) { <p class="product-rating">★★★★★ <span>{{ product.avgRating }} ({{ product.reviewCount }} değerlendirme)</span></p> }
          <div class="detail-price">{{ variant ? money(variant.price) : '—' }} @if (variant?.compareAtPrice) { <del>{{ money(variant.compareAtPrice) }}</del> }</div>
          <p class="product-description">{{ product.description }}</p>
          @if (product.shippingExtraFee > 0) { <p class="product-shipping-note">🚚 Bu ürün için adet başına +{{ money(product.shippingExtraFee) }} ek kargo ücreti uygulanır.</p> }
          <label class="variant-field"><span>Seçenek</span><select class="input" [(ngModel)]="variantId" (ngModelChange)="selectVariant($event)">
            @for (item of product.variants || []; track item.id) { <option [value]="item.id">{{ variantLabel(item) }} — {{ money(item.price) }}</option> }
          </select></label>
          @if (variant) { <p class="stock-status" [class.success]="variant.stock > 0" [class.danger]="variant.stock <= 0">{{ variant.stock > 0 ? 'Stokta ' + variant.stock + ' adet' : 'Stokta yok' }}</p> }
          @if (variant?.stock > 0) {
            <div class="buy-row"><input class="input qty-input" type="number" min="1" [max]="variant.stock" [(ngModel)]="qty" aria-label="Adet"><button class="btn" (click)="addToCart()">{{ added ? 'Sepete Eklendi ✓' : 'Sepete Ekle' }}</button></div>
          } @else if (variant) {
            <form class="card stock-form" (ngSubmit)="notifyStock()"><strong>Stoğa girince haber ver</strong><div><input class="input" type="email" required [(ngModel)]="stockEmail" name="stockEmail" placeholder="E-posta adresiniz"><button class="btn secondary sm">Haber Ver</button></div><p>{{ stockMessage }}</p></form>
          }
          @if (settings.value().whatsappNumber) { <a class="btn secondary full" [href]="whatsappUrl" target="_blank">WhatsApp ile Sor</a> }
        </section>
      </div>
      <section class="review-section"><h2>Değerlendirmeler</h2>
        @if (auth.customer()) { <form class="card review-form" (ngSubmit)="submitReview()"><select class="input" [(ngModel)]="reviewRating" name="rating"><option [ngValue]="5">5 Yıldız</option><option [ngValue]="4">4 Yıldız</option><option [ngValue]="3">3 Yıldız</option><option [ngValue]="2">2 Yıldız</option><option [ngValue]="1">1 Yıldız</option></select><textarea class="input" required [(ngModel)]="reviewComment" name="comment" placeholder="Yorumunuz"></textarea><button class="btn sm">Gönder</button></form> }
        @for (review of reviews; track review.id) { <article class="card review-item"><strong>{{ review.customerName || review.name }}</strong><span>★★★★★</span><p>{{ review.comment }}</p></article> }
      </section>
    }
  `
})
export class ProductDetailPage implements OnInit {
  product: any; notFound = false; variant: any; variantId = ''; activeImage: any; qty = 1; added = false; touchStartX = 0; lightboxOpen = false;
  @ViewChild('mainImage') private mainImage?: ElementRef<HTMLImageElement>;
  @ViewChild('lightboxImage') private lightboxImage?: ElementRef<HTMLImageElement>;
  @ViewChild('lightbox') private lightbox?: ElementRef<HTMLDialogElement>;
  // Ürün kartından gelindiyse kartın verisi: sayfa beklemeden açılır, görsel karttan büyüyerek gelir.
  private readonly previewProduct = inject(Router).currentNavigation()?.extras.state?.['product'];
  stockEmail = ''; stockMessage = ''; reviews: any[] = []; reviewRating = 5; reviewComment = '';
  readonly money = money;
  get gallery() {
    if (!this.product) return [];
    const variantImages = this.product.images?.filter((image: any) => image.variantId === this.variant?.id) || [];
    const general = this.product.images?.filter((image: any) => !image.variantId) || [];
    return variantImages.length ? variantImages : general.length ? general : this.product.images || [];
  }
  get activeIndex() { return Math.max(0, this.gallery.findIndex((media: any) => media.id === this.activeImage?.id)); }
  private firstImage() { const items = this.gallery; return items.find((media: any) => media.isPrimary) || items[0] || null; }
  showImage(step: number) {
    const items = this.gallery;
    if (items.length < 2) return;
    this.changeImage(items[(this.activeIndex + step + items.length) % items.length], step);
  }
  select(media: any) {
    const items = this.gallery;
    const from = this.activeIndex, to = items.findIndex((item: any) => item.id === media.id);
    if (to === from) return;
    this.changeImage(media, to > from ? 1 : -1);
  }
  // Yeni fotoğraf, gidilen yönden kayarak ve netleşerek gelir (Web Animations API).
  private changeImage(media: any, direction: number) {
    this.activeImage = media;
    this.cdr.detectChanges();
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    for (const ref of [this.mainImage, this.lightboxImage]) {
      ref?.nativeElement.animate(
        [{ opacity: 0, transform: `translateX(${direction * 48}px) scale(1.03)`, filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
        { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' }
      );
    }
  }
  openLightbox() {
    if (!this.activeImage || this.activeImage.mediaType === 'video') return;
    this.lightboxOpen = true;
    this.cdr.detectChanges();
    this.lightbox?.nativeElement.showModal();
  }
  closeLightbox() { this.lightbox?.nativeElement.close(); }
  lightboxBackdrop(event: MouseEvent) { if (event.target === this.lightbox?.nativeElement) this.closeLightbox(); }
  swipe(event: TouchEvent) {
    const distance = event.changedTouches[0].clientX - this.touchStartX;
    if (Math.abs(distance) > 40) this.showImage(distance < 0 ? 1 : -1);
  }
  get whatsappUrl() {
    const number = String(this.settings.value().whatsappNumber || '').replace(/\D/g, '');
    return `https://wa.me/${number}?text=${encodeURIComponent(`${this.product?.name || 'Ürün'} hakkında bilgi almak istiyorum.`)}`;
  }
  constructor(private readonly api: ApiService, private readonly route: ActivatedRoute, readonly cart: CartService,
    readonly auth: AuthService, readonly wishlist: WishlistService, readonly settings: SettingsService,
    private readonly cdr: ChangeDetectorRef, private readonly seo: SeoService, private readonly location: Location) {}
  async ngOnInit() {
    const slug = this.route.snapshot.paramMap.get('slug');
    if (this.previewProduct?.slug === slug) this.showProduct(this.previewProduct);
    let fresh: any;
    try {
      fresh = await firstValueFrom(this.api.get(`/catalog/products/${slug}`));
    } catch {
      this.product = null; this.notFound = true;
      this.seo.setPage({ title: 'Ürün Bulunamadı | koleksiyon.me', description: 'Aradığınız ürün bulunamadı.', path: `/urun/${slug}`, robots: 'noindex, follow' });
      this.cdr.detectChanges();
      return;
    }
    // Eski adresle açıldıysa tarayıcıdaki adresi güncel adrese çevir.
    if (fresh.slug && fresh.slug !== slug) this.location.replaceState(`/urun/${fresh.slug}`);
    this.showProduct(fresh, this.product?.id === fresh.id);
    this.stockEmail = this.auth.customer()?.email || '';
    this.seo.setProduct(fresh);
    this.cdr.detectChanges();
    try {
      const reviewData: any = await firstValueFrom(this.api.get(`/reviews/product/${fresh.id}`));
      this.reviews = reviewData.reviews || [];
    } catch { /* değerlendirmeler yüklenemezse ürün yine gösterilir */ }
    this.cdr.detectChanges();
  }
  // keepSelection: kart verisiyle açılmış sayfa güncel veriyle yenilenirken seçili seçenek ve fotoğraf korunur.
  private showProduct(product: any, keepSelection = false) {
    const variantId = this.variant?.id, imageId = this.activeImage?.id;
    this.product = product;
    this.variant = (keepSelection && product.variants?.find((item: any) => item.id === variantId)) || product.variants?.[0];
    this.variantId = this.variant?.id || '';
    this.activeImage = (keepSelection && this.gallery.find((media: any) => media.id === imageId)) || this.firstImage();
  }
  variantLabel(item: any) { return Object.values(item.attributeValues || {}).join(' / ') || item.sku || 'Standart'; }
  selectVariant(id: string) { this.variant = this.product.variants.find((item: any) => item.id === id); this.activeImage = this.firstImage(); }
  addToCart() {
    if (!this.variant) return;
    const cartImage = this.gallery.find((media: any) => media.mediaType !== 'video');
    this.cart.add({ variantId: this.variant.id, productId: this.product.id, productName: this.product.name,
      variantLabel: this.variantLabel(this.variant), price: this.variant.price, imageUrl: cartImage?.url, maxStock: this.variant.stock }, this.qty);
    this.added = true; setTimeout(() => this.added = false, 1600);
  }
  async notifyStock() {
    try { const data: any = await firstValueFrom(this.api.post('/stock-notifications', { variantId: this.variant.id, email: this.stockEmail })); this.stockMessage = data.message; }
    catch (error) { this.stockMessage = messageOf(error, 'Bildirim kaydı oluşturulamadı.'); }
  }
  async submitReview() {
    try { await firstValueFrom(this.api.post('/reviews', { productId: this.product.id, rating: this.reviewRating, comment: this.reviewComment })); this.reviewComment = ''; }
    catch {}
  }
}

@Component({
  standalone: true,
  imports: [RouterLink, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h1>Sepetim</h1>
    @if (!cart.items().length) { <div class="empty-state"><p>Sepetiniz boş.</p><a routerLink="/urunler" class="btn">Alışverişe Başla</a></div> }
    @else { <div class="cart-layout"><section class="card cart-list">
      @for (item of cart.items(); track item.variantId) { <div class="cart-row"><div class="cart-thumb">@if (item.imageUrl) { <img [src]="item.imageUrl" alt=""> } @else { ✦ }</div>
        <div class="cart-info"><strong>{{ item.productName }}</strong><small>{{ item.variantLabel }}</small><span>{{ money(item.price) }}</span></div>
        <input class="input qty-input" type="number" min="1" [max]="item.maxStock || 999" [ngModel]="item.qty" (ngModelChange)="cart.update(item.variantId, $event)">
        <strong>{{ money(item.price * item.qty) }}</strong><button class="btn danger sm" (click)="cart.remove(item.variantId)">Kaldır</button></div> }
    </section><aside class="card cart-total"><h3>Sipariş Özeti</h3><div><span>Ara Toplam</span><strong>{{ money(cart.subtotal()) }}</strong></div><a routerLink="/checkout" class="btn full">Ödemeye Geç</a></aside></div> }
  `
})
export class CartPage { readonly money = money; constructor(readonly cart: CartService) {} }

@Component({
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (!cart.items().length) { <p>Sepetiniz boş.</p> } @else {
      <div class="checkout-layout"><form class="checkout-form" novalidate (ngSubmit)="submit()"><h2>Teslimat Bilgileri</h2>
        @if (error) { <div class="alert danger">{{ error }}</div> }
        @if (addresses.length) { <label><span>Kayıtlı adres</span><select class="input" (ngModelChange)="applyAddress($event)" [(ngModel)]="addressId" name="addressId"><option value="">Kayıtlı adres seçin</option>@for (address of addresses; track address.id) { <option [value]="address.id">{{ address.label }} — {{ address.address }}, {{ address.city }}</option> }</select></label> }
        <label><span>Alıcı adı soyadı</span><input class="input" required minlength="2" [(ngModel)]="form.name" name="name" placeholder="Ad Soyad"></label>
        <label><span>E-posta adresi</span><input class="input" required type="email" [(ngModel)]="form.email" name="email" placeholder="E-posta"></label>
        <label><span>Telefon</span><input class="input" required [(ngModel)]="form.phone" name="phone" placeholder="Telefon"></label>
        <label><span>Açık teslimat adresi</span><textarea class="input" required minlength="10" rows="3" [(ngModel)]="form.address" name="address" placeholder="Mahalle, sokak, bina ve daire bilgisi"></textarea></label>
        <div class="two-cols"><label><span>Şehir</span><input class="input" required minlength="2" [(ngModel)]="form.city" name="city" placeholder="Şehir"></label><label><span>İlçe</span><input class="input" required minlength="2" [(ngModel)]="form.district" name="district" placeholder="İlçe"></label></div>
        <textarea class="input" [(ngModel)]="form.note" name="note" placeholder="Sipariş notu"></textarea>
        <button class="btn" [disabled]="submitting">{{ submitting ? 'İşleniyor...' : 'Ödemeye Geç' }}</button>
      </form><aside class="card checkout-summary"><h3>Sipariş Özeti</h3>
        @for (item of cart.items(); track item.variantId) { <div><span>{{ item.productName }} × {{ item.qty }}</span><span>{{ money(item.price * item.qty) }}</span></div> }
        <hr><div><span>Ara Toplam</span><strong>{{ money(cart.subtotal()) }}</strong></div>
        @if (coupon) { <div class="success"><span>{{ coupon.code }} indirimi</span><strong>-{{ money(coupon.discountAmount) }}</strong></div> }
        @if (shipping) {
          <div><span>Kargo</span><strong>{{ shipping.shippingFee > 0 ? money(shipping.shippingFee) : 'Ücretsiz' }}</strong></div>
          @if (shipping.extraFee > 0) { <small>Büyük boy / ağır ürünler için ek kargo: {{ money(shipping.extraFee) }}@if (shipping.freeShippingApplied) { (ücretsiz kargo sınırından bağımsızdır) }</small> }
          @if (shipping.freeShippingThreshold && !shipping.freeShippingApplied && shipping.baseFee > 0) { <small>{{ money(shipping.freeShippingThreshold - shipping.subtotal) }} daha alışveriş yaparsanız genel kargo ücretsiz olur.</small> }
        }
        <div><span>{{ shipping ? 'Toplam' : 'Tahmini Toplam' }}</span><strong>{{ money(cart.subtotal() - (coupon?.discountAmount || 0) + (shipping?.shippingFee || 0)) }}</strong></div>
        @if (!coupon) { <div class="coupon-row"><input class="input" [(ngModel)]="couponCode" name="couponCode" placeholder="Kupon kodu"><button type="button" class="btn secondary" (click)="applyCoupon()">Uygula</button></div> }
        @else { <button type="button" class="btn ghost sm" (click)="coupon = null">Kuponu Kaldır</button> }
        @if (!shipping) { <small>Kargo ücreti ödeme sayfasında hesaplanır.</small> }
      </aside></div>
    }
  `
})
export class CheckoutPage implements OnInit {
  form: any = { name: '', email: '', phone: '', address: '', city: '', district: '', note: '' };
  addresses: any[] = []; addressId = ''; couponCode = ''; coupon: any; error = ''; submitting = false;
  shipping: any = null;
  readonly money = money;
  constructor(readonly cart: CartService, private readonly auth: AuthService, private readonly api: ApiService, private readonly router: Router, private readonly cdr: ChangeDetectorRef) {}
  async ngOnInit() {
    this.loadShippingQuote();
    const user = this.auth.customer();
    if (user) {
      Object.assign(this.form, { name: user.name || '', email: user.email || '', phone: user.phone || '' });
      try {
        this.addresses = await firstValueFrom(this.api.get<any[]>('/customers/addresses'));
        const preferred = this.addresses.find(item => item.isDefault) || this.addresses[0];
        if (preferred) { this.addressId = preferred.id; this.applyAddress(preferred.id); }
      } catch {}
    }
  }
  private async loadShippingQuote() {
    const items = this.cart.items().map(item => ({ variantId: item.variantId, qty: item.qty }));
    if (!items.length) return;
    // Hesaplanamazsa özet "ödeme sayfasında hesaplanır" notuyla devam eder; sipariş sırasında backend yeniden hesaplar.
    try { this.shipping = await firstValueFrom(this.api.post('/checkout/shipping-quote', { items })); }
    catch { this.shipping = null; }
    finally { this.cdr.detectChanges(); }
  }
  applyAddress(id: string) {
    const address = this.addresses.find(item => item.id === id);
    if (address) Object.assign(this.form, {
      name: address.recipientName || this.form.name,
      phone: address.phone || this.form.phone,
      address: address.address, city: address.city, district: address.district || '',
    });
  }
  async applyCoupon() {
    try { const data: any = await firstValueFrom(this.api.post('/coupons/validate', { code: this.couponCode.trim(), subtotal: this.cart.subtotal() })); if (data.valid) this.coupon = data; else this.error = data.message; }
    catch { this.error = 'Kupon kontrol edilemedi.'; }
  }
  async submit() {
    this.error = '';
    const name = String(this.form.name || '').trim();
    const email = String(this.form.email || '').trim();
    const phone = String(this.form.phone || '').trim();
    const address = String(this.form.address || '').trim();
    const city = String(this.form.city || '').trim();
    const district = String(this.form.district || '').trim();
    if (name.length < 2) { this.error = 'Lütfen alıcı adını ve soyadını girin.'; return; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { this.error = 'Lütfen geçerli bir e-posta adresi girin.'; return; }
    if (phone.length < 7) { this.error = 'Lütfen geçerli bir telefon numarası girin.'; return; }
    if (address.length < 10) { this.error = 'Lütfen en az 10 karakterlik açık teslimat adresi girin.'; return; }
    if (city.length < 2 || district.length < 2) { this.error = 'Lütfen şehir ve ilçe bilgilerini girin.'; return; }
    this.submitting = true;
    try {
      const data: any = await firstValueFrom(this.api.post('/checkout', {
        customer: { name, email, phone },
        shipping: { address, city, district },
        items: this.cart.items().map(item => ({ variantId: item.variantId, qty: item.qty })),
        note: String(this.form.note || '').trim(), couponCode: this.coupon?.code
      }));
      this.cart.clear();
      if (data.mode === 'demo') await this.router.navigate(['/order-confirmation'], { queryParams: { order: data.orderNumber, email: this.form.email } });
      else location.assign(data.paymentPageUrl);
    } catch (error) { this.error = messageOf(error, 'Bir hata oluştu, lütfen tekrar deneyin.'); this.submitting = false; }
  }
}

@Component({
  standalone: true,
  imports: [FormsModule, OrderSummaryComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="narrow"><h1>Siparişimi Bul</h1><form class="card lookup-form" (ngSubmit)="lookup()"><input class="input" required [(ngModel)]="orderNumber" name="orderNumber" placeholder="Sipariş No (örn. KLK-1001)"><input class="input" type="email" required [(ngModel)]="email" name="email" placeholder="E-posta"><button class="btn">Bul</button></form>@if (error) { <p class="danger">{{ error }}</p> } @if (order) { <app-order-summary [order]="order" /> }</div>`
})
export class OrderLookupPage {
  orderNumber = ''; email = ''; order: any; error = '';
  constructor(private readonly api: ApiService) {}
  async lookup() { this.error = ''; this.order = null; try { this.order = await firstValueFrom(this.api.get(`/checkout/order/${this.orderNumber.trim()}`, { email: this.email.trim() })); } catch (error) { this.error = messageOf(error, 'Sipariş bulunamadı.'); } }
}

@Component({
  standalone: true,
  imports: [RouterLink, OrderSummaryComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="narrow">@if (error) { <p class="danger">{{ error }}</p> } @else if (!order) { <p>Yükleniyor...</p> } @else { <div class="confirmation"><span>✅</span><h1>Siparişiniz Alındı!</h1><p>Sipariş detaylarınızı e-posta adresinize gönderdik.</p></div><app-order-summary [order]="order" /><p class="center"><a routerLink="/urunler" class="btn secondary">Alışverişe Devam Et</a></p> }</div>`
})
export class OrderConfirmationPage implements OnInit {
  order: any; error = '';
  constructor(private readonly route: ActivatedRoute, private readonly api: ApiService) {}
  async ngOnInit() {
    const order = this.route.snapshot.queryParamMap.get('order'); const email = this.route.snapshot.queryParamMap.get('email');
    if (!order || !email) { this.error = 'Sipariş bilgisi eksik.'; return; }
    try { this.order = await firstValueFrom(this.api.get(`/checkout/order/${order}`, { email })); } catch { this.error = 'Sipariş bulunamadı.'; }
  }
}

@Component({
  standalone: true,
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<section class="blog-page-hero"><span>KOLEKSİYON REHBERİ</span><h1>Blog</h1><p>Tesbih bakımı, tablo seçimi ve hobi dünyasından güncel notlar.</p></section><div class="blog-page-grid">@for (post of posts; track post.id; let first = $first) { <article class="card blog-card-modern" [class.featured]="first">@if (post.coverImage) { <a [routerLink]="['/blog', post.slug]" class="blog-card-image"><img [src]="post.coverImage" [alt]="post.title"></a> } @else { <a [routerLink]="['/blog', post.slug]" class="blog-card-image placeholder">✦</a> }<div><span class="blog-card-category">{{ post.category || 'Koleksiyon' }}</span><h2><a [routerLink]="['/blog', post.slug]">{{ post.title }}</a></h2><p>{{ post.excerpt }}</p><footer><span>{{ post.authorName || 'koleksiyon.me' }} · {{ (post.publishedAt || post.updatedAt) | date:'dd.MM.yyyy' }}</span><a [routerLink]="['/blog', post.slug]">Devamını oku <b>→</b></a></footer></div></article> } @empty { <div class="card blog-public-empty"><span>✍️</span><h2>Henüz yayınlanmış yazı yok</h2><p>Yeni rehberler ve koleksiyon notları yakında burada olacak.</p></div> }</div>`
})
export class BlogPage implements OnInit {
  posts: any[] = [];
  constructor(private readonly api: ApiService) {}
  async ngOnInit() { try { this.posts = await firstValueFrom(this.api.get<any[]>('/blog')); } catch {} }
}

@Component({
  standalone: true,
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `@if (!post) { <div class="blog-detail-loading">{{ error || 'Yazı yükleniyor...' }}</div> } @else { <article class="blog-detail-modern"><a class="blog-back-link" routerLink="/blog">← Tüm yazılar</a><header><span>{{ post.category || 'Koleksiyon' }}</span><h1>{{ post.title }}</h1><p>{{ post.excerpt }}</p><div>{{ post.authorName || 'koleksiyon.me' }} · {{ (post.publishedAt || post.updatedAt) | date:'dd MMMM yyyy' }}</div></header>@if (post.coverImage) { <img class="blog-detail-cover" [src]="post.coverImage" [alt]="post.title"> }<div class="blog-rich-content" [innerHTML]="renderMarkdown(post.content)"></div></article> }`
})
export class BlogDetailPage implements OnInit {
  post: any; error = '';
  constructor(private readonly route: ActivatedRoute, private readonly api: ApiService, private readonly seo: SeoService) {}
  async ngOnInit() {
    const slug = this.route.snapshot.paramMap.get('slug');
    try {
      this.post = await firstValueFrom(this.api.get(`/blog/${slug}`));
      this.seo.setArticle(this.post);
    } catch {
      this.error = 'Yazı bulunamadı.';
      this.seo.setPage({ title: 'Yazı Bulunamadı | koleksiyon.me', description: 'Aradığınız blog yazısı bulunamadı.', path: `/blog/${slug}`, robots: 'noindex, follow' });
    }
  }
  renderMarkdown(content: string) {
    const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const inline = (value: string) => escape(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    return String(content || '').split(/\n{2,}/).map(value => value.trim()).filter(Boolean).map(block => {
      if (block.startsWith('### ')) return `<h3>${inline(block.slice(4))}</h3>`;
      if (block.startsWith('## ')) return `<h2>${inline(block.slice(3))}</h2>`;
      if (block.startsWith('> ')) return `<blockquote>${inline(block.slice(2))}</blockquote>`;
      if (block.split('\n').every(line => line.startsWith('- '))) return `<ul>${block.split('\n').map(line => `<li>${inline(line.slice(2))}</li>`).join('')}</ul>`;
      return `<p>${inline(block).replace(/\n/g, '<br>')}</p>`;
    }).join('');
  }
}
