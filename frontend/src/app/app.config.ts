import { ApplicationConfig, inject, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { provideRouter, Router, withComponentInputBinding, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth.interceptor';
import { ContentService } from './core/content.service';
import { SettingsService } from './core/settings.service';
import { SeoService } from './core/seo.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withXhr(), withInterceptors([authInterceptor])),
    provideAppInitializer(() => inject(SettingsService).load()),
    provideAppInitializer(() => inject(ContentService).load()),
    provideAppInitializer(() => inject(SeoService).initialize()),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
      // Mağaza sayfaları arasında galeri tarzı geçiş (View Transitions API). Destekleyen tarayıcılarda çalışır,
      // diğerlerinde sayfa her zamanki gibi anında değişir. Admin paneli ve "hareketi azalt" tercihi geçişsizdir.
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ transition }) => {
          const target = inject(Router).currentNavigation()?.finalUrl?.toString() || '';
          const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          if (reduced || location.pathname.startsWith('/admin') || target.startsWith('/admin')) transition.skipTransition();
        }
      })
    )
  ]
};
