import { DatePipe, JsonPipe } from '@angular/common';
import { ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ContentService } from '../core/content.service';
import { SettingsService } from '../core/settings.service';
import { IconComponent } from '../shared/icon.component';

const money = (value: any) => `₺${Number(value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}`;

@Component({
  standalone: true, imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<main class="admin-auth-page">
    <section class="admin-auth-card card">
      <div class="admin-auth-brand"><span>✦</span><div><strong>koleksiyon.me</strong><small>Yönetim Merkezi</small></div></div>
      <div class="admin-auth-copy"><span class="auth-eyebrow">GÜVENLİ YÖNETİCİ GİRİŞİ</span><h1>Admin paneline giriş</h1><p>Mağaza, sipariş ve müşteri operasyonlarını yönetin.</p></div>
      <form (ngSubmit)="submit()">
        <label><span>E-posta adresi</span><input class="input" type="email" autocomplete="username" required [(ngModel)]="email" name="email" placeholder="admin@koleksiyon.me"></label>
        <label><span>Şifre</span><input class="input" type="password" autocomplete="current-password" required [(ngModel)]="password" name="password" placeholder="Şifreniz"></label>
        @if (error) { <div class="auth-error" role="alert">{{ error }}</div> }
        <button class="btn full auth-submit" [disabled]="loading">{{ loading ? 'Giriş yapılıyor...' : 'Giriş Yap' }}</button>
      </form>
      <p class="admin-auth-note">🔒 Oturumunuz güvenli bağlantı üzerinden korunur.</p>
    </section>
  </main>`
})
export class AdminLoginPage {
  email = ''; password = ''; error = ''; loading = false;
  constructor(private readonly auth: AuthService, private readonly router: Router, private readonly cdr: ChangeDetectorRef) {}
  async submit() {
    this.error = '';
    if (!this.email.trim() || !this.password) { this.error = 'E-posta ve şifre zorunludur.'; return; }
    this.loading = true;
    try {
      await this.auth.adminLogin(this.email.trim(), this.password);
      await this.router.navigateByUrl('/admin');
    } catch (error: any) {
      this.error = error?.error?.message || 'Giriş yapılamadı.';
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }
}

@Component({
  standalone: true, imports: [RouterLink, DatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="dashboard-heading"><div><span>YÖNETİM ÖZETİ</span><h1>Panel</h1><p>{{ todayLabel }} · Mağazanızın güncel durumu</p></div><div class="dashboard-heading-actions"><a routerLink="/admin/urunler/yeni" class="btn secondary">Yeni Ürün</a><a routerLink="/admin/siparisler" class="btn">Siparişleri Yönet</a></div></div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    @if (loading) { <div class="dashboard-loading"><span></span><p>Panel hazırlanıyor...</p></div> } @else {
      <div class="dashboard-metric-grid">
        @for (card of cards; track card.label) {
          <a [routerLink]="card.link" class="card dashboard-metric-card">
            <span [class]="'dashboard-metric-icon ' + card.tone"><app-icon [name]="card.icon" [size]="21" /></span>
            <span><small>{{ card.label }}</small><strong>{{ card.money ? money(card.value) : card.value }}</strong><em>{{ card.help }}</em></span>
          </a>
        }
      </div>

      <div class="dashboard-operation-grid">
        <a routerLink="/admin/siparisler" class="card dashboard-operation-card"><span class="dashboard-op-dot warning"></span><span><small>Hazırlanacak</small><strong>{{ data.processingOrders || 0 }} sipariş</strong></span><app-icon name="chevron-right" [size]="18" /></a>
        <a routerLink="/admin/urunler" class="card dashboard-operation-card"><span class="dashboard-op-dot danger"></span><span><small>Stok uyarısı</small><strong>{{ data.lowStockCount || 0 }} varyant</strong></span><app-icon name="chevron-right" [size]="18" /></a>
        <a routerLink="/admin/musteri-ilgisi" class="card dashboard-operation-card"><span class="dashboard-op-dot brand"></span><span><small>Müşteri ilgisi</small><strong>{{ data.favoriteCount || 0 }} favori</strong></span><app-icon name="chevron-right" [size]="18" /></a>
        <a routerLink="/admin/yorumlar" class="card dashboard-operation-card"><span class="dashboard-op-dot info"></span><span><small>Onay bekleyen</small><strong>{{ data.pendingReviewCount || 0 }} yorum</strong></span><app-icon name="chevron-right" [size]="18" /></a>
      </div>

      <div class="dashboard-content-grid">
        <section class="card dashboard-section dashboard-orders">
          <header><div><span>SON HAREKETLER</span><h2>Son Siparişler</h2></div><a routerLink="/admin/siparisler">Tümünü Gör</a></header>
          <div class="dashboard-order-list">
            @for (order of data.recentOrders || []; track order.id) {
              <a routerLink="/admin/siparisler">
                <span class="dashboard-order-id"><strong>{{ order.orderNumber }}</strong><small>{{ order.createdAt | date:'dd.MM.yyyy HH:mm' }}</small></span>
                <span class="dashboard-order-customer"><strong>{{ order.customerName }}</strong><small>{{ order.customerEmail }}</small></span>
                <strong>{{ money(order.total) }}</strong>
                <span [class]="'badge ' + paymentBadge(order.paymentStatus)">{{ paymentLabel(order.paymentStatus) }}</span>
                <app-icon name="chevron-right" [size]="17" />
              </a>
            } @empty { <div class="dashboard-empty"><app-icon name="package" [size]="28" /><p>Henüz sipariş bulunmuyor.</p></div> }
          </div>
        </section>

        <section class="card dashboard-section dashboard-interest">
          <header><div><span>MÜŞTERİ İLGİSİ</span><h2>En Çok Favorilenenler</h2></div><a routerLink="/admin/musteri-ilgisi">Detaylar</a></header>
          <div class="dashboard-interest-list">
            @for (product of favorites.products?.slice(0, 5) || []; track product.id; let rank = $index) {
              <a routerLink="/admin/musteri-ilgisi"><b>{{ rank + 1 }}</b>@if (product.imageUrl) { <img [src]="product.imageUrl" [alt]="product.name"> } @else { <span class="dashboard-image-placeholder">✦</span> }<span><strong>{{ product.name }}</strong><small>{{ product.categoryName || 'Kategorisiz' }}</small></span><em><app-icon name="heart" [size]="14" [filled]="true" /> {{ product.favoriteCount }}</em></a>
            } @empty { <div class="dashboard-empty"><app-icon name="heart" [size]="28" /><p>Henüz favori hareketi yok.</p></div> }
          </div>
        </section>
      </div>

      <div class="dashboard-bottom-grid">
        <section class="card dashboard-section">
          <header><div><span>STOK TAKİBİ</span><h2>Düşük Stok</h2></div><a routerLink="/admin/urunler">Ürünlere Git</a></header>
          <div class="dashboard-stock-list">@for (item of data.lowStockVariants || []; track item.id) { <a [routerLink]="['/admin/urunler', item.productId]"><span><strong>{{ item.productName }}</strong><small>{{ item.sku }}{{ item.variantLabel ? ' · ' + item.variantLabel : '' }}</small></span><b [class.out]="item.stock <= 0">{{ item.stock <= 0 ? 'Tükendi' : item.stock + ' adet' }}</b></a> } @empty { <div class="dashboard-empty compact"><app-icon name="check" [size]="22" /><p>Düşük stoklu ürün yok.</p></div> }</div>
        </section>
        <section class="card dashboard-section dashboard-quick-actions">
          <header><div><span>KISAYOLLAR</span><h2>Hızlı İşlemler</h2></div></header>
          <div><a routerLink="/admin/urunler/yeni"><app-icon name="package" />Yeni ürün ekle</a><a routerLink="/admin/kuponlar"><app-icon name="ticket" />Kupon oluştur</a><a routerLink="/admin/musteriler"><app-icon name="users" />Müşterileri görüntüle</a><a routerLink="/admin/sayfalar"><app-icon name="edit" />Sayfa içeriklerini düzenle</a></div>
        </section>
      </div>
    }
  `
})
export class AdminDashboardPage implements OnInit {
  data: any = {}; favorites: any = { products: [] }; loading = true; error = ''; readonly money = money;
  readonly todayLabel = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }).format(new Date());
  get cards() { return [
    { label: 'Bugünkü Ciro', value: this.data.todayRevenue, money: true, icon: 'credit-card', tone: 'success', help: 'Bugün tamamlanan ödemeler', link: '/admin/siparisler' },
    { label: 'Bu Ayın Cirosu', value: this.data.monthRevenue, money: true, icon: 'trend-up', tone: 'brand', help: 'Ay içindeki ödenen siparişler', link: '/admin/siparisler' },
    { label: 'Toplam Sipariş', value: this.data.totalOrders || 0, icon: 'package', tone: 'info', help: `${this.data.paidOrders || 0} ödenmiş sipariş`, link: '/admin/siparisler' },
    { label: 'Toplam Müşteri', value: this.data.customerCount || 0, icon: 'users', tone: 'warning', help: `${this.data.favoriteCount || 0} favori hareketi`, link: '/admin/musteriler' },
  ]; }
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  async ngOnInit() { try { [this.data, this.favorites] = await Promise.all([firstValueFrom(this.api.get('/orders/stats/summary')), firstValueFrom(this.api.get('/insights/favorites'))]); } catch (error: any) { this.error = error?.error?.message || 'Panel verileri yüklenemedi.'; } finally { this.loading = false; this.cdr.detectChanges(); } }
  paymentLabel(status: string) { return ({ paid: 'Ödendi', pending: 'Bekliyor', expired: 'Süresi Doldu', failed: 'Başarısız', refunded: 'İade Edildi' } as any)[status] || status; }
  paymentBadge(status: string) { return status === 'paid' ? 'success' : status === 'pending' ? 'warning' : status === 'refunded' ? 'info' : 'danger'; }
}

