import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

const isAdminArea = () => window.location.pathname.startsWith('/admin')

api.interceptors.request.use(config => {
  const token = localStorage.getItem(isAdminArea() ? 'adminToken' : 'customerToken')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      if (isAdminArea()) {
        // Admin paneli tek kullanıcılık, panik yok — direkt login'e at.
        localStorage.removeItem('adminToken')
        localStorage.removeItem('adminUser')
        if (window.location.pathname !== '/admin/login') window.location.href = '/admin/login'
      } else if (localStorage.getItem('customerToken')) {
        // Storefront: 401 sadece "artık giriş yapılı değil" demek — misafir checkout
        // çalışmaya devam etmeli, sert yönlendirme yapılmaz.
        localStorage.removeItem('customerToken')
        localStorage.removeItem('customerUser')
        window.dispatchEvent(new Event('customer-auth-invalid'))
      }
    }
    return Promise.reject(err)
  }
)

export default api
