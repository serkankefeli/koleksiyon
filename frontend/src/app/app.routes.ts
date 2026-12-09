import { Routes } from '@angular/router';
import { StoreLayoutComponent } from './shared/store-layout.component';
import { AccountLayoutComponent } from './shared/account-layout.component';
import { AdminLayoutComponent } from './shared/admin-layout.component';
import {
  BlogDetailPage, BlogPage, CartPage, CatalogPage, CheckoutPage,
  OrderConfirmationPage, OrderLookupPage, ProductDetailPage
} from './pages/storefront.pages';
import {
  AccountOverviewPage, AddressesPage, CustomerLoginPage, CustomerRegisterPage,
  CustomerReturnsPage, ForgotPasswordPage, OrderHistoryPage, ResetPasswordPage, VerifyEmailPage, WishlistPage
} from './pages/customer.pages';
import { ContactPage, ContentPage } from './pages/legal.pages';
import {
  AdminAuditPage, AdminCategoriesPage, AdminDashboardPage, AdminLoginPage,
  AdminContentPagesPage, AdminProductEditorPage, AdminProductsPage, AdminResourcePage, AdminSettingsPage
} from './pages/admin.pages';
import { adminGuard, customerGuard } from './core/auth.guard';
import { AdminBlogPage, AdminContactMessagesPage, AdminCouponsPage, AdminCustomersPage, AdminFavoritesPage, AdminOrdersPage, AdminReturnsPage, AdminReviewsPage, AdminStockNotificationsPage } from './pages/admin-management.pages';
import { AdminMarketplacePage, MarketplacePage } from './pages/marketplace.pages';
import { AdminNavigationSettingsPage, AdminShippingSettingsPage } from './pages/admin-site-settings.pages';
import { AdminUsersPage } from './pages/admin-users.page';

export const routes: Routes = [
  {
    path: '',
    component: StoreLayoutComponent,
    children: [
      { path: '', component: MarketplacePage },
      { path: 'urunler', component: CatalogPage },
      { path: 'pazar-yeri', redirectTo: '', pathMatch: 'full' },
      { path: 'urun/:slug', component: ProductDetailPage },
      { path: 'sepet', component: CartPage },
      { path: 'checkout', component: CheckoutPage },
      { path: 'order-confirmation', component: OrderConfirmationPage },
      { path: 'siparis-sorgula', component: OrderLookupPage },
      { path: 'blog', component: BlogPage },
      { path: 'blog/:slug', component: BlogDetailPage },
      { path: 'hakkimizda', component: ContentPage, data: { slug: 'hakkimizda', title: 'Hakkımızda' } },
      { path: 'iletisim', component: ContactPage },
      { path: 'gizlilik-politikasi', component: ContentPage, data: { slug: 'gizlilik-politikasi', title: 'Gizlilik Politikası' } },
      { path: 'mesafeli-satis-sozlesmesi', component: ContentPage, data: { slug: 'mesafeli-satis-sozlesmesi', title: 'Mesafeli Satış Sözleşmesi' } },
      { path: 'kvkk-aydinlatma-metni', component: ContentPage, data: { slug: 'kvkk-aydinlatma-metni', title: 'KVKK Aydınlatma Metni' } },
      { path: 'iade-ve-teslimat', component: ContentPage, data: { slug: 'iade-ve-teslimat', title: 'İade ve Teslimat' } },
      { path: 'hesap/giris', component: CustomerLoginPage },
      { path: 'hesap/kayit', component: CustomerRegisterPage },
      { path: 'hesap/sifremi-unuttum', component: ForgotPasswordPage },
      { path: 'hesap/sifre-sifirla', component: ResetPasswordPage },
      { path: 'hesap/e-posta-dogrula', component: VerifyEmailPage },
      {
        path: 'hesap',
        component: AccountLayoutComponent,
        canActivate: [customerGuard],
        children: [
          { path: '', component: AccountOverviewPage },
          { path: 'adreslerim', component: AddressesPage },
          { path: 'siparislerim', component: OrderHistoryPage },
          { path: 'iadelerim', component: CustomerReturnsPage },
          { path: 'favorilerim', component: WishlistPage }
        ]
      }
    ]
  },
  { path: 'admin/login', component: AdminLoginPage },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [adminGuard],
    children: [
      { path: '', component: AdminDashboardPage },
      { path: 'urunler', component: AdminProductsPage },
      { path: 'urunler/yeni', component: AdminProductEditorPage },
      { path: 'urunler/:id', component: AdminProductEditorPage },
      { path: 'kategoriler', component: AdminCategoriesPage },
      { path: 'siparisler', component: AdminOrdersPage },
      { path: 'iade-talepleri', component: AdminReturnsPage },
      { path: 'stok-bildirimleri', component: AdminStockNotificationsPage },
      { path: 'musteriler', component: AdminCustomersPage },
      { path: 'yoneticiler', component: AdminUsersPage },
      { path: 'musteri-ilgisi', component: AdminFavoritesPage },
      { path: 'mesajlar', component: AdminContactMessagesPage },
      { path: 'kuponlar', component: AdminCouponsPage },
      { path: 'yorumlar', component: AdminReviewsPage },
      { path: 'blog', component: AdminBlogPage },
      { path: 'pazar-yeri', component: AdminMarketplacePage },
      { path: 'sayfalar', component: AdminContentPagesPage },
      { path: 'sozlesmeler', redirectTo: 'sayfalar', pathMatch: 'full' },
      { path: 'operasyon-kayitlari', component: AdminAuditPage },
      { path: 'navbar', component: AdminNavigationSettingsPage },
      { path: 'kargo', component: AdminShippingSettingsPage },
      { path: 'ayarlar', component: AdminSettingsPage }
    ]
  },
  { path: '**', redirectTo: '' }
];
