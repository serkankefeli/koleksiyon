import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CookieConsentService } from '../core/cookie-consent.service';

@Component({
  selector: 'app-cookie-consent',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (consent.visible()) {
      @if (!consent.managing()) {
        <section class="cookie-banner" role="dialog" aria-live="polite" aria-label="Çerez tercihleri">
          <div class="cookie-banner-icon">🍪</div>
          <div class="cookie-banner-copy">
            <strong>Gizliliğiniz sizin kontrolünüzde</strong>
            <p>Siteyi çalıştırmak için gerekli çerezleri kullanıyoruz. İşlevsel, analiz ve pazarlama çerezleri yalnızca izninizle etkinleşir. <a routerLink="/gizlilik-politikasi">Politikayı inceleyin</a>.</p>
          </div>
          <div class="cookie-banner-actions">
            <button type="button" class="btn ghost sm" (click)="consent.rejectOptional()">Sadece Gerekli</button>
            <button type="button" class="btn secondary sm" (click)="consent.showDetails()">Tercihleri Yönet</button>
            <button type="button" class="btn sm" (click)="consent.acceptAll()">Tümünü Kabul Et</button>
          </div>
        </section>
      } @else {
        <div class="cookie-modal-backdrop">
          <section class="cookie-modal card" role="dialog" aria-modal="true" aria-labelledby="cookie-title">
            <header><div><span>GİZLİLİK MERKEZİ</span><h2 id="cookie-title">Çerez tercihlerinizi yönetin</h2></div></header>
            <p>İsteğe bağlı kategorileri dilediğiniz zaman değiştirebilirsiniz. Gerekli çerezler güvenli giriş, sepet ve temel site işlevleri için her zaman aktiftir.</p>
            <div class="cookie-category-list">
              <article>
                <div><strong>Gerekli çerezler</strong><small>Güvenlik, oturum, sepet ve tercih kaydı.</small></div>
                <span class="cookie-always-on">Her zaman aktif</span>
              </article>
              <article>
                <div><strong>İşlevsel çerezler</strong><small>Kişiselleştirilmiş görünüm ve kullanım kolaylığı.</small></div>
                <button type="button" class="cookie-switch" [class.active]="functional" (click)="functional=!functional" [attr.aria-pressed]="functional"><span></span></button>
              </article>
              <article>
                <div><strong>Analiz çerezleri</strong><small>Site kullanımını anonim istatistiklerle geliştirmemize yardımcı olur.</small></div>
                <button type="button" class="cookie-switch" [class.active]="analytics" (click)="analytics=!analytics" [attr.aria-pressed]="analytics"><span></span></button>
              </article>
              <article>
                <div><strong>Pazarlama çerezleri</strong><small>İlgi alanına uygun kampanya ve reklam ölçümünü destekler.</small></div>
                <button type="button" class="cookie-switch" [class.active]="marketing" (click)="marketing=!marketing" [attr.aria-pressed]="marketing"><span></span></button>
              </article>
            </div>
            <footer>
              <a routerLink="/gizlilik-politikasi">Gizlilik ve çerez politikası</a>
              <div><button type="button" class="btn ghost" (click)="consent.rejectOptional()">Tümünü Reddet</button><button type="button" class="btn" (click)="save()">Seçimlerimi Kaydet</button></div>
            </footer>
          </section>
        </div>
      }
    }
  `
})
export class CookieConsentComponent {
  functional = this.consent.preferences().functional;
  analytics = this.consent.preferences().analytics;
  marketing = this.consent.preferences().marketing;

  constructor(readonly consent: CookieConsentService) {}

  save() {
    this.consent.saveSelection({
      functional: this.functional,
      analytics: this.analytics,
      marketing: this.marketing,
    });
  }
}
