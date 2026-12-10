
import { ChangeDetectorRef, Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { IconComponent } from '../shared/icon.component';
import { ProductCardComponent } from '../shared/product-card.component';
import { RevealDirective } from '../shared/reveal.directive';

const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const localDate = (value: string | null) => value ? new Date(value).toISOString().slice(0, 16) : '';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="market-admin-heading">
      <div><span class="admin-eyebrow">VİTRİN VE İÇERİK YÖNETİMİ</span><h1>Pazar Yeri</h1><p>Slider, ilan panosu ve ürün vitrininizi tek ekrandan yönetin.</p></div>
      <div class="market-admin-actions">
        <a routerLink="/" target="_blank" class="btn secondary"><app-icon name="eye" [size]="17" /> Ana Sayfayı Gör</a>
        <button class="btn" type="button" (click)="save()" [disabled]="saving || loading"><app-icon name="save" [size]="17" /> {{ saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet' }}</button>
      </div>
    </div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    @if (success) { <div class="alert success market-alert">{{ success }}</div> }
    @if (loading) {
      <div class="market-loading"><span></span><p>Pazar Yeri hazırlanıyor...</p></div>
    } @else {
      <section class="card market-admin-general">
        <div class="market-section-copy"><span class="market-icon brand"><app-icon name="grid" /></span><div><h2>Genel Yayın Ayarları</h2><p>Sayfanın başlığını ve mağazada görünürlüğünü belirleyin.</p></div></div>
        <label class="market-switch"><input type="checkbox" [(ngModel)]="config.enabled"><span></span><b>{{ config.enabled ? 'Sayfa yayında' : 'Sayfa kapalı' }}</b></label>
        <div class="market-general-fields">
          <label><span>Sayfa başlığı</span><input class="input" [(ngModel)]="config.pageTitle" maxlength="100"></label>
          <label><span>Kısa açıklama</span><input class="input" [(ngModel)]="config.pageSubtitle" maxlength="300"></label>
        </div>
      </section>

      <div class="market-admin-grid">
        <section class="card market-builder">
          <header class="market-builder-head">
            <div class="market-section-copy"><span class="market-icon"><app-icon name="image" /></span><div><h2>Slider Yönetimi</h2><p>En fazla 10 tanıtım alanı ekleyebilirsiniz.</p></div></div>
            <div><label class="market-switch compact"><input type="checkbox" [(ngModel)]="config.sliderEnabled"><span></span><b>Aktif</b></label><button class="btn sm" type="button" (click)="addSlide()"><app-icon name="plus" [size]="15" /> Slider Ekle</button></div>
          </header>
          <div class="market-slider-options">
            <label class="market-switch compact"><input type="checkbox" [(ngModel)]="config.autoPlay"><span></span><b>Otomatik geçiş</b></label>
            <label><span>Geçiş süresi</span><select class="input" [(ngModel)]="config.slideInterval"><option [ngValue]="3000">3 saniye</option><option [ngValue]="5000">5 saniye</option><option [ngValue]="8000">8 saniye</option><option [ngValue]="12000">12 saniye</option></select></label>
          </div>
          <div class="market-editor-list">
            @for (slide of config.slides; track slide.id; let i = $index) {
              <article class="market-editor-card" [class.inactive]="!slide.active">
                <div class="market-editor-number">{{ i + 1 }}</div>
                <div class="market-slide-media" [style.background-image]="slide.imageUrl ? 'url(' + slide.imageUrl + ')' : ''">
                  @if (!slide.imageUrl) { <span><app-icon name="image" [size]="26" />Görsel ekleyin</span> }
                  <label class="market-upload-button">{{ uploadingId === slide.id ? 'Yükleniyor...' : 'Görsel Yükle' }}<input type="file" accept="image/jpeg,image/png,image/webp" (change)="uploadImage($event, slide)" [disabled]="uploadingId === slide.id"></label>
                </div>
                <div class="market-editor-fields">
                  <label><span>Başlık</span><input class="input" [(ngModel)]="slide.title" maxlength="100" placeholder="Kampanya başlığı"></label>
                  <label><span>Alt açıklama</span><textarea class="input" [(ngModel)]="slide.subtitle" maxlength="250" rows="2" placeholder="Kısa ve dikkat çekici bir açıklama"></textarea></label>
                  <div class="market-field-row"><label><span>Buton metni</span><input class="input" [(ngModel)]="slide.buttonText" maxlength="40" placeholder="İncele"></label><label><span>Buton bağlantısı</span><input class="input" [(ngModel)]="slide.buttonLink" maxlength="500" placeholder="/urunler"></label></div>
                </div>
                <footer>
                  <label class="market-switch compact"><input type="checkbox" [(ngModel)]="slide.active"><span></span><b>{{ slide.active ? 'Yayında' : 'Taslak' }}</b></label>
                  <div><button type="button" (click)="move(config.slides, i, -1)" [disabled]="i === 0" title="Yukarı taşı"><app-icon name="arrow-up" [size]="16" /></button><button type="button" (click)="move(config.slides, i, 1)" [disabled]="i === config.slides.length - 1" title="Aşağı taşı"><app-icon name="arrow-down" [size]="16" /></button><button type="button" class="danger" (click)="remove(config.slides, i)" title="Sil"><app-icon name="trash" [size]="16" /></button></div>
                </footer>
              </article>
            } @empty { <div class="market-empty"><app-icon name="image" [size]="32" /><h3>Henüz slider yok</h3><p>İlk tanıtım alanınızı ekleyerek başlayın.</p><button class="btn secondary sm" (click)="addSlide()">Slider Ekle</button></div> }
          </div>
        </section>

        <aside class="card market-live-preview">
          <header><span>CANLI ÖNİZLEME</span><b>{{ config.sliderEnabled ? 'Slider açık' : 'Slider kapalı' }}</b></header>
          @if (config.slides.length) {
            <div class="market-preview-slide" [style.background-image]="config.slides[previewIndex]?.imageUrl ? 'linear-gradient(90deg, rgba(16,24,40,.84), rgba(16,24,40,.22)), url(' + config.slides[previewIndex].imageUrl + ')' : ''">
              <div><span>KOLEKSİYON SEÇKİSİ</span><h3>{{ config.slides[previewIndex]?.title || 'Slider başlığı' }}</h3><p>{{ config.slides[previewIndex]?.subtitle || 'Slider açıklaması burada görünecek.' }}</p>@if (config.slides[previewIndex]?.buttonText) { <button>{{ config.slides[previewIndex].buttonText }}</button> }</div>
            </div>
            <div class="market-preview-dots">@for (slide of config.slides; track slide.id; let i = $index) { <button [class.active]="i === previewIndex" (click)="previewIndex=i"></button> }</div>
          } @else { <div class="market-preview-placeholder"><app-icon name="image" [size]="32" /><span>Slider önizlemesi</span></div> }
        </aside>
      </div>

      <section class="card market-builder market-announcement-builder">
        <header class="market-builder-head">
          <div class="market-section-copy"><span class="market-icon warning"><app-icon name="megaphone" /></span><div><h2>İlan Panosu</h2><p>Kampanya, bilgilendirme ve zamanlanmış duyurular yayınlayın.</p></div></div>
          <div><label class="market-switch compact"><input type="checkbox" [(ngModel)]="config.announcementBoardEnabled"><span></span><b>Aktif</b></label><button class="btn sm" type="button" (click)="addAnnouncement()"><app-icon name="plus" [size]="15" /> İlan Ekle</button></div>
        </header>
        <label class="market-board-title"><span>Panonun başlığı</span><input class="input" [(ngModel)]="config.announcementTitle" maxlength="100"></label>
        <div class="market-announcement-grid">
          @for (item of config.announcements; track item.id; let i = $index) {
            <article class="market-announcement-card" [class]="item.type" [class.inactive]="!item.active">
              <header><select [(ngModel)]="item.type"><option value="info">Bilgilendirme</option><option value="campaign">Kampanya</option><option value="warning">Önemli</option><option value="success">Duyuru</option></select><label class="market-switch compact"><input type="checkbox" [(ngModel)]="item.active"><span></span><b>{{ item.active ? 'Yayında' : 'Taslak' }}</b></label></header>
              <label><span>İlan başlığı</span><input class="input" [(ngModel)]="item.title" maxlength="120"></label>
              <label><span>İlan metni</span><textarea class="input" [(ngModel)]="item.content" maxlength="600" rows="3"></textarea></label>
              <div class="market-field-row"><label><span>Başlangıç</span><input type="datetime-local" class="input" [(ngModel)]="item.startsAt"></label><label><span>Bitiş</span><input type="datetime-local" class="input" [(ngModel)]="item.endsAt"></label></div>
              <div class="market-field-row"><label><span>Bağlantı metni</span><input class="input" [(ngModel)]="item.linkText" placeholder="Detayları gör"></label><label><span>Bağlantı</span><input class="input" [(ngModel)]="item.linkUrl" placeholder="/urunler"></label></div>
              <footer><button type="button" (click)="move(config.announcements, i, -1)" [disabled]="i === 0"><app-icon name="arrow-up" [size]="16" /></button><button type="button" (click)="move(config.announcements, i, 1)" [disabled]="i === config.announcements.length - 1"><app-icon name="arrow-down" [size]="16" /></button><button type="button" class="danger" (click)="remove(config.announcements, i)"><app-icon name="trash" [size]="16" /> Sil</button></footer>
            </article>
          } @empty { <div class="market-empty"><app-icon name="megaphone" [size]="32" /><h3>İlan panosu boş</h3><p>Duyuru veya kampanya ekleyebilirsiniz.</p></div> }
        </div>
      </section>

      <section class="card market-builder market-showcase-builder">
        <header class="market-builder-head">
          <div class="market-section-copy"><span class="market-icon success"><app-icon name="package" /></span><div><h2>Ürün Vitrini</h2><p>Pazar Yeri'nde öne çıkarılacak ürünleri seçin.</p></div></div>
          <label class="market-switch compact"><input type="checkbox" [(ngModel)]="config.showcaseEnabled"><span></span><b>Aktif</b></label>
        </header>
        <div class="market-showcase-toolbar"><label><span>Vitrin başlığı</span><input class="input" [(ngModel)]="config.showcaseTitle" maxlength="100"></label><label><span>Ürün ara</span><div class="market-product-search"><app-icon name="search" [size]="17" /><input [(ngModel)]="productSearch" placeholder="Ürün veya kategori ara"></div></label><b>{{ config.featuredProductIds.length }} ürün seçili</b></div>
        <div class="market-product-picker">
          @for (product of filteredProducts; track product.id) {
            <label [class.selected]="isSelected(product.id)">
              <input type="checkbox" [checked]="isSelected(product.id)" (change)="toggleProduct(product.id)">
              <span class="market-product-thumb">@if (productImage(product)) { <img [src]="productImage(product)" [alt]="product.name"> } @else { <app-icon name="package" /> }</span>
              <span><strong>{{ product.name }}</strong><small>{{ product.categoryName || 'Kategorisiz' }}</small></span>
              <i><app-icon name="check" [size]="15" /></i>
            </label>
          } @empty { <div class="market-empty"><p>Aramanızla eşleşen ürün bulunamadı.</p></div> }
        </div>
      </section>
    }
  `
})
export class AdminMarketplacePage implements OnInit {
  config: any = { slides: [], announcements: [], featuredProductIds: [] };
  products: any[] = [];
  productSearch = '';
  loading = true;
  saving = false;
  error = '';
  success = '';
  uploadingId = '';
  previewIndex = 0;

  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  async ngOnInit() {
    try {
      const [config, products] = await Promise.all([firstValueFrom(this.api.get('/marketplace/admin')), firstValueFrom(this.api.get<any[]>('/products'))]);
      this.config = config;
      this.config.slides ||= [];
      this.config.announcements = (this.config.announcements || []).map((item: any) => ({ ...item, startsAt: localDate(item.startsAt), endsAt: localDate(item.endsAt) }));
      this.config.featuredProductIds ||= [];
      this.products = products;
    } catch (error: any) { this.error = error?.error?.message || 'Pazar Yeri ayarları yüklenemedi.'; }
    finally { this.loading = false; this.cdr.detectChanges(); }
  }
  get filteredProducts() {
    const term = this.productSearch.trim().toLocaleLowerCase('tr-TR');
    return this.products.filter(item => !term || `${item.name} ${item.categoryName || ''}`.toLocaleLowerCase('tr-TR').includes(term));
  }
  addSlide() {
    if (this.config.slides.length >= 10) return;
    this.config.slides.push({ id: uid(), title: '', subtitle: '', imageUrl: '', buttonText: 'İncele', buttonLink: '/urunler', active: true, sortOrder: this.config.slides.length });
    this.previewIndex = this.config.slides.length - 1;
  }
  addAnnouncement() {
    if (this.config.announcements.length >= 20) return;
    this.config.announcements.push({ id: uid(), title: '', content: '', type: 'info', linkText: '', linkUrl: '', startsAt: '', endsAt: '', active: true, sortOrder: this.config.announcements.length });
  }
  move(items: any[], index: number, direction: number) {
    const next = index + direction;
    if (next < 0 || next >= items.length) return;
    [items[index], items[next]] = [items[next], items[index]];
    items.forEach((item, order) => item.sortOrder = order);
    this.previewIndex = Math.min(this.previewIndex, Math.max(items.length - 1, 0));
  }
  remove(items: any[], index: number) {
    items.splice(index, 1); items.forEach((item, order) => item.sortOrder = order);
    this.previewIndex = Math.min(this.previewIndex, Math.max(items.length - 1, 0));
  }
  async uploadImage(event: Event, slide: any) {
    const input = event.target as HTMLInputElement; const file = input.files?.[0]; if (!file) return;
    this.error = ''; this.uploadingId = slide.id;
    const form = new FormData(); form.append('image', file);
    try { const result: any = await firstValueFrom(this.api.post('/marketplace/admin/media', form)); slide.imageUrl = result.url; }
    catch (error: any) { this.error = error?.error?.message || 'Görsel yüklenemedi.'; }
    finally { this.uploadingId = ''; input.value = ''; this.cdr.detectChanges(); }
  }
  isSelected(id: string) { return this.config.featuredProductIds.includes(id); }
  toggleProduct(id: string) {
    if (this.isSelected(id)) this.config.featuredProductIds = this.config.featuredProductIds.filter((item: string) => item !== id);
    else if (this.config.featuredProductIds.length < 24) this.config.featuredProductIds = [...this.config.featuredProductIds, id];
  }
  productImage(product: any) { return (product.images || []).find((item: any) => item.isPrimary && item.mediaType !== 'video')?.url || (product.images || []).find((item: any) => item.mediaType !== 'video')?.url; }
  async save() {
    this.error = ''; this.success = ''; this.saving = true;
    try {
      this.config.slides.forEach((item: any, index: number) => item.sortOrder = index);
      this.config.announcements.forEach((item: any, index: number) => item.sortOrder = index);
      this.config = await firstValueFrom(this.api.put('/marketplace/admin', this.config));
      this.config.announcements = (this.config.announcements || []).map((item: any) => ({ ...item, startsAt: localDate(item.startsAt), endsAt: localDate(item.endsAt) }));
      this.success = 'Pazar Yeri ayarları kaydedildi ve mağazaya yansıtıldı.';
    } catch (error: any) { this.error = error?.error?.message || 'Ayarlar kaydedilemedi.'; }
    finally { this.saving = false; this.cdr.detectChanges(); }
  }
}

@Component({
  standalone: true,
  imports: [RouterLink, ProductCardComponent, IconComponent, RevealDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (loading) {
      <div class="market-store-loading"><span></span><p>Pazar Yeri hazırlanıyor...</p></div>
    } @else if (error || !config.enabled) {
      <section class="card market-store-empty"><app-icon name="grid" [size]="36" /><h1>Pazar Yeri şu anda kapalı</h1><p>{{ error || 'Yeni seçkiler hazırlanıyor. Lütfen daha sonra tekrar ziyaret edin.' }}</p><a routerLink="/urunler" class="btn">Ürünlere Git</a></section>
    } @else {
      @if (config.sliderEnabled && config.slides.length) {
        <section class="market-store-slider gallery-hero" (touchstart)="touchStartX = $event.changedTouches[0].clientX" (touchend)="swipe($event)">
          @for (slide of config.slides; track slide.id; let i = $index) {
            <article [class.active]="i === activeSlide" [class.leaving]="i === previousSlideIndex">
              @if (slideImage(slide, i); as image) { <div class="gallery-hero-image" [style.background-image]="'url(' + image + ')'"></div> }
              <div class="gallery-hero-shade"></div>
              <div class="gallery-hero-copy"><span>ÖZEL SEÇKİ</span><h2>{{ slide.title }}</h2><p>{{ slide.subtitle }}</p>@if (slide.buttonText && slide.buttonLink) { <a [href]="slide.buttonLink" class="btn">{{ slide.buttonText }} <app-icon name="chevron-right" [size]="16" /></a> }</div>
              @if (!slide.imageUrl && slideProduct(i); as product) {
                <a class="gallery-hero-label" [routerLink]="['/urun', product.slug]"><small>{{ product.categoryName }}</small><b>{{ product.name }}</b></a>
              }
            </article>
          }
          @if (config.autoPlay && config.slides.length > 1) { <div class="gallery-hero-progress"><i [style.animation-duration.ms]="config.slideInterval || 5000" [class.run]="progressRun"></i></div> }
          @if (config.slides.length > 1) {
            <button class="market-slider-arrow prev" (click)="previousSlide()" aria-label="Önceki slider"><app-icon name="chevron-left" /></button>
            <button class="market-slider-arrow next" (click)="nextSlide()" aria-label="Sonraki slider"><app-icon name="chevron-right" /></button>
            <div class="market-store-dots">@for (slide of config.slides; track slide.id; let i = $index) { <button [class.active]="i === activeSlide" (click)="setSlide(i)" [attr.aria-label]="(i + 1) + '. slider'"></button> }</div>
          }
        </section>
      }
      <section class="market-store-section">
        <div class="market-store-section-head" appReveal><div><span>KOLEKSİYONLAR</span><h2>Ne arıyorsunuz?</h2></div></div>
        <div class="collection-tiles">
          @for (group of collections; track group.slug) {
            <a class="collection-tile" [class]="'collection-tile ' + group.slug" routerLink="/urunler" [queryParams]="{ category: group.slug }" appReveal>
              <small>{{ group.eyebrow }}</small>
              <h3>{{ group.title }}</h3>
              <p>{{ group.text }}</p>
              <span class="tile-link">Koleksiyonu gör →</span>
            </a>
          }
        </div>
      </section>
      @if (config.announcementBoardEnabled && config.announcements.length) {
        <section class="market-store-section">
          <div class="market-store-section-head" appReveal><div><span>GÜNCEL</span><h2>{{ config.announcementTitle }}</h2></div><p>Kampanyalar ve koleksiyondan son haberler</p></div>
          <div class="market-store-announcements">
            @for (item of config.announcements; track item.id) {
              <article [class]="item.type" appReveal><span class="market-announcement-icon"><app-icon [name]="item.type === 'campaign' ? 'ticket' : item.type === 'warning' ? 'megaphone' : 'message'" /></span><div><small>{{ announcementLabel(item.type) }}</small><h3>{{ item.title }}</h3><p>{{ item.content }}</p>@if (item.linkText && item.linkUrl) { <a [href]="item.linkUrl">{{ item.linkText }} <app-icon name="chevron-right" [size]="14" /></a> }</div></article>
            }
          </div>
        </section>
      }
      @if (config.showcaseEnabled) {
        <section class="market-store-section">
          <div class="market-store-section-head" appReveal><div><span>VİTRİN</span><h2>{{ config.showcaseTitle }}</h2></div><a routerLink="/urunler">Tüm ürünleri gör <app-icon name="chevron-right" [size]="15" /></a></div>
          @if (featuredProducts.length) { <div class="grid products">@for (product of featuredProducts; track product.id) { <app-product-card [product]="product" /> }</div> }
          @else { <div class="card market-store-product-empty"><app-icon name="package" [size]="28" /><p>Vitrine henüz ürün seçilmedi.</p></div> }
        </section>
      }
    }
  `
})
export class MarketplacePage implements OnInit, OnDestroy {
  config: any = { slides: [], announcements: [], featuredProductIds: [] };
  featuredProducts: any[] = []; activeSlide = 0; previousSlideIndex = -1; progressRun = true; touchStartX = 0; loading = true; error = '';
  // Görseli olmayan slaytlar, vitrindeki eserlerin fotoğraflarıyla bir sergi duvarı gibi dolar.
  private artworks: any[] = [];
  collections = [
    { slug: 'tesbih', eyebrow: 'El işçiliği', title: 'Tesbih', text: 'Kehribar, oltu ve doğal taş tesbihler; imame ve aksesuarlar.' },
    { slug: 'tablo', eyebrow: 'Özgün eser', title: 'Tablo', text: 'Yağlıboya, akrilik ve suluboya tablolar, sınırlı baskılar.' },
    { slug: 'hobi', eyebrow: 'Kendin yap', title: 'Hobi Ürünleri', text: 'Boyama setleri ve hobi malzemeleriyle yeni bir uğraş.' },
  ];
  private timer?: ReturnType<typeof setInterval>;
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  async ngOnInit() {
    try {
      const [config, catalog, categories]: any[] = await Promise.all([firstValueFrom(this.api.get('/marketplace/public')), firstValueFrom(this.api.get('/catalog/products', { pageSize: 100 })), firstValueFrom(this.api.get('/categories')).catch(() => [])]);
      this.config = config;
      // Koleksiyon kutuları admin panelindeki ana kategori sırasıyla gösterilir.
      const position = new Map<string, number>((categories || []).filter((item: any) => !item.parentId).map((item: any, index: number) => [item.slug, index]));
      this.collections = [...this.collections].sort((a, b) => (position.get(a.slug) ?? 99) - (position.get(b.slug) ?? 99));
      const byId = new Map((catalog.products || []).map((product: any) => [product.id, product]));
      this.featuredProducts = (config.featuredProductIds || []).map((id: string) => byId.get(id)).filter(Boolean);
      const withImage = (product: any) => !!this.coverImage(product);
      // Önce tablolar (sergi duvarı), sonra vitrindeki ve diğer görselli ürünler.
      const isPainting = (product: any) => /tablo/i.test(`${product.categorySlug || ''} ${product.categoryName || ''}`);
      const candidates = [...this.featuredProducts, ...(catalog.products || []).filter((product: any) => !this.featuredProducts.includes(product))].filter(withImage);
      this.artworks = [...candidates.filter(isPainting), ...candidates.filter(product => !isPainting(product))];
      this.startTimer();
    } catch (error: any) { this.error = error?.error?.message || 'Pazar Yeri içeriği yüklenemedi.'; }
    finally { this.loading = false; this.cdr.detectChanges(); }
  }
  ngOnDestroy() { if (this.timer) clearInterval(this.timer); }
  nextSlide() { this.goTo(this.activeSlide + 1); }
  previousSlide() { this.goTo(this.activeSlide - 1); this.startTimer(); }
  setSlide(index: number) { this.goTo(index); this.startTimer(); }
  swipe(event: TouchEvent) {
    const distance = event.changedTouches[0].clientX - this.touchStartX;
    if (Math.abs(distance) > 50) { distance < 0 ? this.goTo(this.activeSlide + 1) : this.goTo(this.activeSlide - 1); this.startTimer(); }
  }
  private goTo(index: number) {
    const count = this.config.slides.length;
    const next = (index + count) % count;
    if (next === this.activeSlide) return;
    this.previousSlideIndex = this.activeSlide;
    this.activeSlide = next;
    // İlerleme çizgisini baştan başlat
    this.progressRun = false; this.cdr.detectChanges(); requestAnimationFrame(() => { this.progressRun = true; this.cdr.detectChanges(); });
  }
  slideProduct(index: number) { return this.artworks.length ? this.artworks[index % this.artworks.length] : null; }
  slideImage(slide: any, index: number) { return slide.imageUrl || this.coverImage(this.slideProduct(index)); }
  private coverImage(product: any) {
    const images = (product?.images || []).filter((media: any) => media.mediaType !== 'video');
    return (images.find((image: any) => image.isPrimary) || images[0])?.url || '';
  }
  announcementLabel(type: string) { return ({ campaign: 'KAMPANYA', warning: 'ÖNEMLİ', success: 'DUYURU', info: 'BİLGİLENDİRME' } as any)[type] || 'DUYURU'; }
  private startTimer() {
    if (this.timer) clearInterval(this.timer);
    if (this.config.autoPlay && this.config.slides?.length > 1) this.timer = setInterval(() => { this.nextSlide(); this.cdr.detectChanges(); }, this.config.slideInterval || 5000);
  }
}
