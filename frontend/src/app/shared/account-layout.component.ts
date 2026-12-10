import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-account-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="account-shell">
      <div class="account-header">
        <div>
          <div class="account-eyebrow">ÜYE PANELİ</div>
          <h1>Merhaba, {{ auth.customer()?.name?.split(' ')?.[0] }}</h1>
          <p>Hesabını, siparişlerini ve sana özel fırsatları buradan yönetebilirsin.</p>
        </div>
        <button class="account-logout-button" (click)="auth.customerLogout()"><app-icon name="logout" [size]="17" /> Çıkış Yap</button>
      </div>
      <div class="account-tabs">
        <a routerLink="/hesap" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="account-tab"><app-icon name="grid" [size]="17" /> Genel Bakış</a>
        <a routerLink="/hesap/siparislerim" routerLinkActive="active" class="account-tab"><app-icon name="package" [size]="17" /> Siparişlerim</a>
        <a routerLink="/hesap/iadelerim" routerLinkActive="active" class="account-tab"><app-icon name="refresh" [size]="17" /> İadelerim</a>
        <a routerLink="/hesap/favorilerim" routerLinkActive="active" class="account-tab"><app-icon name="heart" [size]="17" /> Favorilerim</a>
        <a routerLink="/hesap/adreslerim" routerLinkActive="active" class="account-tab"><app-icon name="pin" [size]="17" /> Adreslerim</a>
      </div>
      <router-outlet />
    </div>
  `
})
export class AccountLayoutComponent {
  constructor(readonly auth: AuthService) {}
}
