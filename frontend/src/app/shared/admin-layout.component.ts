import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { IconComponent } from './icon.component';

const ADMIN_NAV = [
  ['/admin/yoneticiler', 'Yöneticiler'],
  ['/admin', 'Panel'],
  ['/admin/urunler', 'Ürünler'],
  ['/admin/pazar-yeri', 'Pazar Yeri'],
  ['/admin/kategoriler', 'Kategoriler'],
  ['/admin/siparisler', 'Siparişler'],
  ['/admin/iade-talepleri', 'İade Talepleri'],
  ['/admin/stok-bildirimleri', 'Stok Bildirimleri'],
  ['/admin/musteriler', 'Müşteriler'],
  ['/admin/musteri-ilgisi', 'Müşteri İlgisi'],
  ['/admin/mesajlar', 'İletişim Mesajları'],
  ['/admin/kuponlar', 'Kuponlar'],
  ['/admin/yorumlar', 'Yorumlar'],
  ['/admin/blog', 'Blog'],
  ['/admin/sayfalar', 'Sayfa İçerikleri'],
  ['/admin/operasyon-kayitlari', 'Operasyon Kayıtları'],
  ['/admin/navbar', 'Navbar'],
  ['/admin/kargo', 'Kargo'],
  ['/admin/ayarlar', 'Ayarlar']
];

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="admin-shell">
      <header class="admin-mobile-header">
        <strong>✦ koleksiyon.me</strong>
        <button type="button" (click)="menuOpen.set(!menuOpen())" aria-label="Menüyü aç veya kapat"><app-icon [name]="menuOpen() ? 'x' : 'menu'" [size]="23" /></button>
      </header>
      @if (menuOpen()) { <button class="admin-sidebar-backdrop" aria-label="Menüyü kapat" (click)="menuOpen.set(false)"></button> }
      <aside class="admin-sidebar" [class.open]="menuOpen()">
        <div class="admin-brand">✦ koleksiyon.me</div>
        <nav class="admin-nav">
          @for (item of nav; track item[0]) {
            <a [routerLink]="item[0]" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: item[0] === '/admin' }"
               class="admin-nav-link" (click)="menuOpen.set(false)">{{ item[1] }}</a>
          }
        </nav>
        <button type="button" class="admin-logout-button" (click)="auth.adminLogout()"><app-icon name="logout" [size]="17" /><span>Çıkış Yap</span></button>
      </aside>
      <main class="admin-main"><router-outlet /></main>
    </div>
  `
})
export class AdminLayoutComponent {
  readonly menuOpen = signal(false);
  readonly nav = ADMIN_NAV;

  constructor(readonly auth: AuthService) {}
}
