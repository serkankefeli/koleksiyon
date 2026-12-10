import { ChangeDetectorRef, Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { SettingsService } from '../core/settings.service';

const DEFAULT_NAVIGATION = [
  { id: 'products', label: 'Ürünler', url: '/urunler', active: true, newTab: false },
  { id: 'blog', label: 'Blog', url: '/blog', active: true, newTab: false },
  { id: 'order-lookup', label: 'Siparişimi Bul', url: '/siparis-sorgula', active: true, newTab: false },
];

const DEFAULT_CARRIERS = [
  { id: 'yurtici', name: 'Yurtiçi Kargo', trackingUrlTemplate: 'https://www.yurticikargo.com/tr/online-servisler/kargo-takibi?code={code}', accountCode: '', active: true },
  { id: 'aras', name: 'Aras Kargo', trackingUrlTemplate: 'https://www.araskargo.com.tr/kargo-takip?code={code}', accountCode: '', active: true },
  { id: 'dhl-ecommerce', name: 'DHL eCommerce', trackingUrlTemplate: 'https://kargotakip.dhlecommerce.com.tr/?takipNo={code}', accountCode: '', active: true },
  { id: 'surat', name: 'Sürat Kargo', trackingUrlTemplate: 'https://www.suratkargo.com.tr/KargoTakip/?kargotakipno={code}', accountCode: '', active: true },
  { id: 'ptt', name: 'PTT Kargo', trackingUrlTemplate: 'https://gonderitakip.ptt.gov.tr/Track/Detail?id={code}', accountCode: '', active: true },
  { id: 'ups', name: 'UPS Türkiye', trackingUrlTemplate: 'https://www.ups.com/track?loc=tr_TR&tracknum={code}', accountCode: '', active: true },
  { id: 'hepsijet', name: 'HepsiJET', trackingUrlTemplate: 'https://www.hepsijet.com/gonderi-takibi/{code}', accountCode: '', active: true },
  { id: 'kolay-gelsin', name: 'Kolay Gelsin', trackingUrlTemplate: 'https://kolaygelsin.com/gonderi-takip?trackingId={code}', accountCode: '', active: true },
  { id: 'trendyol-express', name: 'Trendyol Express', trackingUrlTemplate: 'https://kargotakip.trendyol.com/?orderNumber={code}', accountCode: '', active: true },
];

@Component({
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <form class="settings-page focused-settings-page" (ngSubmit)="save()">
      <div class="page-head">
        <div><span class="admin-eyebrow">MAĞAZA MENÜSÜ</span><h1>Navbar Yönetimi</h1><p class="muted">Üst menü bağlantılarını ekleyin, sıralayın ve görünürlüklerini yönetin.</p></div>
        <button class="btn" [disabled]="saving || loading">{{ saving ? 'Kaydediliyor...' : 'Navbarı Kaydet' }}</button>
      </div>
      @if (error) { <div class="alert danger">{{ error }}</div> }
      @if (saved) { <div class="alert success">Navbar ayarları mağazaya yansıtıldı.</div> }
      <section class="card settings-card focused-settings-card">
        <div class="navbar-settings-help">Hesap, favoriler ve sepet bağlantıları sistem tarafından korunur. En fazla 12 içerik bağlantısı ekleyebilirsiniz.</div>
        @if (loading) { <p class="muted">Navbar bağlantıları yükleniyor...</p> }
        @else {
          <div class="navbar-settings-list">
            @for (item of items; track item.id; let i = $index) {
              <article [class.inactive]="!item.active">
                <div class="navbar-item-heading">
                  <span><b class="navbar-order">{{ i + 1 }}</b><strong>{{ item.label || 'Yeni bağlantı' }}</strong></span>
                  <label class="settings-check compact"><input type="checkbox" [(ngModel)]="item.active" [name]="'navActive' + i"><span>{{ item.active ? 'Aktif' : 'Pasif' }}</span></label>
                </div>
                <div class="settings-two-cols">
                  <label class="settings-field"><span>Menü adı</span><input class="input" [(ngModel)]="item.label" [name]="'navLabel' + i" maxlength="40" placeholder="Örn. Ürünler"></label>
                  <label class="settings-field"><span>Bağlantı</span><input class="input" [(ngModel)]="item.url" [name]="'navUrl' + i" maxlength="300" placeholder="/urunler veya https://..."></label>
                </div>
                <div class="navbar-item-actions">
                  <label class="settings-check compact" [class.disabled]="!isExternal(item.url)"><input type="checkbox" [(ngModel)]="item.newTab" [name]="'navNewTab' + i" [disabled]="!isExternal(item.url)"><span>Yeni sekmede aç</span></label>
                  <span>
                    <button type="button" class="btn ghost sm" (click)="move(i, -1)" [disabled]="i === 0" aria-label="Yukarı taşı">↑</button>
                    <button type="button" class="btn ghost sm" (click)="move(i, 1)" [disabled]="i === items.length - 1" aria-label="Aşağı taşı">↓</button>
                    <button type="button" class="btn ghost sm danger-text" (click)="remove(i)">Kaldır</button>
                  </span>
                </div>
              </article>
            } @empty {
              <div class="navbar-settings-empty">İçerik bağlantısı bulunmuyor. Hesap ve sepet bağlantıları görünmeye devam eder.</div>
            }
          </div>
          <button type="button" class="btn secondary full" (click)="add()" [disabled]="items.length >= 12">+ Menü Bağlantısı Ekle</button>
        }
      </section>
    </form>
  `
})
export class AdminNavigationSettingsPage implements OnInit {
  items: any[] = [];
  loading = true;
  saving = false;
  saved = false;
  error = '';

  constructor(
    private readonly api: ApiService,
    private readonly settings: SettingsService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    try {
      const data: any = await firstValueFrom(this.api.get('/settings'));
      this.items = (Array.isArray(data.navigationItems) ? data.navigationItems : DEFAULT_NAVIGATION)
        .map((item: any, index: number) => ({ ...item, id: item.id || `nav-${Date.now()}-${index}` }));
    } catch (error: any) {
      this.error = error?.error?.message || 'Navbar ayarları yüklenemedi.';
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  add() {
    if (this.items.length >= 12) return;
    this.items.push({ id: `nav-${Date.now()}`, label: 'Yeni bağlantı', url: '/', active: true, newTab: false });
  }

  remove(index: number) { this.items.splice(index, 1); }

  move(index: number, direction: number) {
    const target = index + direction;
    if (target < 0 || target >= this.items.length) return;
    const [item] = this.items.splice(index, 1);
    this.items.splice(target, 0, item);
  }

  isExternal(url: string) { return /^https:\/\//i.test(String(url || '').trim()); }

  async save() {
    this.saving = true;
    this.saved = false;
    this.error = '';
    try {
      const result: any = await firstValueFrom(this.api.put('/settings', { navigationItems: this.items }));
      this.items = result.navigationItems || [];
      await this.settings.load();
      this.saved = true;
      setTimeout(() => this.saved = false, 2500);
    } catch (error: any) {
      this.error = error?.error?.message || 'Navbar ayarları kaydedilemedi.';
    } finally {
      this.saving = false;
      this.cdr.detectChanges();
    }
  }
}

@Component({
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <form class="settings-page focused-settings-page" (ngSubmit)="save()">
      <div class="page-head">
        <div><span class="admin-eyebrow">TESLİMAT YÖNETİMİ</span><h1>Kargo Ayarları</h1><p class="muted">Kargo ücretlerini, taşıyıcıları, takip adreslerini ve müşteri kodlarını yönetin.</p></div>
        <button class="btn" [disabled]="saving || loading">{{ saving ? 'Kaydediliyor...' : 'Kargo Ayarlarını Kaydet' }}</button>
      </div>
      @if (error) { <div class="alert danger">{{ error }}</div> }
      @if (saved) { <div class="alert success">Kargo ayarları başarıyla kaydedildi.</div> }
      @if (loading) { <div class="card settings-card"><p class="muted">Kargo ayarları yükleniyor...</p></div> }
      @else {
        <div class="shipping-settings-layout">
          <section class="card settings-card shipping-general-card">
            <div class="settings-card-heading"><span>🚚</span><div><h2>Genel Teslimat Ayarları</h2><p>Varsayılan taşıyıcı ve mağaza geneli ücretler.</p></div></div>
            <label class="settings-field"><span>Varsayılan kargo</span><select class="input" [(ngModel)]="form.defaultCarrier" name="defaultCarrier">@for (carrier of activeCarriers; track carrier.id) { <option [value]="carrier.id">{{ carrier.name }}</option> }</select></label>
            <div class="settings-two-cols"><label class="settings-field"><span>Kargo ücreti</span><input class="input" type="number" min="0" [(ngModel)]="form.shippingFee" name="shippingFee"></label><label class="settings-field"><span>Ücretsiz kargo sınırı</span><input class="input" type="number" min="0" [(ngModel)]="form.freeShippingThreshold" name="freeShippingThreshold"><small class="muted">0 bırakılırsa ücretsiz kargo uygulanmaz.</small></label></div>
            <p class="muted">Ürünlere tanımlanan ek kargo ücretleri bu genel ücrete adet başına eklenir.</p>
          </section>
          <section class="card settings-card shipping-carriers-card">
            <div class="settings-card-heading"><span>📦</span><div><h2>Kargo Firmaları</h2><p>Bir firmaya tıklayarak bağlantı ve anlaşma bilgilerini düzenleyin.</p></div></div>
            <div class="carrier-settings-list">
              @for (carrier of form.shippingCarriers; track carrier.id; let i = $index) {
                <article class="carrier-accordion" [class.inactive]="!carrier.active" [class.open]="openCarrierIndex === i">
                  <header><button type="button" class="carrier-accordion-summary" (click)="toggle(i)" [attr.aria-expanded]="openCarrierIndex === i">
                    <span class="carrier-identity"><strong>{{ carrier.name || 'Yeni kargo firması' }}</strong><small>{{ carrier.id || 'Sistem kodu henüz girilmedi' }}</small></span>
                    <span class="carrier-summary-meta">@if (carrier.id === form.defaultCarrier) { <span class="carrier-default-badge">Varsayılan</span> }<span [class]="'carrier-status-badge ' + (carrier.active ? 'active' : 'passive')"><i></i>{{ carrier.active ? 'Aktif' : 'Pasif' }}</span><span class="carrier-chevron" aria-hidden="true">⌄</span></span>
                  </button></header>
                  @if (openCarrierIndex === i) {
                    <div class="carrier-settings-body">
                      <label class="settings-check carrier-active-toggle"><input type="checkbox" [(ngModel)]="carrier.active" [name]="'carrierActive' + i"><span>Bu kargo firması aktif</span></label>
                      <div class="settings-two-cols"><label class="settings-field"><span>Firma adı</span><input class="input" [(ngModel)]="carrier.name" [name]="'carrierName' + i" maxlength="100"></label><label class="settings-field"><span>Sistem kodu</span><input class="input" [(ngModel)]="carrier.id" [name]="'carrierId' + i" maxlength="50" placeholder="ornek-kargo"></label></div>
                      <label class="settings-field"><span>Takip bağlantısı şablonu</span><input class="input" [(ngModel)]="carrier.trackingUrlTemplate" [name]="'carrierUrl' + i" placeholder="https://firma.com/takip?no={code}"><small>Takip numarasının geleceği yere <b>{{ '{code}' }}</b> yazın.</small></label>
                      <div class="carrier-settings-footer"><label class="settings-field"><span>Anlaşma / müşteri kodu</span><input class="input" [(ngModel)]="carrier.accountCode" [name]="'carrierAccount' + i"></label><button type="button" class="btn ghost sm danger-text" (click)="remove(i)" [disabled]="form.shippingCarriers.length === 1">Kaldır</button></div>
                    </div>
                  }
                </article>
              }
            </div>
            <button type="button" class="btn secondary full" (click)="add()">+ Yeni Kargo Firması Ekle</button>
          </section>
        </div>
      }
    </form>
  `
})
export class AdminShippingSettingsPage implements OnInit {
  form: any = { defaultCarrier: 'yurtici', shippingFee: 0, freeShippingThreshold: 0, shippingCarriers: [] };
  openCarrierIndex: number | null = null;
  loading = true;
  saving = false;
  saved = false;
  error = '';

  constructor(
    private readonly api: ApiService,
    private readonly settings: SettingsService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  get activeCarriers() {
    return (this.form.shippingCarriers || []).filter((carrier: any) => carrier.active && carrier.id && carrier.name);
  }

  async ngOnInit() {
    try {
      const data: any = await firstValueFrom(this.api.get('/settings'));
      this.form = {
        ...this.form,
        defaultCarrier: data.defaultCarrier === 'mng' ? 'dhl-ecommerce' : (data.defaultCarrier || 'yurtici'),
        shippingFee: data.shippingFee ?? 0,
        freeShippingThreshold: data.freeShippingThreshold ?? 0,
        shippingCarriers: Array.isArray(data.shippingCarriers) && data.shippingCarriers.length
          ? data.shippingCarriers.map((carrier: any) => ({ ...carrier, active: carrier.active !== false }))
          : DEFAULT_CARRIERS.map(carrier => ({ ...carrier })),
      };
      this.ensureDefaultCarrier();
    } catch (error: any) {
      this.error = error?.error?.message || 'Kargo ayarları yüklenemedi.';
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  toggle(index: number) { this.openCarrierIndex = this.openCarrierIndex === index ? null : index; }

  add() {
    this.form.shippingCarriers.push({ id: '', name: '', trackingUrlTemplate: '', accountCode: '', active: true });
    this.openCarrierIndex = this.form.shippingCarriers.length - 1;
  }

  remove(index: number) {
    const removed = this.form.shippingCarriers[index];
    this.form.shippingCarriers.splice(index, 1);
    if (this.openCarrierIndex === index) this.openCarrierIndex = null;
    else if (this.openCarrierIndex !== null && this.openCarrierIndex > index) this.openCarrierIndex -= 1;
    if (removed?.id === this.form.defaultCarrier) this.ensureDefaultCarrier();
  }

  private ensureDefaultCarrier() {
    if (!this.activeCarriers.some((carrier: any) => carrier.id === this.form.defaultCarrier)) {
      this.form.defaultCarrier = this.activeCarriers[0]?.id || '';
    }
  }

  async save() {
    this.saving = true;
    this.saved = false;
    this.error = '';
    this.ensureDefaultCarrier();
    try {
      const result: any = await firstValueFrom(this.api.put('/settings', {
        defaultCarrier: this.form.defaultCarrier,
        shippingFee: this.form.shippingFee,
        freeShippingThreshold: this.form.freeShippingThreshold,
        shippingCarriers: this.form.shippingCarriers,
      }));
      this.form.shippingCarriers = result.shippingCarriers || this.form.shippingCarriers;
      await this.settings.load();
      this.saved = true;
      setTimeout(() => this.saved = false, 2500);
    } catch (error: any) {
      this.error = error?.error?.message || 'Kargo ayarları kaydedilemedi.';
    } finally {
      this.saving = false;
      this.cdr.detectChanges();
    }
  }
}
