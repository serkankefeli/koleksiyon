import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { CartProvider } from './context/CartContext'
import { AdminAuthProvider } from './context/AdminAuthContext'
import { CustomerAuthProvider } from './context/CustomerAuthContext'
import { WishlistProvider } from './context/WishlistContext'
import { PublicSettingsProvider } from './context/PublicSettingsContext'
import Layout from './components/Layout'
import AdminLayout from './components/AdminLayout'
import AccountLayout from './components/AccountLayout'

import Home from './pages/Home'
import Catalog from './pages/Catalog'
import ProductDetail from './pages/ProductDetail'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import OrderConfirmation from './pages/OrderConfirmation'
import OrderLookup from './pages/OrderLookup'
import Blog from './pages/Blog'
import BlogDetail from './pages/BlogDetail'

import Hakkimizda from './pages/legal/Hakkimizda'
import Iletisim from './pages/legal/Iletisim'
import GizlilikPolitikasi from './pages/legal/GizlilikPolitikasi'
import MesafeliSatisSozlesmesi from './pages/legal/MesafeliSatisSozlesmesi'
import KVKK from './pages/legal/KVKK'
import IadeTeslimat from './pages/legal/IadeTeslimat'

import CustomerLogin from './pages/customer/Login'
import CustomerRegister from './pages/customer/Register'
import Account from './pages/customer/Account'
import Addresses from './pages/customer/Addresses'
import OrderHistory from './pages/customer/OrderHistory'
import Wishlist from './pages/customer/Wishlist'

import AdminLogin from './pages/admin/Login'
import Dashboard from './pages/admin/Dashboard'
import Products from './pages/admin/Products'
import ProductEditor from './pages/admin/ProductEditor'
import Categories from './pages/admin/Categories'
import Orders from './pages/admin/Orders'
import Settings from './pages/admin/Settings'
import Coupons from './pages/admin/Coupons'
import Reviews from './pages/admin/Reviews'
import Marketplace from './pages/admin/Marketplace'
import Contracts from './pages/admin/Contracts'
import Returns from './pages/admin/Returns'
import StockNotifications from './pages/admin/StockNotifications'
import AdminBlog from './pages/admin/Blog'

export default function App() {
  return (
    <HelmetProvider>
    <BrowserRouter>
      <CartProvider>
        <CustomerAuthProvider>
          <WishlistProvider>
          <PublicSettingsProvider>
          <AdminAuthProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<Home />} />
                <Route path="/urunler" element={<Catalog />} />
                <Route path="/urun/:slug" element={<ProductDetail />} />
                <Route path="/sepet" element={<Cart />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/order-confirmation" element={<OrderConfirmation />} />
                <Route path="/siparis-sorgula" element={<OrderLookup />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:slug" element={<BlogDetail />} />

                <Route path="/hakkimizda" element={<Hakkimizda />} />
                <Route path="/iletisim" element={<Iletisim />} />
                <Route path="/gizlilik-politikasi" element={<GizlilikPolitikasi />} />
                <Route path="/mesafeli-satis-sozlesmesi" element={<MesafeliSatisSozlesmesi />} />
                <Route path="/kvkk-aydinlatma-metni" element={<KVKK />} />
                <Route path="/iade-ve-teslimat" element={<IadeTeslimat />} />

                <Route path="/hesap/giris" element={<CustomerLogin />} />
                <Route path="/hesap/kayit" element={<CustomerRegister />} />
                <Route path="/hesap" element={<AccountLayout />}>
                  <Route index element={<Account />} />
                  <Route path="adreslerim" element={<Addresses />} />
                  <Route path="siparislerim" element={<OrderHistory />} />
                  <Route path="favorilerim" element={<Wishlist />} />
                </Route>
              </Route>

              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="urunler" element={<Products />} />
                <Route path="urunler/yeni" element={<ProductEditor />} />
                <Route path="urunler/:id" element={<ProductEditor />} />
                <Route path="pazar-yeri" element={<Marketplace />} />
                <Route path="kategoriler" element={<Categories />} />
                <Route path="siparisler" element={<Orders />} />
                <Route path="iade-talepleri" element={<Returns />} />
                <Route path="stok-bildirimleri" element={<StockNotifications />} />
                <Route path="blog" element={<AdminBlog />} />
                <Route path="kuponlar" element={<Coupons />} />
                <Route path="yorumlar" element={<Reviews />} />
                <Route path="sozlesmeler" element={<Contracts />} />
                <Route path="ayarlar" element={<Settings />} />
              </Route>
            </Routes>
          </AdminAuthProvider>
          </PublicSettingsProvider>
          </WishlistProvider>
        </CustomerAuthProvider>
      </CartProvider>
    </BrowserRouter>
    </HelmetProvider>
  )
}
