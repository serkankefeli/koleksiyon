import { DOCUMENT } from '@angular/common';
import { Inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

type SeoPage = {
  title: string;
  description: string;
  path?: string;
  image?: string;
  type?: 'website' | 'product' | 'article';
  robots?: string;
};

@Injectable({ providedIn: 'root' })
export class SeoService {
  private organization: any = null;
  private pageNodes: any[] = [];
  private readonly defaultTitle = 'koleksiyon.me — Tesbih, Tablo ve Hobi Ürünleri';
  private readonly defaultDescription = 'El yapımı tesbihler, özgün tablolar ve hobi ürünleri. Güvenli ödeme ve özenli paketlemeyle kapınıza gelsin.';

  constructor(
    private readonly title: Title,
    private readonly meta: Meta,
    private readonly router: Router,
    @Inject(DOCUMENT) private readonly document: Document
  ) {
    this.router.events.pipe(filter(event => event instanceof NavigationEnd)).subscribe(event => {
      this.applyRouteDefaults((event as NavigationEnd).urlAfterRedirects);
    });
  }

  initialize() {
    this.applyRouteDefaults(this.router.url || '/');
  }

  setOrganization(settings: any) {
    const origin = this.origin();
    const logo = this.absolute(settings?.siteLogo);
    this.organization = {
      '@type': 'OnlineStore',
      '@id': `${origin}/#organization`,
      name: settings?.companyName || 'koleksiyon.me',
      url: origin,
      ...(logo ? { logo: { '@type': 'ImageObject', url: logo } } : {}),
      ...(settings?.companyPhone ? { telephone: settings.companyPhone } : {}),
      ...(settings?.companyEmail ? { email: settings.companyEmail } : {}),
      ...(settings?.companyAddress ? {
        address: { '@type': 'PostalAddress', streetAddress: settings.companyAddress, addressCountry: 'TR' }
      } : {})
    };
    this.renderJsonLd();
  }

  setProduct(product: any) {
    const path = `/urun/${product.slug}`;
    const image = this.absolute((product.images || []).find((item: any) => item.isPrimary && item.mediaType !== 'video')?.url
      || (product.images || []).find((item: any) => item.mediaType !== 'video')?.url);
    const prices = (product.variants || []).map((variant: any) => Number(variant.price)).filter(Number.isFinite);
    const stock = Number(product.totalStock || 0);
    const description = this.plain(product.description, 260) || `${product.name} ürününü koleksiyon.me güvencesiyle inceleyin.`;

    const offer = prices.length ? {
      '@type': 'AggregateOffer',
      priceCurrency: 'TRY',
      lowPrice: Math.min(...prices),
      highPrice: Math.max(...prices),
      offerCount: prices.length,
      availability: stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: this.absolute(path)
    } : undefined;

    const productNode: any = {
      '@type': 'Product',
      '@id': `${this.absolute(path)}#product`,
      name: product.name,
      description,
      url: this.absolute(path),
      brand: { '@type': 'Brand', name: 'koleksiyon.me' },
      ...(product.variants?.[0]?.sku ? { sku: product.variants[0].sku } : {}),
      ...(image ? { image: [image] } : {}),
      ...(product.categoryName ? { category: product.categoryName } : {}),
      ...(offer ? { offers: offer } : {})
    };
    if (Number(product.reviewCount) > 0 && Number(product.avgRating) > 0) {
      productNode.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: Number(product.avgRating),
        reviewCount: Number(product.reviewCount),
        bestRating: 5,
        worstRating: 1
      };
    }

    this.pageNodes = [
      productNode,
      this.breadcrumb([
        ['Ana Sayfa', '/'],
        ['Ürünler', '/urunler'],
        ...(product.categoryName ? [[product.categoryName, `/urunler?category=${encodeURIComponent(product.categorySlug || '')}`]] : []),
        [product.name, path]
      ])
    ];
    this.apply({ title: `${product.name} | koleksiyon.me`, description, path, image, type: 'product' });
  }

  setArticle(post: any) {
    const path = `/blog/${post.slug}`;
    const image = this.absolute(post.coverImage);
    const description = this.plain(post.seoDescription || post.excerpt || post.content, 300);
    this.pageNodes = [
      {
        '@type': 'BlogPosting',
        '@id': `${this.absolute(path)}#article`,
        headline: post.seoTitle || post.title,
        name: post.title,
        description,
        url: this.absolute(path),
        mainEntityOfPage: this.absolute(path),
        datePublished: post.publishedAt || post.createdAt,
        dateModified: post.updatedAt,
        author: { '@type': 'Organization', name: post.authorName || 'koleksiyon.me', url: this.origin() },
        publisher: { '@id': `${this.origin()}/#organization` },
        ...(image ? { image: [image] } : {}),
        ...(post.category ? { articleSection: post.category } : {})
      },
      this.breadcrumb([['Ana Sayfa', '/'], ['Blog', '/blog'], [post.title, path]])
    ];
    this.apply({ title: `${post.seoTitle || post.title} | koleksiyon.me`, description, path, image, type: 'article' });
  }

  setPage(page: SeoPage, nodes: any[] = []) {
    this.pageNodes = nodes;
    this.apply(page);
  }

  private applyRouteDefaults(rawUrl: string) {
    const path = rawUrl.split('?')[0].split('#')[0] || '/';
    const privatePage = path.startsWith('/admin') || path.startsWith('/hesap') || path === '/checkout' || path === '/sepet'
      || path === '/order-confirmation' || path === '/siparis-sorgula';
    const pages: Record<string, SeoPage> = {
      '/': { title: 'Pazar Yeri ve Güncel Koleksiyonlar | koleksiyon.me', description: 'Güncel kampanyaları, duyuruları ve koleksiyondan öne çıkan ürünleri keşfedin.', path: '/' },
      '/urunler': { title: 'Tesbih, Tablo ve Hobi Ürünleri | koleksiyon.me', description: 'Kehribar ve doğal taş tesbihleri, el yapımı tabloları ve hobi ürünlerini özellik, stok ve fiyat bilgileriyle inceleyin.', path: '/urunler' },
      '/blog': { title: 'Koleksiyon Rehberi | koleksiyon.me', description: 'Tesbih bakımı, tablo seçimi ve hobi dünyası hakkında rehber içerikleri okuyun.', path: '/blog' },
      '/hakkimizda': { title: 'Hakkımızda | koleksiyon.me', description: 'koleksiyon.me mağazasının ürün seçimi, kalite yaklaşımı ve güvenli alışveriş hizmeti hakkında bilgi alın.', path: '/hakkimizda' },
      '/iletisim': { title: 'İletişim | koleksiyon.me', description: 'Ürünler, siparişler ve koleksiyonlar hakkındaki sorularınız için koleksiyon.me ile iletişime geçin.', path: '/iletisim' },
      '/gizlilik-politikasi': { title: 'Gizlilik Politikası | koleksiyon.me', description: 'koleksiyon.me kişisel veri ve gizlilik uygulamalarını inceleyin.', path: '/gizlilik-politikasi' },
      '/mesafeli-satis-sozlesmesi': { title: 'Mesafeli Satış Sözleşmesi | koleksiyon.me', description: 'koleksiyon.me mesafeli satış koşullarını inceleyin.', path: '/mesafeli-satis-sozlesmesi' },
      '/kvkk-aydinlatma-metni': { title: 'KVKK Aydınlatma Metni | koleksiyon.me', description: 'Kişisel verilerin işlenmesine ilişkin KVKK aydınlatma metnini inceleyin.', path: '/kvkk-aydinlatma-metni' },
      '/iade-ve-teslimat': { title: 'İade ve Teslimat | koleksiyon.me', description: 'Teslimat, kargo ve iade süreçleri hakkında bilgi alın.', path: '/iade-ve-teslimat' }
    };
    this.pageNodes = [];
    const privateTitle = path.startsWith('/admin')
      ? 'Yönetim Paneli | koleksiyon.me'
      : path.startsWith('/hesap')
        ? 'Hesap | koleksiyon.me'
        : 'İşlem Sayfası | koleksiyon.me';
    this.apply(pages[path] || {
      title: privatePage ? privateTitle : this.defaultTitle,
      description: this.defaultDescription,
      path,
      robots: privatePage ? 'noindex, nofollow' : 'index, follow'
    });
  }

  private apply(page: SeoPage) {
    const canonical = this.absolute(page.path || this.document.location.pathname);
    const image = page.image || (this.organization?.logo?.url ?? '');
    const robots = page.robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
    this.title.setTitle(page.title);
    this.meta.updateTag({ name: 'description', content: page.description || this.defaultDescription });
    this.meta.updateTag({ name: 'robots', content: robots });
    this.meta.updateTag({ name: 'googlebot', content: robots });
    this.meta.updateTag({ property: 'og:locale', content: 'tr_TR' });
    this.meta.updateTag({ property: 'og:site_name', content: 'koleksiyon.me' });
    this.meta.updateTag({ property: 'og:type', content: page.type === 'article' ? 'article' : page.type === 'product' ? 'product' : 'website' });
    this.meta.updateTag({ property: 'og:title', content: page.title });
    this.meta.updateTag({ property: 'og:description', content: page.description || this.defaultDescription });
    this.meta.updateTag({ property: 'og:url', content: canonical });
    this.meta.updateTag({ name: 'twitter:card', content: image ? 'summary_large_image' : 'summary' });
    this.meta.updateTag({ name: 'twitter:title', content: page.title });
    this.meta.updateTag({ name: 'twitter:description', content: page.description || this.defaultDescription });
    if (image) {
      this.meta.updateTag({ property: 'og:image', content: image });
      this.meta.updateTag({ name: 'twitter:image', content: image });
    } else {
      this.meta.removeTag("property='og:image'");
      this.meta.removeTag("name='twitter:image'");
    }
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.rel = 'canonical';
      this.document.head.appendChild(link);
    }
    link.href = canonical;
    this.renderJsonLd();
  }

  private breadcrumb(items: string[][]) {
    return {
      '@type': 'BreadcrumbList',
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item[0],
        item: this.absolute(item[1])
      }))
    };
  }

  private renderJsonLd() {
    this.document.getElementById('seo-jsonld')?.remove();
    const nodes = [
      ...(this.organization ? [this.organization, {
        '@type': 'WebSite',
        '@id': `${this.origin()}/#website`,
        url: this.origin(),
        name: 'koleksiyon.me',
        inLanguage: 'tr-TR',
        publisher: { '@id': `${this.origin()}/#organization` }
      }] : []),
      ...this.pageNodes
    ];
    if (!nodes.length) return;
    const script = this.document.createElement('script');
    script.id = 'seo-jsonld';
    script.type = 'application/ld+json';
    script.text = JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
    this.document.head.appendChild(script);
  }

  private origin() {
    return this.document.location.origin || 'https://koleksiyon.me';
  }

  private absolute(value?: string) {
    if (!value) return '';
    try { return new URL(value, `${this.origin()}/`).toString(); } catch { return ''; }
  }

  private plain(value: any, max: number) {
    return String(value || '').replace(/<[^>]*>/g, ' ').replace(/[#*_>\-\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  }
}
