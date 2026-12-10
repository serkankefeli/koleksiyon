import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { IconComponent } from '../shared/icon.component';

const money = (value: any) => `₺${Number(value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}`;
const paymentLabels: Record<string, string> = {
  pending: 'Ödeme Bekliyor', paid: 'Ödendi', failed: 'Başarısız',
  expired: 'Süresi Doldu', refunded: 'İade Edildi',
};
const fulfillmentLabels: Record<string, string> = {
  processing: 'Hazırlanıyor', shipped: 'Kargoya Verildi',
  delivered: 'Teslim Edildi', cancelled: 'İptal Edildi',
};

@Component({
  standalone: true,
  imports: [FormsModule, DatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="admin-page-heading"><div><h1>Siparişler</h1><p>Sipariş durumlarını, teslimatı ve müşteriye gösterilecek bilgileri yönetin.</p></div><button class="btn secondary" (click)="load()">Yenile</button></div>
    <div class="order-admin-toolbar">
      <div class="review-search"><app-icon name="search" [size]="17" /><input [(ngModel)]="search" (keyup.enter)="load()" placeholder="Sipariş no, müşteri veya e-posta ara"><button (click)="load()">Ara</button></div>
      <select class="input" [(ngModel)]="paymentStatus" (ngModelChange)="load()"><option value="">Tüm ödeme durumları</option>@for (item of paymentOptions; track item[0]) { <option [value]="item[0]">{{ item[1] }}</option> }</select>
      <select class="input" [(ngModel)]="fulfillmentStatus" (ngModelChange)="load()"><option value="">Tüm sipariş durumları</option>@for (item of fulfillmentOptions; track item[0]) { <option [value]="item[0]">{{ item[1] }}</option> }</select>
    </div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    <div class="card order-admin-list">
      @for (order of orders; track order.id) {
        <article [class.open]="expandedId === order.id">
          <button class="order-admin-summary" (click)="toggle(order)">
            <span class="order-number"><strong>{{ order.orderNumber }}</strong><small>{{ order.createdAt | date:'dd.MM.yyyy HH:mm' }}</small></span>
            <span class="order-customer"><strong>{{ order.customerName }}</strong><small>{{ order.customerEmail }}</small></span>
            <strong class="order-total">{{ money(order.total) }}</strong>
            <span [class]="'badge ' + paymentBadge(order.paymentStatus)">{{ paymentLabels[order.paymentStatus] || order.paymentStatus }}</span>
            <span [class]="'badge ' + fulfillmentBadge(order.fulfillmentStatus)">{{ fulfillmentLabels[order.fulfillmentStatus] || order.fulfillmentStatus }}</span>
            <app-icon [name]="expandedId === order.id ? 'chevron-up' : 'chevron-down'" [size]="17" />
          </button>
          @if (expandedId === order.id && detail) {
            <div class="order-admin-detail">
              <div class="order-detail-grid">
                <section><h3>Müşteri ve Teslimat</h3><p><b>{{ detail.customerName }}</b><br>{{ detail.customerPhone }} · {{ detail.customerEmail }}</p><p>{{ detail.shippingAddress }}<br>{{ detail.shippingDistrict }} / {{ detail.shippingCity }}</p></section>
                <section><h3>Sipariş Durumu</h3>
                  <select class="input" [(ngModel)]="detail.fulfillmentStatus" [disabled]="detail.paymentStatus === 'refunded'">
                    <option value="processing">Hazırlanıyor</option><option value="cancelled" [disabled]="detail.paymentStatus === 'paid'">İptal Edildi</option>
                    @if (detail.fulfillmentStatus === 'shipped') { <option value="shipped">Kargoya Verildi</option> }
                    @if (detail.fulfillmentStatus === 'delivered') { <option value="delivered">Teslim Edildi</option> }
                  </select>
                  <textarea class="input" [(ngModel)]="detail.note" rows="3" placeholder="Müşteriye gösterilmeyen operasyon notu"></textarea>
                  <button class="btn sm" (click)="saveOrderStatus()" [disabled]="saving">Durumu Kaydet</button>
                </section>
              </div>
              <section class="order-shipping-box">
                <div><h3>Kargo ve Müşteri Bildirimi</h3><p>Kargo kaydı oluşturulduğunda müşteri hesabında “Kargoya Verildi” görünür; e-posta/SMS ayarları açıksa bildirim gönderilir.</p></div>
                <div class="order-shipping-fields">
                  <select class="input" [(ngModel)]="shipment.carrier">@for (carrier of carriers; track carrier.id) { <option [value]="carrier.id">{{ carrier.name }}</option> }</select>
                  <input class="input" [(ngModel)]="shipment.trackingNumber" placeholder="Takip numarası">
                  <select class="input" [(ngModel)]="shipment.status"><option value="in_transit">Kargoya Verildi</option><option value="out_for_delivery">Dağıtıma Çıktı</option><option value="delivered">Teslim Edildi</option></select>
                  <button class="btn" (click)="saveShipment()" [disabled]="saving || detail.paymentStatus !== 'paid'">Kargoyu Kaydet</button>
                </div>
                @if (detail.paymentStatus !== 'paid') { <small class="danger">Kargo kaydı için sipariş ödemesinin tamamlanmış olması gerekir.</small> }
              </section>
              <div class="order-item-list">@for (item of detail.items || []; track item.id) { <div><span><b>{{ item.productName }}</b><small>{{ item.variantLabel }} · {{ item.quantity }} adet</small></span><strong>{{ money(item.lineTotal) }}</strong></div> }</div>
            </div>
          }
        </article>
      } @empty { <p class="ops-empty muted">Sipariş bulunamadı.</p> }
    </div>
  `
})
export class AdminOrdersPage implements OnInit {
  orders: any[] = []; detail: any; expandedId = ''; search = ''; paymentStatus = ''; fulfillmentStatus = '';
  carriers: any[] = [];
  shipment: any = { carrier: 'yurtici', trackingNumber: '', status: 'in_transit' };
  saving = false; error = '';
  readonly money = money; readonly paymentLabels = paymentLabels; readonly fulfillmentLabels = fulfillmentLabels;
  readonly paymentOptions = Object.entries(paymentLabels); readonly fulfillmentOptions = Object.entries(fulfillmentLabels);
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  async ngOnInit() {
    try {
      this.carriers = await firstValueFrom(this.api.get<any[]>('/shipping/carriers'));
      const preferred = this.carriers[0]?.id;
      if (preferred) this.shipment.carrier = preferred;
    } catch {}
    this.load();
  }
  async load() {
    try {
      const data: any = await firstValueFrom(this.api.get('/orders', { search: this.search, paymentStatus: this.paymentStatus, fulfillmentStatus: this.fulfillmentStatus, pageSize: 100 }));
      this.orders = data.orders || [];
    } catch (error: any) { this.error = error?.error?.message || 'Siparişler yüklenemedi.'; }
    finally { this.cdr.detectChanges(); }
  }
  async toggle(order: any) {
    if (this.expandedId === order.id) { this.expandedId = ''; this.detail = null; return; }
    this.expandedId = order.id; this.error = '';
    try {
      this.detail = await firstValueFrom(this.api.get(`/orders/${order.id}`));
      const carrier = this.detail.carrier === 'mng' ? 'dhl-ecommerce' : this.detail.carrier;
      this.shipment = { carrier: carrier || this.carriers[0]?.id || 'yurtici', trackingNumber: this.detail.trackingNumber || '', status: this.detail.shipmentStatus === 'delivered' ? 'delivered' : 'in_transit' };
    } catch (error: any) { this.error = error?.error?.message || 'Sipariş detayı yüklenemedi.'; }
    finally { this.cdr.detectChanges(); }
  }
  async saveOrderStatus() {
    this.saving = true; this.error = '';
    try { await firstValueFrom(this.api.put(`/orders/${this.detail.id}`, { fulfillmentStatus: this.detail.fulfillmentStatus, note: this.detail.note || '' })); await this.reloadDetail(); }
    catch (error: any) { this.error = error?.error?.message || 'Sipariş durumu kaydedilemedi.'; }
    finally { this.saving = false; this.cdr.detectChanges(); }
  }
  async saveShipment() {
    this.saving = true; this.error = '';
    try {
      await firstValueFrom(this.api.put(`/shipping/orders/${this.detail.id}`, this.shipment));
      await this.reloadDetail();
    } catch (error: any) { this.error = error?.error?.message || 'Kargo bilgisi kaydedilemedi.'; }
    finally { this.saving = false; this.cdr.detectChanges(); }
  }
  private async reloadDetail() { const id = this.detail.id; await this.load(); this.detail = await firstValueFrom(this.api.get(`/orders/${id}`)); }
  paymentBadge(value: string) { return value === 'paid' ? 'success' : value === 'failed' || value === 'expired' ? 'danger' : 'warning'; }
  fulfillmentBadge(value: string) { return value === 'delivered' ? 'success' : value === 'cancelled' ? 'danger' : 'info'; }
}

const returnLabels: Record<string, string> = {
  pending: 'İnceleme Bekliyor',
  approved: 'İade Onaylandı',
  rejected: 'Reddedildi',
  completed: 'İade Tamamlandı',
};

@Component({
  standalone: true,
  imports: [FormsModule, DatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="return-admin-heading">
      <div><span class="admin-eyebrow">SATIŞ SONRASI YÖNETİMİ</span><h1>İade Talepleri</h1><p>Müşteri taleplerini inceleyin, karar verin ve ödeme iadesini güvenle tamamlayın.</p></div>
      <button type="button" class="btn secondary" (click)="load()" [disabled]="loading"><app-icon name="refresh" [size]="16" /> Yenile</button>
    </div>
    @if (error) { <div class="alert danger return-alert">{{ error }}</div> }
    @if (success) { <div class="alert success return-alert">{{ success }}</div> }

    <div class="return-summary-grid">
      <button type="button" (click)="status=''" [class.active]="!status"><span class="return-summary-icon all"><app-icon name="package" /></span><span><strong>{{ items.length }}</strong><small>Toplam talep</small></span></button>
      <button type="button" (click)="status='pending'" [class.active]="status==='pending'"><span class="return-summary-icon pending"><app-icon name="message" /></span><span><strong>{{ count('pending') }}</strong><small>İnceleme bekliyor</small></span></button>
      <button type="button" (click)="status='approved'" [class.active]="status==='approved'"><span class="return-summary-icon approved"><app-icon name="check" /></span><span><strong>{{ count('approved') }}</strong><small>Onaylanan</small></span></button>
      <button type="button" (click)="status='completed'" [class.active]="status==='completed'"><span class="return-summary-icon completed"><app-icon name="credit-card" /></span><span><strong>{{ count('completed') }}</strong><small>Tamamlanan</small></span></button>
    </div>

    <section class="card return-toolbar">
      <div><app-icon name="search" [size]="17" /><input [(ngModel)]="search" placeholder="Talep, sipariş, müşteri veya neden ara"></div>
      <select class="input" [(ngModel)]="status"><option value="">Tüm durumlar</option>@for (option of returnStatuses; track option[0]) { <option [value]="option[0]">{{ option[1] }}</option> }</select>
    </section>
    <div class="return-result-head"><span><b>{{ filteredItems.length }}</b> talep gösteriliyor</span>@if (search || status) { <button type="button" (click)="search='';status=''">Filtreleri temizle</button> }</div>

    @if (loading) {
      <div class="return-loading"><span></span><p>İade talepleri yükleniyor...</p></div>
    } @else {
      <div class="return-request-list">
        @for (item of filteredItems; track item.id) {
          <article class="card return-request-card" [class.expanded]="expandedId === item.id">
            <button class="return-request-main" type="button" (click)="toggle(item)">
              <span [class]="'return-status-mark ' + item.status"><app-icon [name]="item.status === 'completed' ? 'credit-card' : item.status === 'approved' ? 'check' : item.status === 'rejected' ? 'x' : 'message'" [size]="18" /></span>
              <span class="return-request-id"><small>TALEP NO</small><strong>#{{ shortId(item.id) }}</strong><em>{{ item.createdAt | date:'dd.MM.yyyy HH:mm' }}</em></span>
              <span class="return-request-order"><small>SİPARİŞ</small><strong>{{ item.orderNumber }}</strong><em>{{ money(item.orderTotal) }}</em></span>
              <span class="return-request-customer"><small>MÜŞTERİ</small><strong>{{ item.customerName }}</strong><em>{{ item.customerEmail }}</em></span>
              <span class="return-request-reason"><small>İADE NEDENİ</small><strong>{{ item.reason }}</strong></span>
              <span [class]="'badge return-badge ' + item.status">{{ returnLabels[item.status] || item.status }}</span>
              <app-icon [name]="expandedId === item.id ? 'chevron-up' : 'chevron-down'" [size]="18" />
            </button>

            @if (expandedId === item.id) {
              <div class="return-detail">
                @if (detailLoading) { <div class="return-detail-loading">Talep detayı yükleniyor...</div> }
                @else if (detail) {
                  <div class="return-workflow">
                    @for (step of workflowSteps; track step.key; let i = $index) {
                      <div [class.done]="stepDone(step.key)" [class.current]="detail.status === step.key"><span>{{ stepDone(step.key) ? '✓' : i + 1 }}</span><small>{{ step.label }}</small></div>
                    }
                  </div>
                  <div class="return-detail-grid">
                    <section class="return-detail-panel">
                      <header><div><span>TALEP DETAYI</span><h3>Müşterinin açıklaması</h3></div></header>
                      <blockquote>{{ detail.reason }}</blockquote>
                      <div class="return-customer-info">
                        <div><small>Müşteri</small><strong>{{ detail.customerName }}</strong><span>{{ detail.customerEmail }} · {{ detail.customerPhone || 'Telefon yok' }}</span></div>
                        <div><small>Teslimat adresi</small><strong>{{ detail.shippingDistrict }} / {{ detail.shippingCity }}</strong><span>{{ detail.shippingAddress }}</span></div>
                      </div>
                    </section>
                    <section class="return-detail-panel">
                      <header><div><span>SİPARİŞ İÇERİĞİ</span><h3>{{ detail.orderNumber }}</h3></div><b>{{ money(detail.orderTotal) }}</b></header>
                      <div class="return-product-list">
                        @for (product of detail.items || []; track product.id) {
                          <div>@if (product.imageUrl) { <img [src]="product.imageUrl" [alt]="product.productName"> } @else { <span class="return-product-placeholder"><app-icon name="package" /></span> }<span><strong>{{ product.productName }}</strong><small>{{ product.variantLabel || 'Standart' }} · {{ product.quantity }} adet</small></span><b>{{ money(product.lineTotal) }}</b></div>
                        }
                      </div>
                      <div class="return-payment-state"><span>Ödeme: <b>{{ paymentLabels[detail.paymentStatus] || detail.paymentStatus }}</b></span><span>İade: <b>{{ refundLabel(detail.refundStatus) }}</b></span></div>
                    </section>
                  </div>

                  <section class="return-decision-panel">
                    <div><span>YÖNETİCİ KARARI</span><h3>Talebi sonuçlandırın</h3><p>Yönetici notu müşterinin hesabında görüntülenir. Red durumunda açıklama zorunludur.</p></div>
                    <label><span>Müşteriye gösterilecek açıklama</span><textarea class="input" [(ngModel)]="detail.adminNote" rows="4" maxlength="1000" [disabled]="isFinal"></textarea><small>{{ (detail.adminNote || '').length }}/1000</small></label>
                    @if (!isFinal) {
                      <div class="return-decision-actions">
                        @if (detail.status === 'pending') {
                          <button type="button" class="btn return-reject" (click)="updateStatus('rejected')" [disabled]="saving"><app-icon name="x" [size]="16" /> Talebi Reddet</button>
                          <button type="button" class="btn" (click)="updateStatus('approved')" [disabled]="saving"><app-icon name="check" [size]="16" /> İadeyi Onayla</button>
                        } @else if (detail.status === 'approved') {
                          <button type="button" class="btn secondary" (click)="updateStatus('approved')" [disabled]="saving"><app-icon name="save" [size]="16" /> Notu Kaydet</button>
                          @if (detail.paymentStatus === 'refunded' || detail.refundStatus === 'completed') {
                            <button type="button" class="btn" (click)="updateStatus('completed')" [disabled]="saving"><app-icon name="check" [size]="16" /> Talebi Tamamla</button>
                          } @else {
                            <button type="button" class="btn return-refund" (click)="processRefund()" [disabled]="saving || detail.paymentStatus !== 'paid'"><app-icon name="credit-card" [size]="16" /> Ödemeyi İade Et ve Tamamla</button>
                          }
                        }
                      </div>
                    } @else {
                      <div [class]="'return-final-message ' + detail.status"><app-icon [name]="detail.status === 'completed' ? 'check' : 'x'" /><span><strong>{{ returnLabels[detail.status] }}</strong><small>{{ detail.updatedAt | date:'dd.MM.yyyy HH:mm' }}</small></span></div>
                    }
                  </section>
                }
              </div>
            }
          </article>
        } @empty {
          <div class="card return-empty"><span><app-icon name="package" [size]="34" /></span><h2>{{ search || status ? 'Filtrelere uygun talep yok' : 'Henüz iade talebi yok' }}</h2><p>{{ search || status ? 'Arama ölçütlerini değiştirerek tekrar deneyin.' : 'Müşterileriniz iade talebi oluşturduğunda burada görünecek.' }}</p>@if (search || status) { <button class="btn secondary" (click)="search='';status=''">Filtreleri Temizle</button> }</div>
        }
      </div>
    }
  `
})
export class AdminReturnsPage implements OnInit {
  items: any[] = []; detail: any; expandedId = ''; search = ''; status = '';
  loading = true; detailLoading = false; saving = false; error = ''; success = '';
  readonly money = money; readonly paymentLabels = paymentLabels; readonly returnLabels = returnLabels;
  readonly returnStatuses = Object.entries(returnLabels);
  readonly workflowSteps = [{ key: 'pending', label: 'Talep alındı' }, { key: 'approved', label: 'Onaylandı' }, { key: 'completed', label: 'İade tamamlandı' }];
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  ngOnInit() { this.load(); }
  get filteredItems() {
    const term = this.search.trim().toLocaleLowerCase('tr-TR');
    return this.items.filter(item => (!this.status || item.status === this.status) && (!term || `${item.id} ${item.orderNumber} ${item.customerName} ${item.customerEmail} ${item.reason}`.toLocaleLowerCase('tr-TR').includes(term)));
  }
  get isFinal() { return ['rejected', 'completed'].includes(this.detail?.status); }
  count(status: string) { return this.items.filter(item => item.status === status).length; }
  shortId(id: string) { return String(id || '').split('-')[0].toUpperCase(); }
  refundLabel(status: string) { return ({ none: 'Henüz yapılmadı', processing: 'İşleniyor', completed: 'Tamamlandı', failed: 'Başarısız', manual_review: 'Manuel kontrol gerekli' } as any)[status] || status; }
  stepDone(key: string) {
    if (this.detail?.status === 'rejected') return key === 'pending';
    return ['pending', 'approved', 'completed'].indexOf(this.detail?.status) >= ['pending', 'approved', 'completed'].indexOf(key);
  }
  async load() {
    this.loading = true; this.error = '';
    try { this.items = await firstValueFrom(this.api.get<any[]>('/returns')); }
    catch (error: any) { this.error = error?.error?.message || 'İade talepleri yüklenemedi.'; }
    finally { this.loading = false; this.cdr.detectChanges(); }
  }
  async toggle(item: any) {
    if (this.expandedId === item.id) { this.expandedId = ''; this.detail = null; return; }
    this.expandedId = item.id; this.detail = null; this.detailLoading = true; this.error = '';
    try { this.detail = await firstValueFrom(this.api.get(`/returns/${item.id}`)); }
    catch (error: any) { this.error = error?.error?.message || 'Talep detayı yüklenemedi.'; }
    finally { this.detailLoading = false; this.cdr.detectChanges(); }
  }
  async updateStatus(status: string) {
    this.saving = true; this.error = ''; this.success = '';
    try {
      const updated: any = await firstValueFrom(this.api.put(`/returns/${this.detail.id}`, { status, adminNote: this.detail.adminNote }));
      this.detail = { ...this.detail, ...updated };
      await this.load();
      this.success = status === 'approved' ? 'İade talebi onaylandı.' : status === 'rejected' ? 'İade talebi reddedildi.' : status === 'completed' ? 'İade süreci tamamlandı.' : 'Talep güncellendi.';
    } catch (error: any) { this.error = error?.error?.message || 'Talep güncellenemedi.'; }
    finally { this.saving = false; this.cdr.detectChanges(); }
  }
  async processRefund() {
    if (!confirm(`${this.detail.orderNumber} numaralı siparişin ödemesi iade edilecek ve ürün stokları geri eklenecek. Devam edilsin mi?`)) return;
    this.saving = true; this.error = ''; this.success = '';
    try {
      await firstValueFrom(this.api.post(`/orders/${this.detail.orderId}/refund`, { operation: 'refund', restock: true, reason: 'buyer_request', description: `İade talebi #${this.shortId(this.detail.id)} onaylandı.` }));
      const updated: any = await firstValueFrom(this.api.put(`/returns/${this.detail.id}`, { status: 'completed', adminNote: this.detail.adminNote || 'Ödeme iadesi tamamlandı.' }));
      this.detail = { ...this.detail, ...updated };
      await this.load();
      this.success = 'Ödeme iadesi ve stok güncellemesi tamamlandı.';
    } catch (error: any) { this.error = error?.error?.message || 'Ödeme iadesi tamamlanamadı.'; }
    finally { this.saving = false; this.cdr.detectChanges(); }
  }
}

@Component({
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="stock-notify-heading">
      <div><span class="admin-eyebrow">TALEP VE STOK TAKİBİ</span><h1>Stok Bildirimleri</h1><p>Stoğa dönmesini bekleyen müşterileri ürün ve varyant bazında yönetin.</p></div>
      <div><button type="button" class="btn secondary" (click)="cleanup()" [disabled]="!notifiedCount || busy"><app-icon name="trash" [size]="16" /> Gönderilenleri Temizle</button><button type="button" class="btn secondary" (click)="load()" [disabled]="loading"><app-icon name="refresh" [size]="16" /> Yenile</button></div>
    </div>
    @if (error) { <div class="alert danger stock-notify-alert">{{ error }}</div> }
    @if (success) { <div class="alert success stock-notify-alert">{{ success }}</div> }

    <div class="stock-notify-summary">
      <button type="button" [class.active]="!status" (click)="status=''"><span class="all"><app-icon name="users" /></span><div><strong>{{ rows.length }}</strong><small>Toplam talep</small></div></button>
      <button type="button" [class.active]="status==='waiting'" (click)="status='waiting'"><span class="waiting"><app-icon name="package" /></span><div><strong>{{ count('waiting') }}</strong><small>Stok bekliyor</small></div></button>
      <button type="button" [class.active]="status==='ready'" (click)="status='ready'"><span class="ready"><app-icon name="mail" /></span><div><strong>{{ count('ready') }}</strong><small>Bildirime hazır</small></div></button>
      <button type="button" [class.active]="status==='notified'" (click)="status='notified'"><span class="notified"><app-icon name="check" /></span><div><strong>{{ notifiedCount }}</strong><small>Gönderildi</small></div></button>
      <div><span class="unique"><app-icon name="user" /></span><div><strong>{{ uniqueCustomers }}</strong><small>Tekil müşteri</small></div></div>
    </div>

    <section class="card stock-notify-toolbar">
      <div><app-icon name="search" [size]="17" /><input [(ngModel)]="search" placeholder="Ürün, SKU, varyant veya e-posta ara"></div>
      <select class="input" [(ngModel)]="status"><option value="">Tüm durumlar</option><option value="waiting">Stok bekliyor</option><option value="ready">Bildirime hazır</option><option value="notified">Gönderildi</option></select>
    </section>
    <div class="stock-notify-result"><span><b>{{ groups.length }}</b> ürün varyantı · {{ filteredRows.length }} müşteri talebi</span>@if (search || status) { <button type="button" (click)="search='';status=''">Filtreleri temizle</button> }</div>

    @if (loading) {
      <div class="stock-notify-loading"><span></span><p>Stok talepleri hazırlanıyor...</p></div>
    } @else {
      <div class="stock-notify-list">
        @for (group of groups; track group.variantId) {
          <article class="card stock-notify-card" [class.expanded]="expandedId === group.variantId">
            <div class="stock-notify-main">
              <button type="button" class="stock-notify-expand" (click)="expandedId = expandedId === group.variantId ? '' : group.variantId">
                <span class="stock-notify-image">@if (group.imageUrl) { <img [src]="group.imageUrl" [alt]="group.productName"> } @else { <app-icon name="package" [size]="24" /> }</span>
                <span class="stock-notify-product"><small>{{ group.sku }}</small><strong>{{ group.productName }}</strong><em>{{ group.variantLabel || 'Standart varyant' }}</em></span>
                <span class="stock-notify-demand"><small>BEKLEYEN MÜŞTERİ</small><strong>{{ pendingIn(group) }}</strong><em>{{ group.entries.length }} toplam kayıt</em></span>
                <span class="stock-notify-stock" [class.ready]="group.stock > 0"><small>MEVCUT STOK</small><strong>{{ group.stock }} adet</strong><em>{{ group.stock > 0 ? 'Gönderime hazır' : 'Stok girişi bekleniyor' }}</em></span>
                <span [class]="'badge stock-notify-badge ' + groupStatus(group)">{{ statusLabel(groupStatus(group)) }}</span>
                <app-icon [name]="expandedId === group.variantId ? 'chevron-up' : 'chevron-down'" [size]="18" />
              </button>
              <div class="stock-notify-actions">
                <a [routerLink]="['/admin/urunler', group.productId]" class="btn secondary sm"><app-icon name="edit" [size]="15" /> Stoğu Düzenle</a>
                <button type="button" class="btn sm" (click)="notify(group)" [disabled]="group.stock <= 0 || pendingIn(group) === 0 || busyId === group.variantId"><app-icon name="mail" [size]="15" /> {{ busyId === group.variantId ? 'Gönderiliyor...' : 'Şimdi Bildir' }}</button>
              </div>
            </div>
            @if (expandedId === group.variantId) {
              <div class="stock-notify-detail">
                <header><div><span>MÜŞTERİ LİSTESİ</span><h3>{{ group.productName }} bildirim talepleri</h3></div><b>{{ group.entries.length }} kayıt</b></header>
                <div class="stock-notify-entries">
                  @for (entry of group.entries; track entry.id) {
                    <div><span [class]="entry.status"><app-icon [name]="entry.notified ? 'check' : 'mail'" [size]="15" /></span><span><strong>{{ entry.email }}</strong><small>{{ entry.createdAt | date:'dd.MM.yyyy HH:mm' }}</small></span><b [class]="entry.status">{{ statusLabel(entry.status) }}</b><button type="button" (click)="remove(entry)" title="Kaydı sil"><app-icon name="trash" [size]="15" /></button></div>
                  }
                </div>
                <footer><p><app-icon name="message" [size]="15" /> Stok adedi sıfırdan büyük olduğunda sistem otomatik e-posta gönderir. “Şimdi Bildir” ile bekleyen gönderimleri tekrar çalıştırabilirsiniz.</p></footer>
              </div>
            }
          </article>
        } @empty {
          <div class="card stock-notify-empty"><span><app-icon name="mail" [size]="32" /></span><h2>{{ search || status ? 'Filtrelere uygun kayıt yok' : 'Henüz stok bildirim talebi yok' }}</h2><p>{{ search || status ? 'Arama veya durum filtresini değiştirerek tekrar deneyin.' : 'Müşteriler tükenen ürünler için bildirim istediğinde talepler burada ürün bazında gruplanacak.' }}</p>@if (search || status) { <button class="btn secondary" (click)="search='';status=''">Filtreleri Temizle</button> }</div>
        }
      </div>
    }
  `
})
export class AdminStockNotificationsPage implements OnInit {
  rows: any[] = []; search = ''; status = ''; expandedId = ''; loading = true; busy = false; busyId = ''; error = ''; success = '';
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  ngOnInit() { this.load(); }
  get notifiedCount() { return this.rows.filter(row => row.notified).length; }
  get uniqueCustomers() { return new Set(this.rows.map(row => row.email)).size; }
  get filteredRows() {
    const term = this.search.trim().toLocaleLowerCase('tr-TR');
    return this.rows.filter(row => (!this.status || row.status === this.status) && (!term || `${row.productName} ${row.sku} ${row.variantLabel} ${row.email}`.toLocaleLowerCase('tr-TR').includes(term)));
  }
  get groups() {
    const map = new Map<string, any>();
    this.filteredRows.forEach(row => {
      if (!map.has(row.variantId)) map.set(row.variantId, { ...row, entries: [] });
      map.get(row.variantId).entries.push(row);
    });
    return [...map.values()].sort((a, b) => {
      const rank: any = { ready: 0, waiting: 1, notified: 2 };
      return rank[this.groupStatus(a)] - rank[this.groupStatus(b)] || b.entries.length - a.entries.length;
    });
  }
  count(status: string) { return this.rows.filter(row => row.status === status).length; }
  pendingIn(group: any) { return group.entries.filter((entry: any) => !entry.notified).length; }
  groupStatus(group: any) { return this.pendingIn(group) ? (group.stock > 0 && group.productActive && group.variantActive ? 'ready' : 'waiting') : 'notified'; }
  statusLabel(status: string) { return ({ waiting: 'Stok Bekliyor', ready: 'Bildirime Hazır', notified: 'Gönderildi' } as any)[status] || status; }
  async load() {
    this.loading = true; this.error = '';
    try { this.rows = await firstValueFrom(this.api.get<any[]>('/stock-notifications')); }
    catch (error: any) { this.error = error?.error?.message || 'Stok bildirimleri yüklenemedi.'; }
    finally { this.loading = false; this.cdr.detectChanges(); }
  }
  async notify(group: any) {
    this.busyId = group.variantId; this.error = ''; this.success = '';
    try {
      const result: any = await firstValueFrom(this.api.post(`/stock-notifications/notify/${group.variantId}`));
      this.success = result.message; await this.load();
    } catch (error: any) { this.error = error?.error?.message || 'Bildirim gönderilemedi.'; }
    finally { this.busyId = ''; this.cdr.detectChanges(); }
  }
  async remove(entry: any) {
    if (!confirm(`${entry.email} adresinin bildirim kaydı silinsin mi?`)) return;
    try { await firstValueFrom(this.api.delete(`/stock-notifications/${entry.id}`)); await this.load(); this.success = 'Bildirim kaydı silindi.'; }
    catch (error: any) { this.error = error?.error?.message || 'Kayıt silinemedi.'; }
  }
  async cleanup() {
    if (!confirm('Gönderilmiş tüm stok bildirimi kayıtları temizlensin mi?')) return;
    this.busy = true; this.error = ''; this.success = '';
    try { const result: any = await firstValueFrom(this.api.delete('/stock-notifications/notified')); await this.load(); this.success = `${result.deleted || 0} gönderilmiş kayıt temizlendi.`; }
    catch (error: any) { this.error = error?.error?.message || 'Kayıtlar temizlenemedi.'; }
    finally { this.busy = false; this.cdr.detectChanges(); }
  }
}

const contactStatusLabels: Record<string, string> = {
  new: 'Yeni',
  read: 'Okundu',
  resolved: 'Yanıtlandı',
};

@Component({
  standalone: true,
  imports: [FormsModule, DatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="contact-admin-heading">
      <div><span class="admin-eyebrow">MÜŞTERİ DESTEK MERKEZİ</span><h1>İletişim Mesajları</h1><p>Gelen talepleri okuyun, ekip notu ekleyin ve müşteriye doğrudan yanıt verin.</p></div>
      <div>
        <button type="button" class="btn secondary" (click)="markAllRead()" [disabled]="!count('new') || busy"><app-icon name="check" [size]="16" /> Tümünü Okundu Yap</button>
        <button type="button" class="btn secondary" (click)="load()" [disabled]="loading"><app-icon name="refresh" [size]="16" /> Yenile</button>
      </div>
    </div>
    @if (error) { <div class="alert danger contact-admin-alert">{{ error }}</div> }
    @if (success) { <div class="alert success contact-admin-alert">{{ success }}</div> }

    <div class="contact-summary-grid">
      <button type="button" (click)="status=''" [class.active]="!status"><span class="contact-summary-icon all"><app-icon name="message" /></span><span><strong>{{ rows.length }}</strong><small>Toplam mesaj</small></span></button>
      <button type="button" (click)="status='new'" [class.active]="status==='new'"><span class="contact-summary-icon fresh"><app-icon name="mail" /></span><span><strong>{{ count('new') }}</strong><small>Yeni mesaj</small></span></button>
      <button type="button" (click)="status='read'" [class.active]="status==='read'"><span class="contact-summary-icon seen"><app-icon name="eye" /></span><span><strong>{{ count('read') }}</strong><small>Okundu</small></span></button>
      <button type="button" (click)="status='resolved'" [class.active]="status==='resolved'"><span class="contact-summary-icon done"><app-icon name="check" /></span><span><strong>{{ count('resolved') }}</strong><small>Yanıtlandı</small></span></button>
      <div><span class="contact-summary-icon people"><app-icon name="users" /></span><span><strong>{{ uniqueSenders }}</strong><small>Tekil gönderici</small></span></div>
    </div>

    <div class="contact-admin-toolbar card">
      <div class="review-search"><app-icon name="search" [size]="17" /><input [(ngModel)]="search" placeholder="Ad, e-posta veya mesaj içinde ara"><button type="button" (click)="search=''">Temizle</button></div>
      <select class="input" [(ngModel)]="status"><option value="">Tüm durumlar</option><option value="new">Yeni</option><option value="read">Okundu</option><option value="resolved">Yanıtlandı</option></select>
      <span>{{ filteredRows.length }} mesaj gösteriliyor</span>
    </div>

    @if (loading) {
      <div class="card contact-admin-empty"><app-icon name="refresh" [size]="30" /><h2>Mesajlar yükleniyor</h2></div>
    } @else if (!filteredRows.length) {
      <div class="card contact-admin-empty"><span><app-icon name="mail" [size]="32" /></span><h2>{{ search || status ? 'Filtrelere uygun mesaj yok' : 'Henüz iletişim mesajı yok' }}</h2><p>{{ search || status ? 'Arama veya durum filtresini değiştirerek tekrar deneyin.' : 'İletişim formundan gönderilen müşteri talepleri burada görünecek.' }}</p>@if (search || status) { <button class="btn secondary" (click)="search='';status=''">Filtreleri Temizle</button> }</div>
    } @else {
      <div class="contact-inbox-layout" [class.detail-open]="selected">
        <section class="card contact-message-list">
          <header><div><span>GELEN KUTUSU</span><h2>Müşteri Talepleri</h2></div><b>{{ filteredRows.length }}</b></header>
          @for (item of filteredRows; track item.id) {
            <button type="button" class="contact-message-row" [class.unread]="item.status==='new'" [class.active]="selected?.id===item.id" (click)="open(item)">
              <span class="contact-avatar">{{ initials(item.name) }}</span>
              <span class="contact-message-copy"><span><strong>{{ item.name }}</strong><time>{{ item.createdAt | date:'dd.MM.yyyy HH:mm' }}</time></span><small>{{ item.email }}</small><p>{{ item.message }}</p></span>
              <span [class]="'contact-status ' + item.status">{{ statusLabel(item.status) }}</span>
            </button>
          }
        </section>

        @if (selected) {
          <aside class="card contact-detail-panel">
            <header><div><span>MESAJ DETAYI</span><h2>{{ selected.name }}</h2><a [href]="'mailto:' + selected.email">{{ selected.email }}</a></div><button type="button" class="contact-close-button" (click)="selected=null"><app-icon name="x" /></button></header>
            <div class="contact-detail-meta"><span><app-icon name="mail" [size]="15" /> {{ selected.createdAt | date:'dd.MM.yyyy HH:mm' }}</span><span [class]="'contact-status ' + selected.status">{{ statusLabel(selected.status) }}</span><span [class]="selected.emailStatus === 'failed' ? 'mail-state failed' : 'mail-state'">{{ selected.emailStatus === 'failed' ? 'Form bildirimi başarısız' : 'Form bildirimi gönderildi' }}</span></div>
            <section class="contact-original-message"><span>MÜŞTERİ MESAJI</span><p>{{ selected.message }}</p></section>

            @if (selected.repliedAt) {
              <section class="contact-previous-reply"><span>GÖNDERİLEN SON YANIT · {{ selected.repliedAt | date:'dd.MM.yyyy HH:mm' }}</span><strong>{{ selected.replySubject }}</strong><p>{{ selected.replyBody }}</p></section>
            }

            <section class="contact-detail-form">
              <label>Talep durumu<select class="input" [(ngModel)]="selected.status"><option value="new">Yeni</option><option value="read">Okundu</option><option value="resolved">Çözüldü</option></select></label>
              <label>Ekip içi not<textarea class="input" rows="3" maxlength="3000" [(ngModel)]="selected.adminNote" placeholder="Müşteriye gösterilmez"></textarea></label>
              <button type="button" class="btn secondary" (click)="save()" [disabled]="busy"><app-icon name="save" [size]="16" /> Durum ve Notu Kaydet</button>
            </section>

            <section class="contact-reply-form">
              <div><span>MÜŞTERİYE YANIT</span><small>Yanıt e-posta ile {{ selected.email }} adresine gider.</small></div>
              <input class="input" maxlength="160" [(ngModel)]="replySubject" placeholder="E-posta konusu">
              <textarea class="input" rows="6" maxlength="5000" [(ngModel)]="replyBody" placeholder="Yanıtınızı yazın..."></textarea>
              <div><span>{{ replyBody.length }}/5000</span><button type="button" class="btn" (click)="sendReply()" [disabled]="busy || replySubject.trim().length < 3 || replyBody.trim().length < 10"><app-icon name="mail" [size]="16" /> Yanıtı Gönder</button></div>
            </section>
            <button type="button" class="contact-delete-action" (click)="remove()" [disabled]="busy"><app-icon name="trash" [size]="16" /> Mesajı Sil</button>
          </aside>
        } @else {
          <aside class="card contact-detail-placeholder"><span><app-icon name="message" [size]="34" /></span><h2>Bir mesaj seçin</h2><p>Mesajın tamamını görüntülemek, not eklemek veya yanıtlamak için soldaki listeden seçim yapın.</p></aside>
        }
      </div>
    }
  `
})
export class AdminContactMessagesPage implements OnInit {
  rows: any[] = []; selected: any = null; search = ''; status = ''; replySubject = ''; replyBody = '';
  loading = true; busy = false; error = ''; success = '';
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  ngOnInit() { this.load(); }
  get uniqueSenders() { return new Set(this.rows.map(item => String(item.email).toLowerCase())).size; }
  get filteredRows() {
    const term = this.search.trim().toLocaleLowerCase('tr-TR');
    return this.rows.filter(item => (!this.status || item.status === this.status) && (!term || `${item.name} ${item.email} ${item.message}`.toLocaleLowerCase('tr-TR').includes(term)));
  }
  count(status: string) { return this.rows.filter(item => item.status === status).length; }
  statusLabel(status: string) { return contactStatusLabels[status] || status; }
  initials(name: string) { return String(name || '?').split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
  async load() {
    this.loading = true; this.error = '';
    try {
      this.rows = await firstValueFrom(this.api.get<any[]>('/contact/admin'));
      if (this.selected) this.selected = this.rows.find(item => item.id === this.selected.id) || null;
    } catch (error: any) { this.error = error?.error?.message || 'İletişim mesajları yüklenemedi.'; }
    finally { this.loading = false; this.cdr.detectChanges(); }
  }
  async open(item: any) {
    this.selected = { ...item }; this.replySubject = item.replySubject || `İletişim talebiniz hakkında`;
    this.replyBody = ''; this.error = ''; this.success = '';
    if (item.status === 'new') {
      try {
        const updated: any = await firstValueFrom(this.api.put(`/contact/admin/${item.id}`, { status: 'read', adminNote: item.adminNote || '' }));
        Object.assign(item, updated); Object.assign(this.selected, updated);
      } catch (error: any) { this.error = error?.error?.message || 'Mesaj okundu olarak işaretlenemedi.'; }
    }
    this.cdr.detectChanges();
  }
  async save() {
    this.busy = true; this.error = ''; this.success = '';
    try {
      const updated: any = await firstValueFrom(this.api.put(`/contact/admin/${this.selected.id}`, { status: this.selected.status, adminNote: this.selected.adminNote || '' }));
      this.replace(updated); this.success = 'Mesaj durumu ve ekip notu kaydedildi.';
    } catch (error: any) { this.error = error?.error?.message || 'Mesaj güncellenemedi.'; }
    finally { this.busy = false; this.cdr.detectChanges(); }
  }
  async sendReply() {
    if (!confirm(`${this.selected.email} adresine bu yanıt gönderilsin mi?`)) return;
    this.busy = true; this.error = ''; this.success = '';
    try {
      const result: any = await firstValueFrom(this.api.post(`/contact/admin/${this.selected.id}/reply`, { subject: this.replySubject, reply: this.replyBody }));
      this.replace(result.item); this.replyBody = ''; this.success = result.message;
    } catch (error: any) { this.error = error?.error?.message || 'Yanıt gönderilemedi.'; }
    finally { this.busy = false; this.cdr.detectChanges(); }
  }
  async markAllRead() {
    if (!confirm('Tüm yeni mesajlar okundu olarak işaretlensin mi?')) return;
    this.busy = true; this.error = ''; this.success = '';
    try {
      const result: any = await firstValueFrom(this.api.put('/contact/admin/status/bulk', { fromStatus: 'new', status: 'read' }));
      this.success = result.message; await this.load();
    } catch (error: any) { this.error = error?.error?.message || 'Mesajlar güncellenemedi.'; }
    finally { this.busy = false; this.cdr.detectChanges(); }
  }
  async remove() {
    if (!confirm(`${this.selected.name} tarafından gönderilen mesaj kalıcı olarak silinsin mi?`)) return;
    this.busy = true; this.error = ''; this.success = '';
    try {
      await firstValueFrom(this.api.delete(`/contact/admin/${this.selected.id}`));
      this.rows = this.rows.filter(item => item.id !== this.selected.id); this.selected = null; this.success = 'Mesaj silindi.';
    } catch (error: any) { this.error = error?.error?.message || 'Mesaj silinemedi.'; }
    finally { this.busy = false; this.cdr.detectChanges(); }
  }
  private replace(updated: any) {
    this.rows = this.rows.map(item => item.id === updated.id ? updated : item);
    this.selected = { ...updated };
  }
}

@Component({
  standalone: true,
  imports: [FormsModule, DatePipe, IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="blog-admin-heading">
      <div><span class="admin-eyebrow">İÇERİK VE SEO YÖNETİMİ</span><h1>Blog Yönetimi</h1><p>Yazıları hazırlayın, önizleyin ve yayın durumunu tek ekrandan yönetin.</p></div>
      <div><a class="btn secondary" routerLink="/blog" target="_blank"><app-icon name="eye" [size]="16" /> Blogu Gör</a><button class="btn" type="button" (click)="newPost()"><app-icon name="plus" [size]="16" /> Yeni Yazı</button></div>
    </div>
    @if (error) { <div class="alert danger blog-admin-alert">{{ error }}</div> }
    @if (success) { <div class="alert success blog-admin-alert">{{ success }}</div> }

    <div class="blog-admin-summary">
      <button type="button" (click)="status=''" [class.active]="!status"><span><app-icon name="edit" /></span><strong>{{ posts.length }}</strong><small>Toplam yazı</small></button>
      <button type="button" (click)="status='published'" [class.active]="status==='published'"><span class="live"><app-icon name="check" /></span><strong>{{ publishedCount }}</strong><small>Yayında</small></button>
      <button type="button" (click)="status='draft'" [class.active]="status==='draft'"><span class="draft"><app-icon name="save" /></span><strong>{{ posts.length - publishedCount }}</strong><small>Taslak</small></button>
      <div><span class="category"><app-icon name="grid" /></span><strong>{{ categoryCount }}</strong><small>Kategori</small></div>
    </div>

    <div class="blog-admin-toolbar card">
      <div class="review-search"><app-icon name="search" [size]="17" /><input [(ngModel)]="search" placeholder="Başlık, kategori veya içerikte ara"><button type="button" (click)="search=''">Temizle</button></div>
      <select class="input" [(ngModel)]="status"><option value="">Tüm yazılar</option><option value="published">Yayında</option><option value="draft">Taslak</option></select>
      <span>{{ filteredPosts.length }} yazı gösteriliyor</span>
    </div>

    @if (loading) {
      <div class="card blog-admin-empty"><h2>Blog yazıları yükleniyor</h2></div>
    } @else {
      <div class="blog-admin-grid">
        @for (post of filteredPosts; track post.id) {
          <article class="card blog-admin-card">
            <div class="blog-admin-cover" [style.background-image]="post.coverImage ? 'url(' + post.coverImage + ')' : ''">
              @if (!post.coverImage) { <app-icon name="image" [size]="30" /> }
              <span [class]="post.published ? 'blog-publish-state live' : 'blog-publish-state'">{{ post.published ? 'Yayında' : 'Taslak' }}</span>
            </div>
            <div class="blog-admin-card-body">
              <span class="blog-category">{{ post.category || 'Koleksiyon' }}</span>
              <h2>{{ post.title }}</h2>
              <p>{{ post.excerpt || excerptOf(post.content) }}</p>
              <div class="blog-admin-meta"><span>{{ post.authorName || 'koleksiyon.me' }}</span><time>{{ post.updatedAt | date:'dd.MM.yyyy HH:mm' }}</time></div>
              <div class="blog-admin-actions"><button class="btn secondary sm" type="button" (click)="edit(post)"><app-icon name="edit" [size]="15" /> Düzenle</button>@if (post.published) { <a class="btn secondary sm" [routerLink]="['/blog', post.slug]" target="_blank"><app-icon name="eye" [size]="15" /> Gör</a> }<button class="blog-card-delete" type="button" (click)="remove(post)"><app-icon name="trash" [size]="15" /></button></div>
            </div>
          </article>
        } @empty {
          <div class="card blog-admin-empty"><span><app-icon name="edit" [size]="32" /></span><h2>{{ search || status ? 'Filtrelere uygun yazı yok' : 'İlk blog yazınızı hazırlayın' }}</h2><p>{{ search || status ? 'Arama veya durum filtresini değiştirin.' : 'İçerik pazarlamasına başlamak için yeni bir yazı oluşturun.' }}</p><button class="btn" (click)="newPost()">Yeni Yazı Oluştur</button></div>
        }
      </div>
    }

    @if (editorOpen) {
      <div class="blog-editor-overlay" (click)="closeEditor()">
        <section class="blog-editor-panel" (click)="$event.stopPropagation()">
          <header><div><span>{{ form.id ? 'YAZIYI DÜZENLE' : 'YENİ BLOG YAZISI' }}</span><h2>{{ form.title || 'Başlıksız yazı' }}</h2></div><button type="button" (click)="closeEditor()"><app-icon name="x" /></button></header>
          <div class="blog-editor-layout">
            <div class="blog-editor-form">
              <label class="blog-cover-editor" [style.background-image]="form.coverImage ? 'url(' + form.coverImage + ')' : ''">
                @if (!form.coverImage) { <span><app-icon name="image" [size]="28" />Kapak görseli yükleyin<small>JPG, PNG veya WEBP · En fazla 6 MB</small></span> }
                <b>{{ uploading ? 'Yükleniyor...' : form.coverImage ? 'Görseli Değiştir' : 'Görsel Seç' }}</b>
                <input type="file" accept="image/jpeg,image/png,image/webp" (change)="uploadCover($event)" [disabled]="uploading">
              </label>
              <div class="blog-field-row"><label><span>Başlık</span><input class="input" maxlength="160" [(ngModel)]="form.title" (ngModelChange)="titleChanged()" placeholder="Yazının dikkat çekici başlığı"></label><label><span>URL adresi</span><input class="input" maxlength="160" [(ngModel)]="form.slug" placeholder="ornek-blog-yazisi"></label></div>
              <div class="blog-field-row three"><label><span>Kategori</span><input class="input" maxlength="80" [(ngModel)]="form.category" placeholder="Koleksiyon Rehberi"></label><label><span>Yazar</span><input class="input" maxlength="100" [(ngModel)]="form.authorName" placeholder="koleksiyon.me"></label><label><span>Durum</span><select class="input" [(ngModel)]="form.published"><option [ngValue]="false">Taslak</option><option [ngValue]="true">Yayınla</option></select></label></div>
              <label><span>Kısa özet</span><textarea class="input" rows="3" maxlength="320" [(ngModel)]="form.excerpt" placeholder="Liste ekranında görünecek kısa açıklama"></textarea><small>{{ form.excerpt.length }}/320</small></label>

              <div class="blog-content-editor">
                <div class="blog-editor-tools"><button type="button" (click)="insertMarkdown('## ', '')">H2</button><button type="button" (click)="insertMarkdown('### ', '')">H3</button><button type="button" (click)="insertMarkdown('**', '**')"><b>B</b></button><button type="button" (click)="insertMarkdown('- ', '')">• Liste</button><button type="button" (click)="insertMarkdown('> ', '')">Alıntı</button></div>
                <textarea #contentEditor class="input" rows="17" maxlength="50000" [(ngModel)]="form.content" placeholder="Yazı içeriğini buraya girin. Başlıklar ve listeler için üst araçları kullanabilirsiniz."></textarea>
                <small>{{ form.content.length }}/50000 · En az 20 karakter</small>
              </div>

              <details class="blog-seo-box"><summary>SEO Ayarları</summary><div><label><span>SEO başlığı</span><input class="input" maxlength="160" [(ngModel)]="form.seoTitle" placeholder="Arama sonuçlarında görünen başlık"></label><label><span>SEO açıklaması</span><textarea class="input" rows="3" maxlength="320" [(ngModel)]="form.seoDescription" placeholder="Arama sonuçlarında görünen açıklama"></textarea></label></div></details>
            </div>
            <aside class="blog-live-preview">
              <span>CANLI ÖNİZLEME</span>
              <article>@if (form.coverImage) { <img [src]="form.coverImage" alt=""> }<small>{{ form.category || 'Koleksiyon' }} · {{ form.authorName || 'koleksiyon.me' }}</small><h1>{{ form.title || 'Yazı başlığı' }}</h1><p class="lead">{{ form.excerpt || excerptOf(form.content) || 'Yazının kısa özeti burada görünecek.' }}</p><div class="blog-preview-content" [innerHTML]="renderMarkdown(form.content)"></div></article>
            </aside>
          </div>
          <footer><button type="button" class="btn secondary" (click)="closeEditor()">Vazgeç</button><button type="button" class="btn" (click)="save()" [disabled]="saving || !valid">{{ saving ? 'Kaydediliyor...' : form.published ? 'Kaydet ve Yayınla' : 'Taslak Olarak Kaydet' }}</button></footer>
        </section>
      </div>
    }
  `
})
export class AdminBlogPage implements OnInit {
  posts: any[] = []; search = ''; status = ''; loading = true; editorOpen = false; saving = false; uploading = false; error = ''; success = '';
  form: any = this.emptyForm(); private slugEdited = false;
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  ngOnInit() { this.load(); }
  get publishedCount() { return this.posts.filter(post => post.published).length; }
  get categoryCount() { return new Set(this.posts.map(post => post.category).filter(Boolean)).size; }
  get valid() { return this.form.title.trim().length > 0 && this.form.slug.trim().length > 0 && this.form.content.trim().length >= 20; }
  get filteredPosts() {
    const term = this.search.trim().toLocaleLowerCase('tr-TR');
    return this.posts.filter(post => (!this.status || (this.status === 'published' ? post.published : !post.published)) && (!term || `${post.title} ${post.category} ${post.authorName} ${post.content}`.toLocaleLowerCase('tr-TR').includes(term)));
  }
  async load() {
    this.loading = true; this.error = '';
    try { this.posts = await firstValueFrom(this.api.get<any[]>('/blog/admin/all')); }
    catch (error: any) { this.error = error?.error?.message || 'Blog yazıları yüklenemedi.'; }
    finally { this.loading = false; this.cdr.detectChanges(); }
  }
  newPost() { this.form = this.emptyForm(); this.slugEdited = false; this.editorOpen = true; this.error = ''; this.success = ''; }
  edit(post: any) { this.form = { ...this.emptyForm(), ...post }; this.slugEdited = true; this.editorOpen = true; this.error = ''; this.success = ''; }
  closeEditor() { if (!this.saving) this.editorOpen = false; }
  titleChanged() { if (!this.slugEdited || !this.form.id) this.form.slug = this.slugify(this.form.title); }
  slugify(value: string) { return String(value || '').trim().toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 160); }
  excerptOf(content: string) { return String(content || '').replace(/[#*_>\-\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180); }
  renderMarkdown(content: string) {
    const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const inline = (value: string) => escape(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    const blocks = String(content || '').split(/\n{2,}/).map(value => value.trim()).filter(Boolean);
    return blocks.map(block => {
      if (block.startsWith('### ')) return `<h3>${inline(block.slice(4))}</h3>`;
      if (block.startsWith('## ')) return `<h2>${inline(block.slice(3))}</h2>`;
      if (block.startsWith('> ')) return `<blockquote>${inline(block.slice(2))}</blockquote>`;
      if (block.split('\n').every(line => line.startsWith('- '))) return `<ul>${block.split('\n').map(line => `<li>${inline(line.slice(2))}</li>`).join('')}</ul>`;
      return `<p>${inline(block).replace(/\n/g, '<br>')}</p>`;
    }).join('');
  }
  insertMarkdown(before: string, after: string) {
    const area = document.querySelector<HTMLTextAreaElement>('.blog-content-editor textarea'); if (!area) return;
    const start = area.selectionStart; const end = area.selectionEnd; const selected = this.form.content.slice(start, end);
    this.form.content = this.form.content.slice(0, start) + before + selected + after + this.form.content.slice(end);
    setTimeout(() => { area.focus(); area.setSelectionRange(start + before.length, end + before.length); });
  }
  async uploadCover(event: Event) {
    const input = event.target as HTMLInputElement; const file = input.files?.[0]; if (!file) return;
    this.uploading = true; this.error = ''; const body = new FormData(); body.append('image', file);
    try { const result: any = await firstValueFrom(this.api.post('/blog/admin/media', body)); this.form.coverImage = result.url; }
    catch (error: any) { this.error = error?.error?.message || 'Kapak görseli yüklenemedi.'; }
    finally { this.uploading = false; input.value = ''; this.cdr.detectChanges(); }
  }
  async save() {
    this.saving = true; this.error = ''; this.success = '';
    try {
      const saved: any = this.form.id
        ? await firstValueFrom(this.api.put(`/blog/admin/${this.form.id}`, this.form))
        : await firstValueFrom(this.api.post('/blog/admin', this.form));
      this.editorOpen = false; this.success = saved.published ? 'Blog yazısı yayınlandı.' : 'Blog yazısı taslak olarak kaydedildi.'; await this.load();
    } catch (error: any) { this.error = error?.error?.message || 'Blog yazısı kaydedilemedi.'; }
    finally { this.saving = false; this.cdr.detectChanges(); }
  }
  async remove(post: any) {
    if (!confirm(`“${post.title}” yazısı kalıcı olarak silinsin mi?`)) return;
    try { await firstValueFrom(this.api.delete(`/blog/admin/${post.id}`)); this.success = 'Blog yazısı silindi.'; await this.load(); }
    catch (error: any) { this.error = error?.error?.message || 'Blog yazısı silinemedi.'; }
  }
  private emptyForm() { return { id: '', title: '', slug: '', excerpt: '', category: 'Koleksiyon', authorName: 'koleksiyon.me', content: '', coverImage: '', seoTitle: '', seoDescription: '', published: false }; }
}

@Component({
  standalone: true, imports: [FormsModule, DatePipe, IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="admin-page-heading"><div><h1>Müşteriler</h1><p>Hesapları, sipariş geçmişini ve müşteri etkinliğini yönetin.</p></div><button class="btn secondary" (click)="load()">Yenile</button></div>
    <div class="customer-admin-summary"><div class="card"><app-icon name="users" /><span><strong>{{ summary.total || 0 }}</strong><small>Toplam müşteri</small></span></div><div class="card"><app-icon name="check" /><span><strong>{{ summary.active || 0 }}</strong><small>Aktif hesap</small></span></div><div class="card"><app-icon name="x" /><span><strong>{{ summary.inactive || 0 }}</strong><small>Pasif hesap</small></span></div><div class="card"><app-icon name="mail" /><span><strong>{{ summary.unverified || 0 }}</strong><small>Doğrulanmamış</small></span></div></div>
    <div class="customer-admin-toolbar"><div class="review-search"><app-icon name="search" [size]="17" /><input [(ngModel)]="search" (keyup.enter)="load()" placeholder="Ad, e-posta veya telefon ara"><button (click)="load()">Ara</button></div><select class="input" [(ngModel)]="status" (ngModelChange)="load()"><option value="">Tüm hesaplar</option><option value="active">Aktif</option><option value="inactive">Pasif</option></select></div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    <div class="card customer-admin-list">@for (customer of customers; track customer.id) { <article>
      <button class="customer-main-button" (click)="openDetail(customer)"><span class="customer-avatar">{{ initials(customer.name) }}</span><span class="customer-identity"><strong>{{ customer.name }}</strong><small>{{ customer.email }} · {{ customer.phone || 'Telefon yok' }}</small></span><span><strong>{{ customer.orderCount }}</strong><small>Sipariş</small></span><span><strong>{{ money(customer.totalSpent) }}</strong><small>Harcama</small></span><span><strong>{{ customer.wishlistCount }}</strong><small>Favori</small></span><span [class]="customer.active ? 'badge success' : 'badge danger'">{{ customer.active ? 'Aktif' : 'Pasif' }}</span></button>
      <button [class]="customer.active ? 'btn danger sm' : 'btn sm'" (click)="toggleStatus(customer)">{{ customer.active ? 'Pasife Al' : 'Etkinleştir' }}</button>
    </article> } @empty { <p class="ops-empty muted">Müşteri bulunamadı.</p> }</div>
    @if (detail) { <div class="customer-detail-overlay" (click)="detail=null"><section class="card customer-detail-panel" (click)="$event.stopPropagation()">
      <div class="customer-detail-heading"><div><h2>{{ detail.customer.name }}</h2><p>{{ detail.customer.email }} · {{ detail.customer.phone }}</p></div><button class="icon-danger-button" (click)="detail=null">×</button></div>
      <div class="customer-detail-metrics"><span><app-icon name="bag" /><span><strong>{{ detail.customer.orderCount }}</strong><small>Sipariş</small></span></span><span><app-icon name="credit-card" /><span><strong>{{ money(detail.customer.totalSpent) }}</strong><small>Toplam harcama</small></span></span><span><app-icon name="heart" /><span><strong>{{ detail.customer.wishlistCount }}</strong><small>Favori</small></span></span><span><app-icon name="star" /><span><strong>{{ detail.customer.reviewCount }}</strong><small>Yorum</small></span></span></div>
      <div class="customer-detail-grid"><section><h3>Son Siparişler</h3><div class="customer-detail-list">@for (order of detail.recentOrders; track order.id) { <div><span><strong>{{ order.orderNumber }}</strong><small>{{ order.createdAt | date:'dd.MM.yyyy' }}</small></span><b>{{ money(order.total) }}</b></div> } @empty { <p>Sipariş yok.</p> }</div></section><section><h3>Adresler</h3><div class="customer-detail-list">@for (address of detail.addresses; track address.id) { <div><span><strong>{{ address.label }}</strong><small>{{ address.district }} / {{ address.city }}</small></span>@if (address.isDefault) { <span class="badge brand">Varsayılan</span> }</div> } @empty { <p>Adres yok.</p> }</div></section></div>
      <section class="customer-favorite-section"><div class="customer-section-title"><h3>Favori Ürünleri</h3><span>{{ detail.favorites?.length || 0 }} ürün</span></div><div class="customer-favorite-grid">@for (product of detail.favorites || []; track product.id) { <a [routerLink]="['/admin/urunler', product.id]" (click)="detail=null">@if (product.imageUrl) { <img [src]="product.imageUrl" [alt]="product.name"> } @else { <span>✦</span> }<div><strong>{{ product.name }}</strong><small>{{ product.createdAt | date:'dd.MM.yyyy HH:mm' }} tarihinde ekledi</small></div><app-icon name="chevron-right" [size]="17" /></a> } @empty { <p class="muted">Bu müşterinin favori ürünü yok.</p> }</div></section>
    </section></div> }
  `
})
export class AdminCustomersPage implements OnInit {
  customers: any[] = []; summary: any = {}; detail: any; search = ''; status = ''; error = '';
  readonly money = money;
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  ngOnInit() { this.load(); }
  async load() { this.error = ''; try { const data: any = await firstValueFrom(this.api.get('/admin-customers', { search: this.search, status: this.status, pageSize: 100 })); this.customers = data.customers || []; this.summary = data.summary || {}; } catch (error: any) { this.error = error?.error?.message || 'Müşteriler yüklenemedi.'; } finally { this.cdr.detectChanges(); } }
  initials(name: string) { return String(name || '?').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase(); }
  async openDetail(customer: any) { this.detail = await firstValueFrom(this.api.get(`/admin-customers/${customer.id}`)); this.cdr.detectChanges(); }
  async toggleStatus(customer: any) { if (!confirm(`${customer.name} hesabı ${customer.active ? 'pasife alınsın' : 'etkinleştirilsin'} mi?`)) return; await firstValueFrom(this.api.put(`/admin-customers/${customer.id}/status`, { active: !customer.active })); await this.load(); }
}

@Component({
  standalone: true,
  imports: [FormsModule, DatePipe, IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="admin-page-heading"><div><span class="admin-eyebrow">MÜŞTERİ DAVRANIŞLARI</span><h1>Müşteri İlgisi</h1><p>Favoriye eklenen ürünleri ve ilgilenen müşterileri ürün bazında inceleyin.</p></div><button class="btn secondary" (click)="load()">Yenile</button></div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    <div class="favorite-summary-grid">
      <div class="card"><span class="favorite-summary-icon"><app-icon name="heart" [filled]="true" /></span><span><strong>{{ data.summary?.totalFavorites || 0 }}</strong><small>Toplam favori hareketi</small></span></div>
      <div class="card"><span class="favorite-summary-icon customers"><app-icon name="users" /></span><span><strong>{{ data.summary?.interestedCustomers || 0 }}</strong><small>İlgilenen müşteri</small></span></div>
      <div class="card"><span class="favorite-summary-icon products"><app-icon name="package" /></span><span><strong>{{ data.summary?.favoritedProducts || 0 }}</strong><small>Favorilenen ürün</small></span></div>
    </div>
    <div class="favorite-toolbar card"><div class="review-search"><app-icon name="search" [size]="17" /><input [(ngModel)]="search" placeholder="Ürün, kategori veya müşteri ara"><button type="button" (click)="search=''">Temizle</button></div><span>{{ filteredProducts.length }} ürün gösteriliyor</span></div>
    <div class="favorite-insight-layout">
      <section class="card favorite-product-panel">
        <header><div><span>ÜRÜN BAZINDA</span><h2>Favorilenen Ürünler</h2></div></header>
        <div class="favorite-product-list">
          @for (product of filteredProducts; track product.id) {
            <article [class.open]="expandedId === product.id">
              <button type="button" class="favorite-product-row" (click)="expandedId = expandedId === product.id ? '' : product.id">
                @if (product.imageUrl) { <img [src]="product.imageUrl" [alt]="product.name"> } @else { <span class="favorite-product-placeholder">✦</span> }
                <span class="favorite-product-name"><strong>{{ product.name }}</strong><small>{{ product.categoryName || 'Kategorisiz' }} · Son eklenme {{ product.lastFavoritedAt | date:'dd.MM.yyyy HH:mm' }}</small></span>
                <span class="favorite-count"><app-icon name="heart" [size]="16" [filled]="true" /><strong>{{ product.favoriteCount }}</strong><small>müşteri</small></span>
                <app-icon [name]="expandedId === product.id ? 'chevron-up' : 'chevron-down'" [size]="17" />
              </button>
              @if (expandedId === product.id) {
                <div class="favorite-customer-list">
                  <div class="favorite-customer-heading"><strong>Favoriye ekleyen müşteriler</strong><a [routerLink]="['/admin/urunler', product.id]">Ürünü Düzenle</a></div>
                  @for (customer of product.customers || []; track customer.id) {
                    <div><span class="customer-avatar small">{{ initials(customer.name) }}</span><span><strong>{{ customer.name }}</strong><small>{{ customer.email }}</small></span><time>{{ customer.createdAt | date:'dd.MM.yyyy HH:mm' }}</time></div>
                  }
                </div>
              }
            </article>
          } @empty { <div class="dashboard-empty"><app-icon name="heart" [size]="30" /><p>Aramanızla eşleşen favori hareketi bulunamadı.</p></div> }
        </div>
      </section>
      <aside class="card favorite-recent-panel">
        <header><span>CANLI AKIŞ</span><h2>Son Favoriler</h2></header>
        <div class="favorite-recent-list">
          @for (item of filteredRecent; track $index) {
            <article><span class="customer-avatar small">{{ initials(item.customerName) }}</span><span><strong>{{ item.customerName }}</strong><p><b>{{ item.productName }}</b> ürününü favorilerine ekledi.</p><small>{{ item.createdAt | date:'dd.MM.yyyy HH:mm' }}</small></span></article>
          } @empty { <p class="muted">Henüz favori hareketi yok.</p> }
        </div>
      </aside>
    </div>
  `
})
export class AdminFavoritesPage implements OnInit {
  data: any = { summary: {}, products: [], recent: [] }; search = ''; expandedId = ''; error = '';
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  ngOnInit() { this.load(); }
  get filteredProducts() {
    const query = this.search.trim().toLocaleLowerCase('tr-TR');
    return (this.data.products || []).filter((product: any) => !query || `${product.name} ${product.categoryName || ''} ${(product.customers || []).map((customer: any) => `${customer.name} ${customer.email}`).join(' ')}`.toLocaleLowerCase('tr-TR').includes(query));
  }
  get filteredRecent() {
    const query = this.search.trim().toLocaleLowerCase('tr-TR');
    return (this.data.recent || []).filter((item: any) => !query || `${item.customerName} ${item.customerEmail} ${item.productName}`.toLocaleLowerCase('tr-TR').includes(query));
  }
  initials(name: string) { return String(name || '?').split(/\s+/).slice(0, 2).map(value => value[0]).join('').toUpperCase(); }
  async load() { this.error = ''; try { this.data = await firstValueFrom(this.api.get('/insights/favorites')); } catch (error: any) { this.error = error?.error?.message || 'Favori verileri yüklenemedi.'; } finally { this.cdr.detectChanges(); } }
}

@Component({
  standalone: true, imports: [FormsModule, DatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="admin-page-heading"><div><h1>Kuponlar</h1><p>Genel veya müşteriye özel indirim kuponları oluşturun ve yönetin.</p></div><button class="btn" (click)="showForm=!showForm">{{ showForm ? 'Vazgeç' : 'Yeni Kupon' }}</button></div>
    @if (error && !showForm) { <div class="alert danger">{{ error }}</div> }
    @if (showForm) { <form class="card coupon-admin-form" (ngSubmit)="save()"><h2 class="coupon-admin-form-title"><app-icon name="ticket" /> Yeni Kupon</h2>
      @if (error) { <div class="alert danger">{{ error }}</div> }
      <div class="coupon-form-grid"><label><span>Kupon kodu</span><input class="input" required [(ngModel)]="form.code" name="code" placeholder="YENI10"></label><label><span>İndirim türü</span><select class="input" [(ngModel)]="form.type" name="type"><option value="percentage">Yüzde (%)</option><option value="fixed">Sabit tutar (₺)</option></select></label><label><span>İndirim değeri</span><input class="input" type="number" min="0.01" required [(ngModel)]="form.value" name="value"></label><label><span>Minimum sepet</span><input class="input" type="number" min="0" [(ngModel)]="form.minSubtotal" name="minSubtotal"></label><label><span>Toplam kullanım limiti</span><input class="input" type="number" min="1" [(ngModel)]="form.maxUses" name="maxUses" placeholder="Sınırsız"></label><label><span>Kişi başı limit</span><input class="input" type="number" min="1" [(ngModel)]="form.perCustomerLimit" name="perCustomerLimit" placeholder="Sınırsız"></label><label><span>Başlangıç</span><input class="input" type="datetime-local" [(ngModel)]="form.startsAt" name="startsAt"></label><label><span>Bitiş</span><input class="input" type="datetime-local" [(ngModel)]="form.expiresAt" name="expiresAt"></label></div>
      <div class="coupon-scope-picker"><label [class.active]="form.scope==='public'"><input type="radio" name="scope" value="public" [(ngModel)]="form.scope"><span><strong>Herkese Açık</strong><small>Tüm ziyaretçiler kullanabilir.</small></span></label><label [class.active]="form.scope==='assigned'"><input type="radio" name="scope" value="assigned" [(ngModel)]="form.scope"><span><strong>Belirli Müşteriler</strong><small>Yalnızca seçilen hesaplar kullanabilir.</small></span></label></div>
      @if (form.scope === 'assigned') { <div class="coupon-customer-picker"><div class="coupon-customer-search"><app-icon name="search" [size]="16" /><input [(ngModel)]="customerSearch" name="customerSearch" placeholder="Müşteri ara"></div><div class="coupon-customer-list">@for (customer of filteredCustomers; track customer.id) { <label><input type="checkbox" [checked]="form.customerIds.includes(customer.id)" (change)="toggleCustomer(customer.id)"><span><strong>{{ customer.name }}</strong><small>{{ customer.email }}</small></span>@if (!customer.active) { <em>Pasif</em> }</label> }</div><small>{{ form.customerIds.length }} müşteri seçildi.</small></div> }
      <div class="coupon-form-actions"><button class="btn" [disabled]="saving">{{ saving ? 'Oluşturuluyor...' : 'Kuponu Oluştur' }}</button></div>
    </form> }
    <div class="card coupon-admin-list">@for (coupon of coupons; track coupon.id) { <article><span class="coupon-list-code"><strong>{{ coupon.code }}</strong><small>{{ coupon.scope === 'assigned' ? 'Müşteriye özel' : 'Herkese açık' }}</small></span><strong>{{ coupon.type === 'percentage' ? '%' + coupon.value : money(coupon.value) }}</strong><span class="coupon-list-meta"><span>{{ coupon.usedCount }} / {{ coupon.maxUses || '∞' }} kullanım</span><span>{{ coupon.expiresAt ? (coupon.expiresAt | date:'dd.MM.yyyy') : 'Süresiz' }}</span></span><span [class]="coupon.active ? 'badge success' : 'badge warning'">{{ coupon.active ? 'Aktif' : 'Pasif' }}</span><span class="coupon-list-actions"><button class="btn secondary sm" (click)="toggleActive(coupon)">{{ coupon.active ? 'Pasifleştir' : 'Aktifleştir' }}</button><button class="btn danger sm" (click)="remove(coupon)">Sil</button></span></article> } @empty { <p class="ops-empty muted">Henüz kupon yok.</p> }</div>
  `
})
export class AdminCouponsPage implements OnInit {
  coupons: any[] = []; customers: any[] = []; showForm = false; saving = false; error = ''; customerSearch = '';
  form: any = this.emptyForm(); readonly money = money;
  get filteredCustomers() { const q = this.customerSearch.toLocaleLowerCase('tr-TR'); return this.customers.filter(x => !q || `${x.name} ${x.email}`.toLocaleLowerCase('tr-TR').includes(q)); }
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  ngOnInit() { this.load(); }
  emptyForm() { return { code: '', type: 'percentage', value: null, minSubtotal: 0, maxUses: null, perCustomerLimit: null, startsAt: '', expiresAt: '', scope: 'public', customerIds: [] }; }
  async load() { this.error = ''; try { const [coupons, customers]: any[] = await Promise.all([firstValueFrom(this.api.get('/coupons')), firstValueFrom(this.api.get('/coupons/customers'))]); this.coupons = coupons; this.customers = customers; } catch (error: any) { this.error = error?.error?.message || 'Kuponlar yüklenemedi.'; } finally { this.cdr.detectChanges(); } }
  toggleCustomer(id: string) { this.form.customerIds = this.form.customerIds.includes(id) ? this.form.customerIds.filter((x: string) => x !== id) : [...this.form.customerIds, id]; }
  async save() { this.saving = true; this.error = ''; try { await firstValueFrom(this.api.post('/coupons', { ...this.form, value: Number(this.form.value), minSubtotal: Number(this.form.minSubtotal || 0), maxUses: this.form.maxUses ? Number(this.form.maxUses) : null, perCustomerLimit: this.form.perCustomerLimit ? Number(this.form.perCustomerLimit) : null, startsAt: this.form.startsAt || null, expiresAt: this.form.expiresAt || null })); this.form = this.emptyForm(); this.showForm = false; await this.load(); } catch (error: any) { this.error = error?.error?.message || 'Kupon oluşturulamadı.'; } finally { this.saving = false; this.cdr.detectChanges(); } }
  async toggleActive(coupon: any) { await firstValueFrom(this.api.put(`/coupons/${coupon.id}`, { active: !coupon.active })); await this.load(); }
  async remove(coupon: any) { if (!confirm(`${coupon.code} kuponu kalıcı olarak silinsin mi?`)) return; await firstValueFrom(this.api.delete(`/coupons/${coupon.id}`)); await this.load(); }
}

@Component({
  standalone: true, imports: [FormsModule, DatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="admin-page-heading"><div><h1>Yorumlar</h1><p>Müşteri yorumlarını inceleyin, onaylayın veya reddedin.</p></div><button class="btn secondary" (click)="load()">Yenile</button></div>
    <div class="review-admin-toolbar"><div class="review-status-tabs">@for (tab of tabs; track tab[0]) { <button [class.active]="status===tab[0]" (click)="status=tab[0]; load()">{{ tab[1] }}</button> }</div><div class="review-search"><app-icon name="search" [size]="17" /><input [(ngModel)]="search" (keyup.enter)="load()" placeholder="Ürün, müşteri veya e-posta ara"><button (click)="load()">Ara</button></div></div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    <div class="review-admin-list">@for (review of reviews; track review.id) { <article class="card review-admin-card"><div class="review-admin-heading"><span><strong>{{ review.productName }}</strong><small>{{ review.customerName }} · {{ review.customerEmail }}</small></span><span [class]="'badge ' + statusBadge(review.status)">{{ statusLabel(review.status) }}</span></div><div class="review-admin-rating"><strong>{{ stars(review.rating) }}</strong>@if (review.verifiedPurchase) { <span>✓ Doğrulanmış alışveriş</span> }</div><p class="review-admin-comment">{{ review.comment }}</p>@if (review.moderationNote) { <p class="review-moderation-note">{{ review.moderationNote }}</p> }<footer class="review-admin-footer"><time>{{ review.createdAt | date:'dd.MM.yyyy HH:mm' }}</time><div>@if (review.status !== 'approved') { <button class="btn sm" (click)="moderate(review, 'approved')">Onayla</button> }@if (review.status !== 'rejected') { <button class="btn secondary sm" (click)="moderate(review, 'rejected')">Reddet</button> }<button class="btn danger sm" (click)="remove(review)">Sil</button></div></footer></article> } @empty { <p class="muted">Bu durumda yorum bulunamadı.</p> }</div>
  `
})
export class AdminReviewsPage implements OnInit {
  reviews: any[] = []; status = ''; search = ''; error = ''; readonly tabs = [['', 'Tümü'], ['pending', 'Bekleyen'], ['approved', 'Onaylı'], ['rejected', 'Reddedilen']];
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  ngOnInit() { this.load(); }
  async load() { this.error = ''; try { this.reviews = await firstValueFrom(this.api.get<any[]>('/reviews', { status: this.status, search: this.search })); } catch (error: any) { this.error = error?.error?.message || 'Yorumlar yüklenemedi.'; } finally { this.cdr.detectChanges(); } }
  stars(value: number) { return '★'.repeat(value) + '☆'.repeat(5 - value); }
  statusLabel(value: string) { return value === 'approved' ? 'Onaylı' : value === 'rejected' ? 'Reddedildi' : 'Bekliyor'; }
  statusBadge(value: string) { return value === 'approved' ? 'success' : value === 'rejected' ? 'danger' : 'warning'; }
  async moderate(review: any, status: string) { const note = prompt(status === 'rejected' ? 'Red nedeni (isteğe bağlı):' : 'Moderasyon notu (isteğe bağlı):') || ''; await firstValueFrom(this.api.put(`/reviews/${review.id}/moderation`, { status, note })); await this.load(); }
  async remove(review: any) { if (!confirm('Bu yorum kalıcı olarak silinsin mi?')) return; await firstValueFrom(this.api.delete(`/reviews/${review.id}`)); await this.load(); }
}
