import { ChangeDetectorRef, Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { IconComponent } from '../shared/icon.component';

@Component({
  standalone: true,
  imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="admin-page-heading"><div><span class="admin-eyebrow">ERİŞİM YÖNETİMİ</span><h1>Yönetici Kullanıcıları</h1><p>Admin hesaplarını, rollerini ve kendi profil bilgilerinizi yönetin.</p></div><button class="btn secondary" (click)="load()">Yenile</button></div>
    @if (error) { <div class="alert danger">{{ error }}</div> }
    @if (success) { <div class="alert success">{{ success }}</div> }
    <div class="admin-users-layout">
      <section class="card admin-profile-card">
        <header><div><span>BENİM HESABIM</span><h2>Profil ve parola</h2></div><span class="badge brand">{{ profile.adminRoleLabel || 'Yönetici' }}</span></header>
        <form (ngSubmit)="saveProfile()">
          <label>Ad soyad<input class="input" [(ngModel)]="profile.name" name="profileName" required></label>
          <label>E-posta<input class="input" type="email" [(ngModel)]="profile.email" name="profileEmail" required></label>
          <label>Telefon<input class="input" [(ngModel)]="profile.phone" name="profilePhone"></label>
          <div class="admin-password-divider"><span>Parola değiştirme (isteğe bağlı)</span></div>
          <label>Mevcut parola<input class="input" type="password" [(ngModel)]="profile.currentPassword" name="currentPassword" autocomplete="current-password"></label>
          <label>Yeni parola<input class="input" type="password" minlength="12" [(ngModel)]="profile.newPassword" name="newPassword" autocomplete="new-password" placeholder="En az 12 karakter"></label>
          <button class="btn full" [disabled]="profileSaving">{{ profileSaving ? 'Kaydediliyor...' : 'Profilimi Kaydet' }}</button>
        </form>
      </section>
      @if (canViewUsers) {
        <section class="card admin-users-card">
          <header class="admin-users-card-heading"><div><span>YÖNETİCİ EKİBİ</span><h2>Admin hesapları</h2></div>@if (canManageUsers) { <button class="btn" (click)="openCreate()">Yeni yönetici</button> }</header>
          <div class="review-search admin-users-search"><app-icon name="search" [size]="17" /><input [(ngModel)]="search" (keyup.enter)="load()" placeholder="Ad veya e-posta ara"><button type="button" (click)="load()">Ara</button></div>
          <div class="admin-users-list">@for (user of users; track user.id) { <article><span class="customer-avatar">{{ initials(user.name) }}</span><span class="admin-user-identity"><strong>{{ user.name }}</strong><small>{{ user.email }} · {{ user.adminRoleLabel }}</small></span><span [class]="user.active ? 'badge success' : 'badge danger'">{{ user.active ? 'Aktif' : 'Pasif' }}</span><span class="admin-user-actions">@if (canManageUsers && user.id !== auth.admin()?.id) { <button type="button" class="btn secondary sm" (click)="openEdit(user)">Düzenle</button><button type="button" class="btn sm" (click)="toggleActive(user)">{{ user.active ? 'Pasife al' : 'Aktifleştir' }}</button> }</span></article> } @empty { <p class="ops-empty muted">Yönetici hesabı bulunamadı.</p> }</div>
        </section>
      } @else {
        <section class="card admin-access-note"><app-icon name="users" [size]="28" /><h2>Yönetici listesi kısıtlı</h2><p>Bu hesap kendi profilini ve parolasını değiştirebilir. Diğer yönetici hesaplarını yalnızca Sahip rolü görebilir.</p></section>
      }
    </div>
    @if (editorOpen) { <div class="customer-detail-overlay" (click)="editorOpen=false"><section class="card admin-user-editor" (click)="$event.stopPropagation()"><header><div><span>YENİ HESAP</span><h2>{{ form.id ? 'Yönetici hesabını düzenle' : 'Yeni yönetici oluştur' }}</h2></div><button type="button" class="icon-danger-button" (click)="editorOpen=false">×</button></header><form (ngSubmit)="saveUser()"><label>Ad soyad<input class="input" [(ngModel)]="form.name" name="name" required></label><label>E-posta<input class="input" type="email" [(ngModel)]="form.email" name="email" required></label><label>Telefon<input class="input" [(ngModel)]="form.phone" name="phone"></label><label>Yetki rolü<select class="input" [(ngModel)]="form.adminRole" name="adminRole">@for (role of roles; track role.value) { <option [value]="role.value">{{ role.label }}</option> }</select></label><label>{{ form.id ? 'Yeni parola (isteğe bağlı)' : 'Parola' }}<input class="input" type="password" [(ngModel)]="form.password" name="password" minlength="12" [required]="!form.id" placeholder="En az 12 karakter"></label><label class="admin-checkbox"><input type="checkbox" [(ngModel)]="form.active" name="active"><span>Hesap aktif</span></label><div class="admin-user-editor-actions"><button type="button" class="btn secondary" (click)="editorOpen=false">Vazgeç</button><button class="btn" [disabled]="saving">{{ saving ? 'Kaydediliyor...' : 'Kaydet' }}</button></div></form></section></div> }
  `
})
export class AdminUsersPage implements OnInit {
  users: any[] = [];
  roles: any[] = [];
  search = '';
  error = '';
  success = '';
  editorOpen = false;
  saving = false;
  profileSaving = false;
  profile: any = { name: '', email: '', phone: '', adminRoleLabel: '', currentPassword: '', newPassword: '' };
  form: any = this.emptyForm();

  constructor(readonly api: ApiService, readonly auth: AuthService, private readonly cdr: ChangeDetectorRef) {}
  get canManageUsers() { return this.auth.admin()?.adminRole === 'owner'; }
  get canViewUsers() { return ['owner', 'admin'].includes(this.auth.admin()?.adminRole); }
  ngOnInit() { this.load(); }

  async load() {
    this.error = '';
    try {
      const profileData: any = await firstValueFrom(this.api.get('/admin-users/me'));
      this.profile = { ...this.profile, ...profileData.user, currentPassword: '', newPassword: '' };
      if (this.canViewUsers) {
        const data: any = await firstValueFrom(this.api.get('/admin-users', { search: this.search }));
        this.users = data.users || [];
        this.roles = data.roles || [];
      }
    } catch (error: any) { this.error = error?.error?.message || 'Yönetici hesapları yüklenemedi.'; }
    finally { this.cdr.detectChanges(); }
  }

  async saveProfile() {
    this.profileSaving = true; this.error = ''; this.success = '';
    try {
      const data: any = await firstValueFrom(this.api.put('/admin-users/me', { name: this.profile.name, email: this.profile.email, phone: this.profile.phone, currentPassword: this.profile.currentPassword, newPassword: this.profile.newPassword }));
      this.profile = { ...this.profile, ...data.user, currentPassword: '', newPassword: '' };
      this.auth.admin.set(data.user);
      this.success = data.message || 'Profil güncellendi.';
    } catch (error: any) { this.error = error?.error?.message || 'Profil güncellenemedi.'; }
    finally { this.profileSaving = false; this.cdr.detectChanges(); }
  }

  openCreate() { this.form = this.emptyForm(); this.editorOpen = true; }
  openEdit(user: any) { this.form = { ...user, password: '' }; this.editorOpen = true; }
  emptyForm() { return { id: '', name: '', email: '', phone: '', adminRole: 'admin', active: true, password: '' }; }
  initials(name: string) { return String(name || '?').split(/\s+/).slice(0, 2).map(value => value[0]).join('').toUpperCase(); }

  async saveUser() {
    this.saving = true; this.error = '';
    try {
      const data: any = this.form.id
        ? await firstValueFrom(this.api.put(`/admin-users/${this.form.id}`, this.form))
        : await firstValueFrom(this.api.post('/admin-users', this.form));
      this.success = data.message || 'Yönetici hesabı kaydedildi.';
      this.editorOpen = false;
      await this.load();
    } catch (error: any) { this.error = error?.error?.message || 'Yönetici hesabı kaydedilemedi.'; }
    finally { this.saving = false; this.cdr.detectChanges(); }
  }

  async toggleActive(user: any) {
    if (!confirm(`${user.name} hesabı ${user.active ? 'pasife alınsın' : 'aktifleştirilsin'} mi?`)) return;
    try {
      await firstValueFrom(this.api.put(`/admin-users/${user.id}`, { ...user, active: !user.active, password: '' }));
      await this.load();
    } catch (error: any) { this.error = error?.error?.message || 'Hesap durumu güncellenemedi.'; }
  }
}
