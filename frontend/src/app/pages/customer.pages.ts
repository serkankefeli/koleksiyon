import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { WishlistService } from '../core/wishlist.service';
import { ProductCardComponent } from '../shared/product-card.component';
import { OrderSummaryComponent } from './storefront.pages';
import { IconComponent } from '../shared/icon.component';

const errorText = (error: any, fallback: string) => error?.error?.message || fallback;

@Component({
  standalone: true, imports: [FormsModule, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<section class="auth-page">
    <div class="auth-card card">
      <div class="auth-heading">
        <span class="auth-icon" aria-hidden="true"><app-icon name="user" [size]="23" /></span>
        <div><span class="auth-eyebrow">ÜYE GİRİŞİ</span><h1>Tekrar hoş geldiniz</h1></div>
      </div>
      <p class="muted">Siparişlerinizi, kuponlarınızı ve favorilerinizi tek yerden yönetin.</p>
      <form (ngSubmit)="submit()">
        <label><span>E-posta adresi</span><input class="input" type="email" autocomplete="email" required [(ngModel)]="email" name="email" placeholder="ornek@eposta.com"></label>
        <label><span>Şifre</span><input class="input" type="password" autocomplete="current-password" required [(ngModel)]="password" name="password" placeholder="Şifreniz"></label>
        @if (error) { <div class="auth-error" role="alert" aria-live="assertive"><strong>Giriş yapılamadı</strong><span>{{ error }}</span></div> }
        <button class="btn full auth-submit" [disabled]="loading">{{ loading ? 'Giriş yapılıyor...' : 'Giriş Yap' }}</button>
      </form>
      <div class="auth-links"><a routerLink="/hesap/sifremi-unuttum">Şifremi unuttum</a><span>Hesabınız yok mu? <a routerLink="/hesap/kayit">Hesap oluştur</a></span></div>
    </div>
  </section>`
})
export class CustomerLoginPage {
  email = ''; password = ''; error = ''; loading = false;
  constructor(private readonly auth: AuthService, private readonly wishlist: WishlistService, private readonly router: Router, private readonly cdr: ChangeDetectorRef) {}
  async submit() {
    this.loading = true; this.error = '';
    try {
      await this.auth.customerLogin(this.email.trim(), this.password);
      await this.wishlist.load();
      await this.router.navigateByUrl('/hesap');
    } catch (error: any) {
      if (error?.error?.code === 'ADMIN_ACCOUNT') {
        try {
          await this.auth.adminLogin(this.email.trim(), this.password);
          await this.router.navigateByUrl('/admin');
          return;
        } catch (adminError) {
          this.error = errorText(adminError, 'Yönetici girişi yapılamadı.');
          return;
        }
      }
      this.error = errorText(error, 'Giriş yapılamadı. Lütfen bilgilerinizi kontrol edin.');
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }
}

@Component({
  standalone: true, imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="auth-card card"><h1>Hesap Oluştur</h1><form (ngSubmit)="submit()"><input class="input" required [(ngModel)]="form.name" name="name" placeholder="Ad Soyad"><input class="input" type="email" required [(ngModel)]="form.email" name="email" placeholder="E-posta"><input class="input" [(ngModel)]="form.phone" name="phone" placeholder="Telefon"><input class="input" type="password" minlength="8" required [(ngModel)]="form.password" name="password" placeholder="Şifre (en az 8 karakter)">@if (error) { <p class="danger">{{ error }}</p> }@if (message) { <p class="success">{{ message }}</p> }<button class="btn full">Kayıt Ol</button></form><a routerLink="/hesap/giris">Zaten hesabınız var mı?</a></div>`
})
export class CustomerRegisterPage {
  form: any = { name: '', email: '', phone: '', password: '' }; error = ''; message = '';
  constructor(private readonly auth: AuthService, private readonly router: Router) {}
  async submit() { try { const data: any = await this.auth.customerRegister(this.form); if (data.token) await this.router.navigateByUrl('/hesap'); else this.message = data.message || 'Doğrulama bağlantısı e-posta adresinize gönderildi.'; } catch (error) { this.error = errorText(error, 'Kayıt oluşturulamadı.'); } }
}

@Component({
  standalone: true, imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="auth-card card"><h1>Şifremi Unuttum</h1><p class="muted">E-posta adresinize şifre yenileme bağlantısı gönderelim.</p><form (ngSubmit)="submit()"><input class="input" type="email" required [(ngModel)]="email" name="email" placeholder="E-posta">@if (message) { <p class="success">{{ message }}</p> }@if (error) { <p class="danger">{{ error }}</p> }<button class="btn full">Bağlantı Gönder</button></form><a routerLink="/hesap/giris">Girişe dön</a></div>`
})
export class ForgotPasswordPage {
  email = ''; message = ''; error = '';
  constructor(private readonly api: ApiService) {}
  async submit() { try { const data: any = await firstValueFrom(this.api.post('/customer-auth/forgot-password', { email: this.email })); this.message = data.message; } catch (error) { this.error = errorText(error, 'İşlem tamamlanamadı.'); } }
}

@Component({
  standalone: true, imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="auth-card card"><h1>Yeni Şifre</h1><form (ngSubmit)="submit()"><input class="input" type="password" minlength="8" required [(ngModel)]="password" name="password" placeholder="Yeni şifre"><input class="input" type="password" required [(ngModel)]="confirmation" name="confirmation" placeholder="Yeni şifre tekrar">@if (message) { <p class="success">{{ message }}</p> }@if (error) { <p class="danger">{{ error }}</p> }<button class="btn full">Şifreyi Güncelle</button></form>@if (message) { <a routerLink="/hesap/giris">Giriş Yap</a> }</div>`
})
export class ResetPasswordPage {
  password = ''; confirmation = ''; message = ''; error = '';
  constructor(private readonly api: ApiService, private readonly route: ActivatedRoute) {}
  async submit() { if (this.password !== this.confirmation) { this.error = 'Şifreler eşleşmiyor.'; return; } try { const data: any = await firstValueFrom(this.api.post('/customer-auth/reset-password', { token: this.route.snapshot.queryParamMap.get('token'), password: this.password })); this.message = data.message; } catch (error) { this.error = errorText(error, 'Şifre güncellenemedi.'); } }
}

@Component({
  standalone: true, imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="auth-card card center"><h1>E-posta Doğrulama</h1><p [class]="error ? 'danger' : 'success'">{{ message || error || 'Doğrulanıyor...' }}</p>@if (message || error) { <a routerLink="/hesap/giris" class="btn">Giriş Yap</a> }</div>`
})
export class VerifyEmailPage implements OnInit {
  message = ''; error = '';
  constructor(private readonly api: ApiService, private readonly route: ActivatedRoute) {}
  async ngOnInit() { try { const data: any = await firstValueFrom(this.api.post('/customer-auth/verify-email', { token: this.route.snapshot.queryParamMap.get('token') })); this.message = data.message; } catch (error) { this.error = errorText(error, 'Bağlantı geçersiz veya süresi dolmuş.'); } }
}

@Component({
  standalone: true, imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="account-overview">@if (loading) { <p>Yükleniyor...</p> } @else {
    <section class="account-stat-grid"><div class="card"><small>Toplam Sipariş</small><strong>{{ data.orderCount || 0 }}</strong></div><div class="card"><small>Favoriler</small><strong>{{ data.wishlistCount || 0 }}</strong></div><div class="card"><small>Aktif Kuponlar</small><strong>{{ data.coupons?.length || 0 }}</strong></div></section>
    @if (data.coupons?.length) { <section><h2>Kuponlarım</h2><div class="coupon-grid">@for (coupon of data.coupons; track coupon.id) { <div class="card coupon-card"><strong>{{ coupon.code }}</strong><p>{{ coupon.discountType === 'percentage' ? '%' + coupon.discountValue : '₺' + coupon.discountValue }} indirim</p></div> }</div></section> }
    @if (data.recommendedProducts?.length) { <section><h2>Bana Özel Ürünler</h2><div class="grid products">@for (product of data.recommendedProducts; track product.id) { <a class="card mini-product" [routerLink]="['/urun', product.slug]">{{ product.name }}</a> }</div></section> }
  }</div>`
})
export class AccountOverviewPage implements OnInit {
  data: any = {}; loading = true;
  constructor(private readonly api: ApiService) {}
  async ngOnInit() { try { this.data = await firstValueFrom(this.api.get('/customers/dashboard')); } catch {} finally { this.loading = false; } }
}

@Component({
  standalone: true, imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="account-section-head"><h2>Adreslerim</h2><button class="btn sm" (click)="editing = { label: '', address: '', city: '', district: '' }">Yeni Adres</button></div>
    @if (editing) { <form class="card address-form" (ngSubmit)="save()"><input class="input" required [(ngModel)]="editing.label" name="label" placeholder="Adres başlığı"><textarea class="input" required [(ngModel)]="editing.address" name="address" placeholder="Açık adres"></textarea><div class="two-cols"><input class="input" required [(ngModel)]="editing.city" name="city" placeholder="Şehir"><input class="input" [(ngModel)]="editing.district" name="district" placeholder="İlçe"></div><button class="btn">Kaydet</button><button type="button" class="btn secondary" (click)="editing = null">Vazgeç</button></form> }
    <div class="grid address-grid">@for (item of items; track item.id) { <article class="card"><h3>{{ item.label }}</h3><p>{{ item.address }}<br>{{ item.district }} / {{ item.city }}</p><button class="btn secondary sm" (click)="edit(item)">Düzenle</button><button class="btn danger sm" (click)="remove(item.id)">Sil</button></article> }</div>`
})
export class AddressesPage implements OnInit {
  items: any[] = []; editing: any;
  constructor(private readonly api: ApiService) {}
  async ngOnInit() { await this.load(); }
  async load() { try { this.items = await firstValueFrom(this.api.get<any[]>('/customers/addresses')); } catch {} }
  edit(item: any) { this.editing = { ...item }; }
  async save() { if (this.editing.id) await firstValueFrom(this.api.put(`/customers/addresses/${this.editing.id}`, this.editing)); else await firstValueFrom(this.api.post('/customers/addresses', this.editing)); this.editing = null; await this.load(); }
  async remove(id: string) { if (confirm('Adres silinsin mi?')) { await firstValueFrom(this.api.delete(`/customers/addresses/${id}`)); await this.load(); } }
}

@Component({
  standalone: true, imports: [OrderSummaryComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<h2>Siparişlerim</h2>@for (order of orders; track order.id) { <app-order-summary [order]="order" /> } @empty { <p class="muted">Henüz siparişiniz yok.</p> }`
})
export class OrderHistoryPage implements OnInit {
  orders: any[] = []; constructor(private readonly api: ApiService) {}
  async ngOnInit() { try { this.orders = await firstValueFrom(this.api.get<any[]>('/customers/orders')); } catch {} }
}

@Component({
  standalone: true,
  imports: [FormsModule, DatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="customer-return-heading"><div><h2>İade Taleplerim</h2><p>Uygun siparişleriniz için iade talebi oluşturabilir ve süreci takip edebilirsiniz.</p></div><button type="button" class="btn" (click)="formOpen=!formOpen" [disabled]="!eligibleOrders.length"><app-icon name="plus" [size]="16" /> Yeni Talep</button></div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    @if (success) { <div class="alert success">{{ success }}</div> }
    @if (formOpen) {
      <form class="card customer-return-form" (ngSubmit)="submit()">
        <div><span>YENİ İADE TALEBİ</span><h3>İade etmek istediğiniz siparişi seçin</h3></div>
        <label><span>Sipariş</span><select class="input" required [(ngModel)]="orderId" name="orderId"><option value="">Sipariş seçin</option>@for (order of eligibleOrders; track order.id) { <option [value]="order.id">{{ order.orderNumber }} · {{ order.createdAt | date:'dd.MM.yyyy' }} · {{ money(order.total) }}</option> }</select></label>
        <label><span>İade nedeni</span><textarea class="input" required minlength="10" maxlength="1000" rows="5" [(ngModel)]="reason" name="reason" placeholder="Ürünle ilgili yaşadığınız durumu en az 10 karakterle açıklayın."></textarea><small>{{ reason.length }}/1000</small></label>
        <div><button type="button" class="btn secondary" (click)="formOpen=false">Vazgeç</button><button class="btn" [disabled]="saving || !orderId || reason.trim().length < 10">{{ saving ? 'Gönderiliyor...' : 'Talebi Gönder' }}</button></div>
      </form>
    }
    <div class="customer-return-list">
      @for (item of returns; track item.id) {
        <article class="card">
          <header><span><small>TALEP #{{ shortId(item.id) }}</small><strong>{{ item.orderNumber }}</strong><em>{{ item.createdAt | date:'dd.MM.yyyy HH:mm' }}</em></span><b [class]="item.status">{{ labels[item.status] || item.status }}</b></header>
          <blockquote>{{ item.reason }}</blockquote>
          @if (item.adminNote) { <div class="customer-return-response"><app-icon name="message" [size]="17" /><span><small>Mağaza yanıtı</small><p>{{ item.adminNote }}</p></span></div> }
          <div class="customer-return-progress"><span class="done">Talep alındı</span><span [class.done]="item.status === 'approved' || item.status === 'completed'">{{ item.status === 'rejected' ? 'Reddedildi' : 'Onaylandı' }}</span><span [class.done]="item.status === 'completed'">İade tamamlandı</span></div>
        </article>
      } @empty { <div class="card customer-return-empty"><app-icon name="package" [size]="30" /><h3>Henüz iade talebiniz yok</h3><p>Uygun bir siparişiniz varsa “Yeni Talep” düğmesini kullanabilirsiniz.</p></div> }
    </div>
  `
})
export class CustomerReturnsPage implements OnInit {
  orders: any[] = []; returns: any[] = []; formOpen = false; orderId = ''; reason = ''; saving = false; error = ''; success = '';
  readonly money = (value: any) => `₺${Number(value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}`;
  readonly labels: any = { pending: 'İnceleniyor', approved: 'Onaylandı', rejected: 'Reddedildi', completed: 'Tamamlandı' };
  get eligibleOrders() { return this.orders.filter(order => order.paymentStatus === 'paid' && order.fulfillmentStatus !== 'cancelled' && !this.returns.some(item => item.orderId === order.id && ['pending', 'approved'].includes(item.status))); }
  constructor(private readonly api: ApiService, private readonly cdr: ChangeDetectorRef) {}
  async ngOnInit() { await this.load(); }
  shortId(id: string) { return String(id || '').split('-')[0].toUpperCase(); }
  async load() {
    this.error = '';
    try {
      [this.orders, this.returns] = await Promise.all([firstValueFrom(this.api.get<any[]>('/customers/orders')), firstValueFrom(this.api.get<any[]>('/returns/mine'))]);
    } catch (error: any) { this.error = errorText(error, 'İade bilgileri yüklenemedi.'); }
    finally { this.cdr.detectChanges(); }
  }
  async submit() {
    this.saving = true; this.error = ''; this.success = '';
    try {
      await firstValueFrom(this.api.post('/returns', { orderId: this.orderId, reason: this.reason }));
      this.formOpen = false; this.orderId = ''; this.reason = '';
      await this.load(); this.success = 'İade talebiniz alındı. Durumu bu ekrandan takip edebilirsiniz.';
    } catch (error: any) { this.error = errorText(error, 'İade talebi oluşturulamadı.'); }
    finally { this.saving = false; this.cdr.detectChanges(); }
  }
}

@Component({
  standalone: true, imports: [ProductCardComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<h2>Favorilerim</h2><div class="grid products">@for (product of products; track product.id) { <app-product-card [product]="product" /> } @empty { <p class="muted">Henüz favori ürününüz yok.</p> }</div>`
})
export class WishlistPage implements OnInit {
  products: any[] = []; constructor(private readonly api: ApiService) {}
  async ngOnInit() { try { this.products = await firstValueFrom(this.api.get<any[]>('/customers/wishlist')); } catch {} }
}
