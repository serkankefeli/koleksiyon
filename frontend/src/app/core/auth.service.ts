import { Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly customer = signal<any>(null);
  readonly admin = signal<any>(null);
  readonly customerLoading = signal(false);
  readonly adminLoading = signal(false);

  constructor(
    private readonly api: ApiService,
    private readonly router: Router
  ) {
    window.addEventListener('customer-auth-invalid', () => this.customer.set(null));
  }

  async refreshCustomer() {
    this.customerLoading.set(true);
    try {
      const user = await firstValueFrom(this.api.get('/customer-auth/me'));
      this.customer.set(user);
      return user;
    } catch {
      this.clearCustomer();
      return null;
    } finally {
      this.customerLoading.set(false);
    }
  }

  async customerLogin(email: string, password: string) {
    const data: any = await firstValueFrom(this.api.post('/customer-auth/login', { email, password }));
    this.customer.set(data.user);
    return data.user;
  }

  async customerRegister(payload: any) {
    const data: any = await firstValueFrom(this.api.post('/customer-auth/register', payload));
    if (data.user) {
      this.customer.set(data.user);
    }
    return data;
  }

  async customerLogout(all = false) {
    try {
      await firstValueFrom(this.api.post(all ? '/customer-auth/logout-all' : '/customer-auth/logout'));
    } catch {}
    this.clearCustomer();
    await this.router.navigateByUrl('/');
  }

  async refreshAdmin() {
    this.adminLoading.set(true);
    try {
      const user = await firstValueFrom(this.api.get('/auth/me'));
      this.admin.set(user);
      return user;
    } catch {
      this.clearAdmin();
      return null;
    } finally {
      this.adminLoading.set(false);
    }
  }

  async adminLogin(email: string, password: string) {
    const data: any = await firstValueFrom(this.api.post('/auth/login', { email, password }));
    this.admin.set(data.user);
    return data.user;
  }

  async adminLogout() {
    try {
      await firstValueFrom(this.api.post('/auth/logout'));
    } catch {}
    this.clearAdmin();
    await this.router.navigateByUrl('/admin/login');
  }

  private clearCustomer() {
    this.customer.set(null);
  }

  private clearAdmin() {
    this.admin.set(null);
  }
}