@Component({
  standalone: true, imports: [RouterLink, FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="admin-product-heading">
      <div><span class="admin-eyebrow">KATALOG YÖNETİMİ</span><h1>Ürünler</h1><p>Ürünlerinizi, varyantlarını, fiyatlarını ve stok durumlarını tek ekrandan yönetin.</p></div>
      <a routerLink="/admin/urunler/yeni" class="btn"><app-icon name="plus" [size]="17" /> Yeni Ürün Ekle</a>
    </div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    <div class="admin-product-summary">
      <div><strong>{{ items.length }}</strong><span>Toplam ürün</span></div>
      <div><strong>{{ activeCount }}</strong><span>Aktif ürün</span></div>
      <div><strong>{{ totalVariantCount }}</strong><span>Toplam varyant</span></div>
      <div [class.warning]="lowStockCount > 0"><strong>{{ lowStockCount }}</strong><span>Düşük stok</span></div>
    </div>
    <section class="card admin-product-toolbar">
      <div class="admin-product-search"><app-icon name="search" [size]="18" /><input [(ngModel)]="search" placeholder="Ürün adı, kategori veya SKU ara"><button type="button" (click)="search=''">Temizle</button></div>
      <select class="input" [(ngModel)]="category"><option value="">Tüm kategoriler</option>@for (name of categories; track name) { <option [value]="name">{{ name }}</option> }</select>
      <select class="input" [(ngModel)]="status"><option value="">Tüm durumlar</option><option value="active">Aktif</option><option value="inactive">Pasif</option><option value="low">Düşük stok</option><option value="out">Stokta yok</option></select>
      <select class="input" [(ngModel)]="sort" aria-label="Sıralama">
        <option value="store">Vitrin sırası</option><option value="newest">En yeni</option><option value="name">Ada göre (A–Z)</option>
        <option value="price-asc">Fiyat (artan)</option><option value="price-desc">Fiyat (azalan)</option><option value="stock-asc">Stok (azdan çoğa)</option>
      </select>
      <div class="admin-view-toggle" role="group" aria-label="Görünüm">
        <button type="button" [class.active]="view === 'list'" (click)="setView('list')" aria-label="Liste görünümü" title="Liste"><app-icon name="list" [size]="17" /></button>
        <button type="button" [class.active]="view === 'grid'" (click)="setView('grid')" aria-label="Kart görünümü" title="Kart"><app-icon name="grid" [size]="17" /></button>
      </div>
      <button type="button" class="btn secondary" (click)="load()" [disabled]="loading"><app-icon name="refresh" [size]="16" /> Yenile</button>
    </section>
    <div class="admin-product-result-head"><span><strong>{{ filteredItems.length }}</strong> ürün gösteriliyor</span>@if (search || category || status) { <button type="button" (click)="clearFilters()">Filtreleri Temizle</button> }</div>
    @if (view === 'list' && !loading && filteredItems.length) {
      <p class="admin-order-hint">@if (canReorder) { ↑ ↓ ile vitrindeki “Önerilen sıralama”yı değiştirebilirsiniz; her değişiklik hemen kaydedilir. Yeni eklenen ürünler en üstte görünür. }
        @else { Vitrin sırasını değiştirmek için sıralamayı “Vitrin sırası” yapın ve filtreleri temizleyin. }</p>
    }
    @if (loading) {
      <div class="admin-product-grid">@for (_ of [1,2,3]; track $index) { <div class="card admin-product-skeleton"><span></span><i></i><i></i></div> }</div>
    } @else if (view === 'list') {
      <div class="card admin-product-list">
        @for (item of filteredItems; track item.id; let i = $index, last = $last) {
          <div class="admin-product-row" [class.inactive]="!item.active">
            <div class="admin-row-order">
              @if (canReorder) {
                <button type="button" (click)="moveProduct(i, -1)" [disabled]="i === 0 || ordering" aria-label="Yukarı taşı"><app-icon name="arrow-up" [size]="15" /></button>
                <span>{{ i + 1 }}</span>
                <button type="button" (click)="moveProduct(i, 1)" [disabled]="last || ordering" aria-label="Aşağı taşı"><app-icon name="arrow-down" [size]="15" /></button>
              } @else { <span>{{ i + 1 }}</span> }
            </div>
            <a class="admin-row-thumb" [routerLink]="['/admin/urunler', item.id]">
              @if (primaryImage(item)) { <img [src]="primaryImage(item)" [alt]="item.name" loading="lazy"> } @else { <span>✦</span> }
            </a>
            <div class="admin-row-main">
              <a [routerLink]="['/admin/urunler', item.id]"><strong>{{ item.name }}</strong></a>
              <small>{{ item.categoryName || 'Kategorisiz' }} · {{ item.variants?.length || 0 }} varyant · {{ (item.images || []).length }} medya</small>
              @if (item.isCampaign || item.featured || item.isNew) {
                <div class="admin-row-flags">
                  @if (item.isCampaign) { <span class="badge danger">Kampanya</span> }
                  @if (item.featured) { <span class="badge brand">Öne Çıkan</span> }
                  @if (item.isNew) { <span class="badge info">Yeni</span> }
                </div>
              }
            </div>
            <div class="admin-row-status"><span [class]="item.active ? 'badge success' : 'badge warning'">{{ item.active ? 'Aktif' : 'Pasif' }}</span></div>
            <div class="admin-row-price">{{ priceLabel(item) }}</div>
            <div class="admin-row-stock" [class.danger]="stock(item) <= 0" [class.warning]="stock(item) > 0 && stock(item) <= 5">{{ stock(item) }} adet</div>
            <div class="admin-row-actions">
              <a [routerLink]="['/admin/urunler', item.id]" class="btn secondary sm"><app-icon name="edit" [size]="15" /> Düzenle</a>
              <button type="button" class="admin-product-delete" (click)="remove(item)" aria-label="Ürünü sil"><app-icon name="trash" [size]="16" /></button>
            </div>
          </div>
        } @empty {
          <div class="admin-product-empty"><app-icon name="package" [size]="34" /><h2>Ürün bulunamadı</h2><p>Arama ölçütlerini değiştirin veya yeni bir ürün ekleyin.</p><button type="button" class="btn secondary" (click)="clearFilters()">Filtreleri Temizle</button></div>
        }
      </div>
    } @else {
      <div class="admin-product-grid">
        @for (item of filteredItems; track item.id) {
          <article class="card admin-product-card" [class.inactive]="!item.active">
            <div class="admin-product-image">
              @if (primaryImage(item)) { <img [src]="primaryImage(item)" [alt]="item.name"> }
              @else { <span>✦<small>Görsel eklenmemiş</small></span> }
              <div class="admin-product-badges">
                <span [class]="item.active ? 'badge success' : 'badge warning'">{{ item.active ? 'Aktif' : 'Pasif' }}</span>
                @if (item.isCampaign) { <span class="badge danger">Kampanya</span> }
                @if (item.featured) { <span class="badge brand">Öne Çıkan</span> }
                @if (item.isNew) { <span class="badge info">Yeni</span> }
              </div>
            </div>
            <div class="admin-product-card-body">
              <div class="admin-product-title"><span>{{ item.categoryName || 'Kategorisiz' }}</span><h2>{{ item.name }}</h2><p>{{ item.description || 'Henüz ürün açıklaması girilmemiş.' }}</p></div>
              <div class="admin-product-metrics">
                <div><small>Fiyat</small><strong>{{ priceLabel(item) }}</strong></div>
                <div [class.danger]="stock(item) <= 0" [class.warning]="stock(item) > 0 && stock(item) <= 5"><small>Toplam stok</small><strong>{{ stock(item) }} adet</strong></div>
                <div><small>Varyant</small><strong>{{ item.variants?.length || 0 }}</strong></div>
              </div>
              <div class="admin-product-variant-list">
                @for (variant of (item.variants || []).slice(0, 3); track variant.id) {
                  <span><b>{{ variant.sku }}</b><small>{{ money(variant.price) }} · {{ variant.stock }} stok</small></span>
                }
                @if ((item.variants?.length || 0) > 3) { <em>+{{ item.variants.length - 3 }} varyant daha</em> }
              </div>
            </div>
            <footer>
              <a [routerLink]="['/admin/urunler', item.id]" class="btn secondary"><app-icon name="edit" [size]="16" /> Ürünü Düzenle</a>
              <button type="button" class="admin-product-delete" (click)="remove(item)" aria-label="Ürünü sil"><app-icon name="trash" [size]="17" /></button>
            </footer>
          </article>
        } @empty {
          <div class="card admin-product-empty"><app-icon name="package" [size]="34" /><h2>Ürün bulunamadı</h2><p>Arama ölçütlerini değiştirin veya yeni bir ürün ekleyin.</p><button type="button" class="btn secondary" (click)="clearFilters()">Filtreleri Temizle</button></div>
        }
      </div>
    }
  `
})
export class AdminProductsPage implements OnInit {
  items: any[] = []; search = ''; category = ''; status = ''; loading = true; error = ''; readonly money = money;
  sort = 'store'; ordering = false;
  view: 'list' | 'grid' = (typeof localStorage !== 'undefined' && localStorage.getItem('adminProductView') === 'grid') ? 'grid' : 'list';
  setView(view: 'list' | 'grid') { this.view = view; try { localStorage.setItem('adminProductView', view); } catch {} }
  get canReorder() { return this.sort === 'store' && !this.search.trim() && !this.category && !this.status; }
  private minPrice(item: any) { const prices = (item.variants || []).map((variant: any) => Number(variant.price)).filter(Number.isFinite); return prices.length ? Math.min(...prices) : Infinity; }
  private sortItems(list: any[]) {
    const sorted = [...list];
    switch (this.sort) {
      case 'newest': return sorted.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      case 'name': return sorted.sort((a, b) => String(a.name).localeCompare(String(b.name), 'tr'));
      case 'price-asc': return sorted.sort((a, b) => this.minPrice(a) - this.minPrice(b));
      case 'price-desc': return sorted.sort((a, b) => (this.minPrice(b) === Infinity ? -1 : this.minPrice(b)) - (this.minPrice(a) === Infinity ? -1 : this.minPrice(a)));
      case 'stock-asc': return sorted.sort((a, b) => this.stock(a) - this.stock(b));
      default: return sorted; // Vitrin sırası: sunucudan gelen sıra
    }
  }
  async moveProduct(index: number, step: number) {
    const target = index + step;
    if (!this.canReorder || target < 0 || target >= this.items.length) return;
    const previous = this.items;
    const next = [...this.items];
    [next[index], next[target]] = [next[target], next[index]];
    this.items = next; this.ordering = true; this.error = '';
    this.cdr.detectChanges();
    try {
      await firstValueFrom(this.api.put('/products/order', { productIds: next.map(item => item.id) }));
    } catch (error: any) {
      this.items = previous;
      this.error = error?.error?.message || 'Vitrin sırası kaydedilemedi.';
    } finally {
      this.ordering = false;
      this.cdr.detectChanges();
    }
  }
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  async ngOnInit() { await this.load(); }
  get categories() { return [...new Set(this.items.map(item => item.categoryName).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'tr')); }
  get activeCount() { return this.items.filter(item => item.active).length; }
  get totalVariantCount() { return this.items.reduce((total, item) => total + (item.variants?.length || 0), 0); }
  get lowStockCount() { return this.items.filter(item => this.stock(item) <= 5).length; }
  get filteredItems() {
    const query = this.search.trim().toLocaleLowerCase('tr-TR');
    return this.sortItems(this.items.filter(item => {
      const matchesSearch = !query || `${item.name} ${item.categoryName || ''} ${(item.variants || []).map((variant: any) => variant.sku).join(' ')}`.toLocaleLowerCase('tr-TR').includes(query);
      const matchesCategory = !this.category || item.categoryName === this.category;
      const totalStock = this.stock(item);
      const matchesStatus = !this.status || (this.status === 'active' && item.active) || (this.status === 'inactive' && !item.active) || (this.status === 'low' && totalStock > 0 && totalStock <= 5) || (this.status === 'out' && totalStock <= 0);
      return matchesSearch && matchesCategory && matchesStatus;
    }));
  }
  stock(item: any) { return (item.variants || []).reduce((total: number, variant: any) => total + Number(variant.stock || 0), 0); }
  primaryImage(item: any) { const images = (item.images || []).filter((media: any) => media.mediaType !== 'video'); return (images.find((media: any) => media.isPrimary) || images[0])?.url || ''; }
  priceLabel(item: any) { const prices = (item.variants || []).map((variant: any) => Number(variant.price)).filter(Number.isFinite); if (!prices.length) return '—'; const min = Math.min(...prices); const max = Math.max(...prices); return min === max ? money(min) : `${money(min)} – ${money(max)}`; }
  clearFilters() { this.search = ''; this.category = ''; this.status = ''; }
  async load() { this.loading = true; this.error = ''; try { this.items = await firstValueFrom(this.api.get<any[]>('/products')); } catch (error: any) { this.error = error?.error?.message || 'Ürünler yüklenemedi.'; } finally { this.loading = false; this.cdr.detectChanges(); } }
  async remove(item: any) { if (confirm(`“${item.name}” ürünü kalıcı olarak silinsin mi?`)) { try { await firstValueFrom(this.api.delete(`/products/${item.id}`)); await this.load(); } catch (error: any) { this.error = error?.error?.message || 'Ürün silinemedi.'; this.cdr.detectChanges(); } } }
}

@Component({
  standalone: true, imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="page-head"><div><h1>{{ id ? 'Ürün Düzenle' : 'Yeni Ürün' }}</h1><p class="muted">Ürün bilgilerini, stok seçeneklerini, fotoğraf ve videoları yönetin.</p></div><a routerLink="/admin/urunler" class="btn secondary">Ürünlere Dön</a></div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    @if (saved) { <div class="alert success">Ürün bilgileri kaydedildi.</div> }
    <form class="product-editor" (ngSubmit)="save()">
      <section class="card admin-form">
        <h2>Temel Bilgiler</h2>
        <label class="settings-field"><span>Ürün adı</span><input class="input" required [(ngModel)]="form.name" name="name"></label>
        <label class="settings-field"><span>Kategori</span><select class="input" [(ngModel)]="form.categoryId" name="categoryId"><option value="">Kategori seçin</option>@for (category of categories; track category.id) { <option [value]="category.id">{{ category.name }}</option> }</select></label>
        <label class="settings-field"><span>Açıklama</span><textarea class="input" [(ngModel)]="form.description" name="description" rows="5"></textarea></label>
        <label class="settings-field"><span>Ek kargo ücreti (adet başına, ₺)</span><input class="input" type="number" min="0" step="0.01" [(ngModel)]="form.shippingExtraFee" name="shippingExtraFee" placeholder="0"><small class="muted">Büyük boy veya ağır ürünler için genel kargo ücretine eklenir. Ücretsiz kargo sınırı aşılsa da uygulanır. Ek ücret yoksa 0 bırakın.</small></label>
        <div class="check-row"><label><input type="checkbox" [(ngModel)]="form.featured" name="featured"> Öne çıkan</label><label><input type="checkbox" [(ngModel)]="form.isNew" name="isNew"> Yeni</label><label><input type="checkbox" [(ngModel)]="form.isCampaign" name="isCampaign"> Kampanya</label><label><input type="checkbox" [(ngModel)]="form.active" name="active"> Aktif</label></div>
      </section>

      <section class="card admin-form">
        <div class="section-title-row"><div><h2>Varyantlar ve Stok</h2><p class="muted">Her ürünün en az bir SKU, fiyat ve stok kaydı olmalıdır.</p></div><button type="button" class="btn secondary sm" (click)="addVariant()">Varyant Ekle</button></div>
        <div class="variant-editor-list">
          @for (variant of form.variants; track variant.id || $index; let index = $index) {
            <div class="variant-editor-row">
              <label><span>SKU</span><input class="input" required [value]="variant.sku || ''" [name]="'sku-' + index" (input)="variant.sku = $any($event.target).value"></label>
              <label><span>Fiyat (₺)</span><input class="input" type="number" min="0.01" step="0.01" required [value]="variant.price ?? ''" [name]="'price-' + index" (input)="variant.price = $any($event.target).value"></label>
              <label><span>Eski fiyat</span><input class="input" type="number" min="0" step="0.01" [value]="variant.compareAtPrice ?? ''" [name]="'compare-' + index" (input)="variant.compareAtPrice = $any($event.target).value"></label>
              <label><span>Stok</span><input class="input" type="number" min="0" step="1" required [value]="variant.stock ?? 0" [name]="'stock-' + index" (input)="variant.stock = $any($event.target).value"></label>
              <button type="button" class="btn danger sm" (click)="removeVariant(index)">Kaldır</button>
            </div>
          }
        </div>
      </section>

      <section class="card admin-form media-editor">
        <div class="section-title-row"><div><h2>Fotoğraf ve Videolar</h2><p class="muted">Ürün başına en fazla 20 dosya, tek seferde 10 dosya. Fotoğraf 8 MB, video 50 MB; JPG, PNG, WEBP, MP4 veya WEBM. İlk fotoğraf otomatik kapak olur; vitrinde de buradaki sırayla gösterilir.</p></div></div>
        @if (!id) {
          <div class="media-save-note">Medya eklemek için önce ürünü kaydedin.</div>
        } @else {
          <label class="media-upload-box" [class.dragging]="dragging"
                 (dragover)="$event.preventDefault(); dragging = true" (dragleave)="dragging = false" (drop)="dropMedia($event)">
            <input type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" (change)="uploadMedia($event)" [disabled]="uploading">
            <strong>{{ uploading ? 'Dosyalar yükleniyor...' : 'Fotoğraf veya Video Seç' }}</strong>
            <span>Birden fazla dosya seçebilir ya da buraya sürükleyip bırakabilirsiniz. ({{ (form.images || []).length }} / 20)</span>
          </label>
          <div class="admin-media-grid">
            @for (media of form.images || []; track media.id; let i = $index, last = $last) {
              <article class="admin-media-item" [class.primary]="media.isPrimary">
                <div class="admin-media-preview">
                  <span class="media-order-badge">{{ i + 1 }}</span>
                  @if (media.mediaType === 'video') { <video [src]="media.url" controls preload="metadata"></video><span class="media-type-badge">VİDEO</span> }
                  @else { <img [src]="media.url" [alt]="form.name"> }
                </div>
                <div class="admin-media-order">
                  <button type="button" class="btn ghost sm" (click)="moveMedia(i, -1)" [disabled]="i === 0 || ordering" aria-label="Öne al">←</button>
                  <button type="button" class="btn ghost sm" (click)="moveMedia(i, 1)" [disabled]="last || ordering" aria-label="Geri al">→</button>
                </div>
                <div class="admin-media-actions">
                  @if (media.mediaType !== 'video') { <button type="button" class="btn ghost sm" (click)="setPrimary(media)" [disabled]="media.isPrimary">{{ media.isPrimary ? 'Kapak Görseli' : 'Kapak Yap' }}</button> }
                  <button type="button" class="btn danger sm" (click)="removeMedia(media)">Sil</button>
                </div>
              </article>
            } @empty { <p class="muted">Henüz fotoğraf veya video eklenmedi.</p> }
          </div>
        }
      </section>

      <div class="product-editor-save"><button class="btn" [disabled]="saving || loading">{{ saving ? 'Kaydediliyor...' : 'Ürünü Kaydet' }}</button></div>
    </form>`
})
export class AdminProductEditorPage implements OnInit {
  id: string | null; categories: any[] = [];
  form: any = { name: '', categoryId: '', description: '', shippingExtraFee: 0, featured: false, isNew: false, isCampaign: false, active: true, variants: [{ sku: '', price: null, compareAtPrice: null, stock: 0 }], images: [] };
  error = ''; saved = false; saving = false; loading = true; uploading = false; ordering = false; dragging = false;
  constructor(private readonly route: ActivatedRoute, private readonly api: ApiService, private readonly router: Router, private readonly cdr: ChangeDetectorRef) { this.id = route.snapshot.paramMap.get('id'); }
  async ngOnInit() {
    try {
      this.categories = await firstValueFrom(this.api.get<any[]>('/categories'));
      if (this.id) await this.loadProduct();
    } catch (error: any) {
      this.error = error?.error?.message || 'Ürün bilgileri yüklenemedi.';
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }
  private async loadProduct() {
    const data: any = await firstValueFrom(this.api.get(`/products/${this.id}`));
    Object.assign(this.form, data);
    this.form.variants = data.variants?.length ? data.variants : [{ sku: '', price: null, compareAtPrice: null, stock: 0 }];
    this.form.images ||= [];
  }
  addVariant() { this.form.variants.push({ sku: '', price: null, compareAtPrice: null, stock: 0 }); }
  async removeVariant(index: number) {
    if (this.form.variants.length <= 1) { this.error = 'Üründe en az bir varyant bulunmalıdır.'; return; }
    const variant = this.form.variants[index];
    if (this.id && variant.id) {
      if (!confirm('Bu varyant silinsin mi?')) return;
      try { await firstValueFrom(this.api.delete(`/products/${this.id}/variants/${variant.id}`)); }
      catch (error: any) { this.error = error?.error?.message || 'Varyant silinemedi.'; return; }
    }
    this.form.variants.splice(index, 1);
  }
  private variantPayload(variant: any) {
    return {
      sku: String(variant.sku || '').trim(),
      price: Number(variant.price),
      compareAtPrice: variant.compareAtPrice === '' || variant.compareAtPrice == null ? null : Number(variant.compareAtPrice),
      stock: Number(variant.stock || 0),
      attributeValues: variant.attributeValues || {},
      sortOrder: variant.sortOrder || 0,
      active: variant.active !== false,
    };
  }
  async save() {
    this.saving = true; this.saved = false; this.error = '';
    try {
      const variants = this.form.variants.map((item: any) => this.variantPayload(item));
      if (!this.id) {
        const data: any = await firstValueFrom(this.api.post('/products', { ...this.form, variants }));
        this.id = data.id;
        await this.router.navigateByUrl(`/admin/urunler/${this.id}`, { replaceUrl: true });
      } else {
        await firstValueFrom(this.api.put(`/products/${this.id}`, this.form));
        for (let index = 0; index < this.form.variants.length; index++) {
          const current = this.form.variants[index];
          const payload = variants[index];
          const savedVariant: any = current.id
            ? await firstValueFrom(this.api.put(`/products/${this.id}/variants/${current.id}`, payload))
            : await firstValueFrom(this.api.post(`/products/${this.id}/variants`, payload));
          Object.assign(current, savedVariant);
        }
      }
      await this.loadProduct();
      this.saved = true;
      setTimeout(() => this.saved = false, 2500);
    } catch (error: any) {
      this.error = error?.error?.message || 'Ürün kaydedilemedi.';
    } finally {
      this.saving = false;
      this.cdr.detectChanges();
    }
  }
  async uploadMedia(event: Event) {
    const input = event.target as HTMLInputElement;
    await this.uploadFiles(Array.from(input.files || []));
    input.value = '';
  }
  async dropMedia(event: DragEvent) {
    event.preventDefault();
    this.dragging = false;
    await this.uploadFiles(Array.from(event.dataTransfer?.files || []));
  }
  private async uploadFiles(files: File[]) {
    if (!this.id || !files.length || this.uploading) return;
    this.error = '';
    // Sunucu tek istekte 10 dosya kabul ediyor; fazlası sırayla parça parça gönderilir.
    this.uploading = true;
    this.cdr.detectChanges();
    try {
      for (let start = 0; start < files.length; start += 10) {
        const data = new FormData();
        files.slice(start, start + 10).forEach(file => data.append('media', file));
        const uploaded: any[] = await firstValueFrom(this.api.post(`/products/${this.id}/images`, data));
        this.form.images = [...(this.form.images || []), ...uploaded];
        this.cdr.detectChanges();
      }
    } catch (error: any) {
      this.error = error?.error?.message || 'Medya dosyaları yüklenemedi.';
    } finally {
      this.uploading = false;
      this.cdr.detectChanges();
    }
  }
  async moveMedia(index: number, step: number) {
    const target = index + step;
    const images = [...(this.form.images || [])];
    if (!this.id || target < 0 || target >= images.length) return;
    const previous = this.form.images;
    [images[index], images[target]] = [images[target], images[index]];
    this.form.images = images;
    this.ordering = true; this.error = '';
    try {
      await firstValueFrom(this.api.put(`/products/${this.id}/images/order`, { imageIds: images.map((item: any) => item.id) }));
    } catch (error: any) {
      this.form.images = previous;
      this.error = error?.error?.message || 'Sıralama kaydedilemedi.';
    } finally {
      this.ordering = false;
      this.cdr.detectChanges();
    }
  }
  async setPrimary(media: any) {
    if (!this.id || media.mediaType === 'video') return;
    try {
      await firstValueFrom(this.api.put(`/products/${this.id}/images/${media.id}`, { isPrimary: true }));
      this.form.images.forEach((item: any) => item.isPrimary = item.id === media.id);
      this.cdr.detectChanges();
    } catch (error: any) {
      this.error = error?.error?.message || 'Kapak görseli güncellenemedi.';
    }
  }
  async removeMedia(media: any) {
    if (!this.id || !confirm('Bu medya dosyası silinsin mi?')) return;
    try {
      await firstValueFrom(this.api.delete(`/products/${this.id}/images/${media.id}`));
      this.form.images = this.form.images.filter((item: any) => item.id !== media.id);
      // Kapak silindiyse sunucu sıradaki fotoğrafı kapak yapar; ekranda da aynısını göster.
      if (media.isPrimary) {
        const next = this.form.images.find((item: any) => item.mediaType !== 'video');
        if (next) next.isPrimary = true;
      }
      this.cdr.detectChanges();
    } catch (error: any) {
      this.error = error?.error?.message || 'Medya dosyası silinemedi.';
    }
  }
}

@Component({
  standalone: true, imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="page-head"><div><h1>Kategoriler</h1><p class="muted">↑ ↓ ile sıralayın; mağazanın üst menüsü, ana sayfa ve ürün filtreleri bu sırayı kullanır. Alt kategoriler kendi ana kategorisi içinde sıralanır.</p></div></div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    <form class="card inline-form" (ngSubmit)="add()"><input class="input" required [(ngModel)]="name" name="name" placeholder="Kategori adı"><select class="input" [(ngModel)]="parentId" name="parentId"><option value="">Üst kategori yok (ana kategori)</option>@for (row of tree; track row.item.id) { <option [value]="row.item.id">{{ row.depth ? '— '.repeat(row.depth) : '' }}{{ row.item.name }}</option> }</select><button class="btn">Ekle</button></form>
    <div class="card admin-category-tree">
      @for (row of tree; track row.item.id) {
        <div class="admin-category-row" [class.child]="row.depth > 0" [style.--depth]="row.depth">
          <div class="admin-row-order">
            <button type="button" (click)="move(row.item, -1)" [disabled]="row.first || ordering" aria-label="Yukarı taşı"><app-icon name="arrow-up" [size]="15" /></button>
            <button type="button" (click)="move(row.item, 1)" [disabled]="row.last || ordering" aria-label="Aşağı taşı"><app-icon name="arrow-down" [size]="15" /></button>
          </div>
          <div class="admin-category-name"><strong>{{ row.item.name }}</strong><small>/{{ row.item.slug }}@if (childCount(row.item.id)) { · {{ childCount(row.item.id) }} alt kategori }</small></div>
          @if (!row.item.active) { <span class="badge warning">Pasif</span> }
          <button class="btn danger sm" (click)="remove(row.item.id)">Sil</button>
        </div>
      } @empty { <p class="muted admin-category-empty">Henüz kategori yok.</p> }
    </div>`
})
export class AdminCategoriesPage implements OnInit {
  items: any[] = []; name = ''; parentId = ''; error = ''; ordering = false;
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  async ngOnInit() { await this.load(); }
  async load() {
    try { this.items = await firstValueFrom(this.api.get<any[]>('/categories')); }
    catch (error: any) { this.error = error?.error?.message || 'Kategoriler yüklenemedi.'; }
    finally { this.cdr.detectChanges(); }
  }
  // API sırası (sort_order, ad) korunarak ağaç düzeni: ana kategori, hemen altında kendi alt kategorileri.
  get tree() {
    const rows: { item: any; depth: number; first: boolean; last: boolean }[] = [];
    const visit = (parentId: string | null, depth: number) => {
      const siblings = this.siblings(parentId);
      siblings.forEach((item, index) => {
        rows.push({ item, depth, first: index === 0, last: index === siblings.length - 1 });
        if (depth < 3) visit(item.id, depth + 1);
      });
    };
    visit(null, 0);
    // Üst kategorisi silinmiş vb. sahipsiz kayıtlar da görünsün
    const seen = new Set(rows.map(row => row.item.id));
    this.items.filter(item => !seen.has(item.id)).forEach(item => rows.push({ item, depth: 0, first: true, last: true }));
    return rows;
  }
  private siblings(parentId: string | null) { return this.items.filter(item => (item.parentId || null) === parentId); }
  childCount(id: string) { return this.items.filter(item => item.parentId === id).length; }
  async move(item: any, step: number) {
    const parentId = item.parentId || null;
    const siblings = this.siblings(parentId);
    const index = siblings.findIndex(entry => entry.id === item.id);
    const target = index + step;
    if (index < 0 || target < 0 || target >= siblings.length) return;
    [siblings[index], siblings[target]] = [siblings[target], siblings[index]];
    const previous = this.items;
    // Yerel listeyi yeni sıraya göre güncelle (diğer seviyeler aynı kalır)
    const order = new Map(siblings.map((entry, position) => [entry.id, position]));
    this.items = [...this.items].sort((a, b) =>
      (a.parentId || null) === parentId && (b.parentId || null) === parentId ? order.get(a.id)! - order.get(b.id)! : 0);
    this.ordering = true; this.error = '';
    this.cdr.detectChanges();
    try {
      await firstValueFrom(this.api.put('/categories/order', { parentId, categoryIds: siblings.map(entry => entry.id) }));
    } catch (error: any) {
      this.items = previous;
      this.error = error?.error?.message || 'Kategori sırası kaydedilemedi.';
    } finally {
      this.ordering = false;
      this.cdr.detectChanges();
    }
  }
  async add() { await firstValueFrom(this.api.post('/categories', { name: this.name, parentId: this.parentId || null })); this.name = ''; await this.load(); }
  async remove(id: string) { if (confirm('Kategori silinsin mi?')) { try { await firstValueFrom(this.api.delete(`/categories/${id}`)); } catch { if (confirm('Alt kategorilerle birlikte silinsin mi?')) await firstValueFrom(this.api.delete(`/categories/${id}?force=true`)); } await this.load(); } }
}

@Component({
  standalone: true, imports: [FormsModule, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="page-head"><div><h1>{{ title }}</h1><p class="muted">{{ description }}</p></div><button class="btn secondary" (click)="load()">Yenile</button></div>
    <div class="admin-toolbar"><input class="input" [(ngModel)]="search" placeholder="Ara..." (keyup.enter)="load()">@if (supportsStatus) { <select class="input" [(ngModel)]="status" (ngModelChange)="load()"><option value="">Tüm durumlar</option><option value="pending">Bekleyen</option><option value="approved">Onaylı</option><option value="rejected">Reddedildi</option><option value="open">Açık</option><option value="resolved">Çözüldü</option></select> }</div>
    @if (loading) { <p>Yükleniyor...</p> } @else { <div class="card generic-admin-list">@for (item of rows; track item.id) { <article><div><strong>{{ primary(item) }}</strong><p>{{ secondary(item) }}</p><small>{{ (item.createdAt || item.updatedAt) | date:'dd.MM.yyyy HH:mm' }}</small></div><span class="badge">{{ item.status || item.paymentStatus || '' }}</span></article> } @empty { <p class="muted">Kayıt bulunamadı.</p> }</div> }`
})
export class AdminResourcePage implements OnInit {
  title = ''; description = ''; endpoint = ''; supportsStatus = false; rows: any[] = []; search = ''; status = ''; loading = true;
  constructor(private readonly route: ActivatedRoute, private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  ngOnInit() { const data = this.route.snapshot.data; this.title = data['title']; this.description = data['description'] || ''; this.endpoint = data['endpoint']; this.supportsStatus = !!data['supportsStatus']; this.load(); }
  async load() { this.loading = true; try { const data: any = await firstValueFrom(this.api.get(this.endpoint, { search: this.search, status: this.status, pageSize: 100 })); this.rows = Array.isArray(data) ? data : data.items || data.orders || data.customers || data.reviews || data.requests || data.messages || data.posts || []; } catch { this.rows = []; } finally { this.loading = false; this.cdr.detectChanges(); } }
  primary(item: any) { return item.name || item.title || item.orderNumber || item.code || item.email || item.productName || 'Kayıt'; }
  secondary(item: any) { return item.message || item.customerName || item.comment || item.description || item.phone || item.sku || ''; }
}

@Component({
  standalone: true, imports: [FormsModule, DatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="page-head ops-page-head"><div><h1>Operasyon Kayıtları</h1><p class="muted">Admin işlemlerini ve sunucu hatalarını hassas verileri kaydetmeden izleyin.</p></div><button class="btn secondary" (click)="load()">Yenile</button></div>
    <div class="ops-tabs"><button [class.active]="tab === 'audit'" (click)="tab='audit'; load()">Admin İşlemleri</button><button [class.active]="tab === 'errors'" (click)="tab='errors'; load()">Sunucu Hataları</button></div>
    @if (tab === 'audit') { <div class="ops-toolbar"><input class="input" [(ngModel)]="search" placeholder="Admin, işlem yolu veya hedef ara…" (keyup.enter)="load()"><button class="btn" (click)="load()">Ara</button></div> }
    <div class="card ops-log-list">@for (item of rows; track item.id) {
      <article>
        <span class="ops-status-icon" [class.success]="item.statusCode < 400" [class.failed]="item.statusCode >= 400">{{ item.statusCode < 400 ? '✓' : '!' }}</span>
        <div class="ops-log-main"><strong>{{ tab === 'audit' ? item.action : item.errorName }}</strong><p><b>{{ item.method }}</b> {{ item.path }}</p><small>{{ item.requestId || 'Kayıt kimliği yok' }}</small></div>
        <span [class]="item.statusCode < 400 ? 'badge success' : 'badge danger'">{{ item.statusCode }}</span>
        <time>{{ item.createdAt | date:'dd.MM.yyyy HH:mm:ss' }}</time>
      </article>
    } @empty { <p class="ops-empty muted">{{ tab === 'audit' ? 'Henüz admin işlem kaydı yok.' : 'Kayıtlı sunucu hatası yok.' }}</p> }</div>`
})
export class AdminAuditPage {
  tab: 'audit' | 'errors' = 'audit'; search = ''; rows: any[] = [];
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) { this.load(); }
  async load() { try { const data: any = await firstValueFrom(this.api.get(this.tab === 'audit' ? '/audit-logs' : '/audit-logs/errors/recent', { search: this.search, pageSize: 100 })); this.rows = Array.isArray(data) ? data : data.items || data.logs || data.errors || []; } catch { this.rows = []; } finally { this.cdr.detectChanges(); } }
}

@Component({
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="page-head">
      <div><h1>Sayfa İçerikleri</h1><p class="muted">Mağazadaki kurumsal ve yasal sayfaları buradan düzenleyin.</p></div>
    </div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    @if (saved) { <div class="alert success">“{{ selected.title }}” içeriği yayınlandı.</div> }
    <div class="content-editor-layout">
      <aside class="card content-page-list">
        <strong>Düzenlenecek sayfa</strong>
        @for (page of pages; track page.slug) {
          <button type="button" [class.active]="selected.slug === page.slug" (click)="select(page)">
            <span>{{ page.title }}</span><small>/{{ page.path }}</small>
          </button>
        }
      </aside>
      <form class="card content-editor" (ngSubmit)="save()">
        <div class="content-editor-heading">
          <div><h2>{{ selected.title }}</h2><p class="muted">/{{ selected.path }}</p></div>
          <a class="btn secondary sm" [href]="'/' + selected.path" target="_blank" rel="noopener">Sayfayı Gör</a>
        </div>
        <div class="settings-field"><span>Sayfa içeriği</span>
          <div class="rich-editor">
            <div class="rich-editor-toolbar" role="toolbar" aria-label="Metin biçimlendirme araçları">
              <button type="button" title="Kalın" (click)="format('bold')"><b>B</b></button>
              <button type="button" title="İtalik" (click)="format('italic')"><i>I</i></button>
              <button type="button" title="Altı çizili" (click)="format('underline')"><u>U</u></button>
              <span></span>
              <button type="button" (click)="format('formatBlock','p')">Paragraf</button>
              <button type="button" (click)="format('formatBlock','h2')">Başlık</button>
              <button type="button" (click)="format('formatBlock','h3')">Alt Başlık</button>
              <span></span>
              <button type="button" title="Madde işaretli liste" (click)="format('insertUnorderedList')">• Liste</button>
              <button type="button" title="Numaralı liste" (click)="format('insertOrderedList')">1. Liste</button>
              <button type="button" title="Alıntı" (click)="format('formatBlock','blockquote')">❝</button>
              <button type="button" title="Biçimi temizle" (click)="format('removeFormat')">Temizle</button>
            </div>
            <div #editor class="rich-editor-surface contract-html" contenteditable="true" role="textbox" aria-multiline="true"
                 [innerHTML]="draft" (input)="syncEditor()" (blur)="syncEditor()"></div>
          </div>
        </div>
        <p class="content-editor-help">Metni seçip araç çubuğundan biçimlendirebilirsiniz. Yapıştırılan güvensiz kodlar kaydetme sırasında otomatik temizlenir.</p>
        <div class="content-preview">
          <span>Ön izleme</span>
          <div class="contract-html" [innerHTML]="draft"></div>
        </div>
        <div class="content-editor-actions">
          <span class="muted">{{ draft.length }} karakter</span>
          <button class="btn" [disabled]="loading || saving">{{ saving ? 'Kaydediliyor...' : 'Kaydet ve Yayınla' }}</button>
        </div>
      </form>
    </div>
  `
})
export class AdminContentPagesPage implements OnInit {
  @ViewChild('editor') editor?: ElementRef<HTMLElement>;
  readonly pages = [
    { slug: 'hakkimizda', title: 'Hakkımızda', path: 'hakkimizda' },
    { slug: 'iletisim', title: 'İletişim', path: 'iletisim' },
    { slug: 'gizlilik-politikasi', title: 'Gizlilik Politikası', path: 'gizlilik-politikasi' },
    { slug: 'mesafeli-satis-sozlesmesi', title: 'Mesafeli Satış Sözleşmesi', path: 'mesafeli-satis-sozlesmesi' },
    { slug: 'kvkk-aydinlatma-metni', title: 'KVKK Aydınlatma Metni', path: 'kvkk-aydinlatma-metni' },
    { slug: 'iade-ve-teslimat', title: 'İade ve Teslimat', path: 'iade-ve-teslimat' },
  ];
  selected = this.pages[0];
  contents: Record<string, string> = {};
  draft = '';
  loading = true;
  saving = false;
  saved = false;
  error = '';

  constructor(private readonly api: ApiService, private readonly contentService: ContentService) {}

  ngOnInit() {
    this.contents = { ...this.contentService.pages() };
    this.draft = this.contents[this.selected.slug] || '';
    this.loading = false;
  }

  select(page: typeof this.pages[number]) {
    this.contents[this.selected.slug] = this.draft;
    this.selected = page;
    this.draft = this.contents[page.slug] || '';
    this.saved = false;
    this.error = '';
    setTimeout(() => { if (this.editor) this.editor.nativeElement.innerHTML = this.draft; });
  }

  syncEditor() { if (this.editor) this.draft = this.editor.nativeElement.innerHTML; }
  format(command: string, value?: string) {
    this.editor?.nativeElement.focus();
    document.execCommand(command, false, value);
    this.syncEditor();
  }

  async save() {
    this.syncEditor();
    this.saving = true;
    this.saved = false;
    this.error = '';
    try {
      const result: any = await firstValueFrom(this.api.put(`/contracts/${this.selected.slug}`, { content: this.draft }));
      this.draft = result.content || '';
      this.contents[this.selected.slug] = this.draft;
      await this.contentService.load();
      this.saved = true;
      setTimeout(() => this.saved = false, 2500);
    } catch (error: any) {
      this.error = error?.error?.message || 'Sayfa içeriği kaydedilemedi.';
    } finally {
      this.saving = false;
    }
  }
}

@Component({
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <form class="settings-page" (ngSubmit)="save()">
      <div class="page-head">
        <div><h1>Sistem ve Görünüm Ayarları</h1><p class="muted">Mağaza renklerini, logoyu ve temel firma bilgilerini yönetin.</p></div>
        <button class="btn" [disabled]="saving || loading">💾 {{ saving ? 'Kaydediliyor...' : loading ? 'Ayarlar yükleniyor...' : 'Tüm Değişiklikleri Kaydet' }}</button>
      </div>
      @if (error) { <div class="alert danger">{{ error }}</div> }
      @if (saved) { <div class="alert success">Ayarlar başarıyla kaydedildi.</div> }
      @if (!form) { <p>Yükleniyor...</p> } @else {
        <div class="settings-grid">
          <section class="card settings-card appearance-settings">
            <div class="settings-card-heading"><span>🎨</span><div><h2>Renk ve Görünüm</h2><p>Mağazanın zemin ve yazı renklerini ayrı ayrı belirleyin.</p></div></div>
            <div class="color-settings-grid">
              @for (field of colorFields; track field.key) {
                <label class="color-field">
                  <span>{{ field.label }}</span>
                  <div><input type="color" [(ngModel)]="form[field.key]" [name]="field.key">
                    <input class="input color-code" [(ngModel)]="form[field.key]" [name]="field.key + 'Text'" maxlength="7">
                  </div>
                  <small>{{ field.help }}</small>
                </label>
              }
            </div>
            <div class="theme-preview" [style.background]="form.navbarColor">
              <div class="theme-preview-nav" [style.color]="form.navbarTextColor">
                <strong>koleksiyon.me</strong><span>Ürünler &nbsp; Blog &nbsp; Sepet</span>
              </div>
              <div class="theme-preview-body" [style.color]="form.bodyTextColor">
                <h3 [style.color]="form.headingColor">Örnek ürün başlığı</h3>
                <p [style.color]="form.mutedTextColor">Kategori ve yardımcı açıklama metni</p>
                <strong [style.color]="form.priceColor">₺1.250</strong>
                <button type="button" [style.background]="form.buttonColor" [style.color]="form.buttonTextColor">Sepete Ekle</button>
              </div>
            </div>
          </section>

          <div class="settings-column">
            <section class="card settings-card">
              <div class="settings-card-heading"><span>✦</span><div><h2>Logo ve Site</h2><p>Logo 180 × 70 piksel alanda gösterilir.</p></div></div>
              @if (form.siteLogo) { <div class="logo-settings-preview"><img [src]="form.siteLogo" alt="Site logosu"><button type="button" class="btn ghost sm" (click)="form.siteLogo = ''">Kaldır</button></div> }
              <label class="settings-field"><span>Logo dosyası</span><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg" (change)="uploadLogo($event)"><small>JPG, PNG, WEBP veya güvenli SVG · en fazla 3 MB</small></label>
              <label class="settings-field"><span>Logo URL</span><input class="input" [(ngModel)]="form.siteLogo" name="siteLogo" placeholder="/uploads/logo/..."></label>
              <label class="settings-check"><input type="checkbox" [(ngModel)]="form.maintenanceMode" name="maintenanceMode"><span>Bakım modu aktif</span></label>
            </section>

          </div>

          <div class="settings-column">
          <section class="card settings-card">
            <div class="settings-card-heading"><span>🏢</span><div><h2>Firma Bilgileri</h2><p>Yasal ve iletişim bilgileri.</p></div></div>
            <label class="settings-field"><span>Firma adı</span><input class="input" [(ngModel)]="form.companyName" name="companyName"></label>
            <label class="settings-field"><span>Açık adres</span><textarea class="input" [(ngModel)]="form.companyAddress" name="companyAddress" rows="3"></textarea></label>
            <div class="settings-two-cols"><label class="settings-field"><span>Telefon</span><input class="input" [(ngModel)]="form.companyPhone" name="companyPhone"></label><label class="settings-field"><span>E-posta</span><input class="input" type="email" [(ngModel)]="form.companyEmail" name="companyEmail"></label></div>
            <div class="settings-two-cols"><label class="settings-field"><span>Vergi / TC No</span><input class="input" [(ngModel)]="form.companyTaxId" name="companyTaxId"></label><label class="settings-field"><span>WhatsApp</span><input class="input" [(ngModel)]="form.whatsappNumber" name="whatsappNumber"></label></div>
          </section>
          </div>
        </div>
      }
    </form>
  `
})
export class AdminSettingsPage implements OnInit {
  form: any = {
    navbarColor: '#1e3a5f', navbarTextColor: '#ffffff',
    buttonColor: '#e56600', buttonTextColor: '#ffffff',
    bodyTextColor: '#101828', headingColor: '#101828',
    mutedTextColor: '#475467', priceColor: '#4c705e',
  };
  loading = true;
  saving = false;
  saved = false;
  error = '';
  readonly colorFields = [
    { key: 'navbarColor', label: 'Navbar zemini', help: 'Üst menünün arka planı', fallback: '#1e3a5f' },
    { key: 'navbarTextColor', label: 'Navbar yazısı', help: 'Menü bağlantıları ve ikonlar', fallback: '#ffffff' },
    { key: 'buttonColor', label: 'Buton ve marka', help: 'Ana butonlar ve marka vurguları', fallback: '#e56600' },
    { key: 'buttonTextColor', label: 'Buton yazısı', help: 'Ana butonların üzerindeki yazı', fallback: '#ffffff' },
    { key: 'bodyTextColor', label: 'Genel yazı', help: 'Paragraf ve ürün metinleri', fallback: '#101828' },
    { key: 'headingColor', label: 'Başlık yazısı', help: 'H1, H2 ve kart başlıkları', fallback: '#101828' },
    { key: 'mutedTextColor', label: 'Yardımcı yazı', help: 'Kategori ve açıklama metinleri', fallback: '#475467' },
    { key: 'priceColor', label: 'Fiyat ve vurgu', help: 'Ürün fiyatlarının rengi', fallback: '#4c705e' },
  ];
  constructor(private readonly api: ApiService, private readonly settings: SettingsService) {}

  ngOnInit() {
    // Genel görünüm ayarları uygulama açılırken zaten yüklenir. Admin isteği
    // gecikse bile formu kilitli ve boş bırakma.
    this.form = { ...this.form, ...this.settings.value() };
    this.normalizeSettings();
    this.loading = false;

    this.api.get('/settings').pipe(timeout(8000)).subscribe({
      next: (data: any) => {
        this.form = { ...this.form, ...data };
        this.normalizeSettings();
        this.loading = false;
      },
      error: () => {
        this.error = 'Gelişmiş ayarların bir bölümü alınamadı. Görünüm ve firma ayarlarıyla devam edebilirsiniz.';
        this.loading = false;
      }
    });
  }

  private normalizeSettings() {
    this.colorFields.forEach(field => this.form[field.key] ||= field.fallback);
  }

  async save() {
    this.saving = true;
    this.saved = false;
    this.error = '';
    try {
      const {
        navigationItems, shippingCarriers, defaultCarrier, shippingFee,
        freeShippingThreshold, shippingAccountCode, ...appearanceAndCompany
      } = this.form;
      const result: any = await firstValueFrom(this.api.put('/settings', appearanceAndCompany));
      this.form = { ...this.form, ...result };
      this.normalizeSettings();
      await this.settings.load();
      this.saved = true;
      setTimeout(() => this.saved = false, 2500);
    } catch (error: any) {
      this.error = error?.error?.message || 'Ayarlar kaydedilemedi.';
    } finally {
      this.saving = false;
    }
  }

  async uploadLogo(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const data = new FormData();
    data.append('logo', file);
    try {
      const result: any = await firstValueFrom(this.api.post('/settings/logo', data));
      this.form.siteLogo = result.siteLogo;
    } catch (error: any) {
      this.error = error?.error?.message || 'Logo yüklenemedi.';
    }
  }
}
