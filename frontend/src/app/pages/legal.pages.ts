import { Component, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { ContentService } from '../core/content.service';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<article class="legal-page"><h1>{{ title }}</h1><div class="contract-html" [innerHTML]="content"></div></article>`
})
export class ContentPage {
  title = ''; content = '';
  constructor(route: ActivatedRoute, contentService: ContentService) {
    const slug = route.snapshot.data['slug'];
    this.title = route.snapshot.data['title'];
    this.content = contentService.get(slug);
  }
}

@Component({
  standalone: true, imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="legal-page"><h1>İletişim</h1><div class="contract-html contact-intro" [innerHTML]="content"></div><form class="card contact-form" (ngSubmit)="submit()"><input class="input" required [(ngModel)]="form.name" name="name" placeholder="Ad Soyad"><input class="input" type="email" required [(ngModel)]="form.email" name="email" placeholder="E-posta"><textarea class="input" required [(ngModel)]="form.message" name="message" rows="6" placeholder="Mesajınız"></textarea>@if (message) { <p class="success">{{ message }}</p> }@if (error) { <p class="danger">{{ error }}</p> }<button class="btn">Gönder</button></form></div>`
})
export class ContactPage {
  form = { name: '', email: '', message: '' }; message = ''; error = '';
  content = '';
  constructor(private readonly api: ApiService, contentService: ContentService) {
    this.content = contentService.get('iletisim');
  }
  async submit() {
    this.message = ''; this.error = '';
    try {
      const data: any = await firstValueFrom(this.api.post('/contact', this.form));
      this.message = data.message; this.form = { name: '', email: '', message: '' };
    } catch (error: any) {
      this.error = error?.error?.message || 'Mesaj gönderilemedi.';
    }
  }
}
