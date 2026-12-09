import { AfterViewInit, Directive, ElementRef, OnDestroy } from '@angular/core';

// Öğe ekrana girdiğinde galeri duvarına asılıyormuş gibi yumuşakça belirir.
// Aynı kapsayıcıdaki kardeşler sırayla (kademeli) gelir.
@Directive({ selector: '[appReveal]', standalone: true })
export class RevealDirective implements AfterViewInit, OnDestroy {
  private observer?: IntersectionObserver;

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  ngAfterViewInit() {
    const element = this.host.nativeElement;
    const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') return;

    // Kart bileşenlerinde kademe, bileşenin kendisinin kardeşleri arasındaki sırasına göre hesaplanır.
    const item = element.parentElement?.tagName.startsWith('APP-') ? element.parentElement : element;
    const index = item.parentElement ? Array.prototype.indexOf.call(item.parentElement.children, item) : 0;
    element.style.setProperty('--reveal-delay', `${(index % 6) * 80}ms`);
    element.classList.add('reveal');

    this.observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        element.classList.add('revealed');
        this.observer?.disconnect();
        // Belirme bitince sınıflar kaldırılır; kartın kendi hover geçişleri gecikmesiz çalışsın.
        const delay = parseInt(element.style.getPropertyValue('--reveal-delay'), 10) || 0;
        setTimeout(() => { element.classList.remove('reveal', 'revealed'); element.style.removeProperty('--reveal-delay'); }, delay + 1000);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    this.observer.observe(element);
  }

  ngOnDestroy() { this.observer?.disconnect(); }
}
