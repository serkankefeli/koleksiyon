import usePublicSettings from '../../hooks/usePublicSettings'
import LegalPageLayout from '../../components/LegalPageLayout'

export default function GizlilikPolitikasi() {
  const { companyName, companyEmail } = usePublicSettings()
  const name = companyName || '[Firma adı — Admin Panel > Ayarlar\'dan girin]'

  return (
    <LegalPageLayout title="Gizlilik Politikası" slug="gizlilik-politikasi">
      <p>Son güncelleme: {new Date().toLocaleDateString('tr-TR')}</p>

      <h2>1. Toplanan Bilgiler</h2>
      <p>
        {name} olarak, sitemiz üzerinden alışveriş yapan veya hesap oluşturan ziyaretçilerimizden aşağıdaki
        kişisel verileri topluyoruz:
      </p>
      <ul>
        <li>Ad, soyad, e-posta adresi ve telefon numarası</li>
        <li>Teslimat ve fatura adresi</li>
        <li>Sipariş ve ödeme geçmişi (kart bilgileriniz tarafımızca saklanmaz — bkz. madde 3)</li>
        <li>Site kullanım verileri (çerezler aracılığıyla)</li>
      </ul>

      <h2>2. Bilgilerin Kullanım Amacı</h2>
      <p>Topladığımız bilgiler yalnızca aşağıdaki amaçlarla kullanılır:</p>
      <ul>
        <li>Siparişlerinizin oluşturulması, teslimatı ve faturalandırılması</li>
        <li>Müşteri hizmetleri taleplerinin yanıtlanması</li>
        <li>Yasal yükümlülüklerin yerine getirilmesi</li>
        <li>Talep etmeniz halinde kampanya ve fırsatlardan haberdar edilmeniz</li>
      </ul>

      <h2>3. Ödeme Güvenliği</h2>
      <p>
        Ödemeleriniz, PCI-DSS sertifikalı ödeme kuruluşu <b>iyzico</b> altyapısı üzerinden güvenle işlenir.
        Kredi/banka kartı bilgileriniz hiçbir şekilde sunucularımızda saklanmaz; doğrudan iyzico'nun güvenli
        sistemlerine iletilir.
      </p>

      <h2>4. Üçüncü Taraflarla Paylaşım</h2>
      <p>
        Kişisel verileriniz, siparişinizin teslimatı için anlaşmalı kargo firmalarıyla ve ödeme işlemleri için
        iyzico ile sınırlı olarak paylaşılır. Verileriniz hiçbir şekilde pazarlama amacıyla üçüncü taraflara
        satılmaz veya kiralanmaz.
      </p>

      <h2>5. Çerezler (Cookies)</h2>
      <p>
        Sitemiz, oturumunuzu (sepetiniz, giriş bilginiz) hatırlamak amacıyla zorunlu çerezler kullanır. Bu
        çerezler site işlevselliği için gereklidir ve devre dışı bırakılamaz.
      </p>

      <h2>6. Haklarınız</h2>
      <p>
        6698 sayılı KVKK kapsamındaki haklarınız için{' '}
        <a href="/kvkk-aydinlatma-metni" style={{ color: 'var(--brand-600)', fontWeight: 600 }}>
          KVKK Aydınlatma Metni'ni
        </a>{' '}
        inceleyebilirsiniz.
      </p>

      <h2>7. İletişim</h2>
      <p>
        Gizlilik politikamızla ilgili sorularınız için{' '}
        {companyEmail ? <a href={`mailto:${companyEmail}`}>{companyEmail}</a> : '[e-posta adresi Admin Panel\'den eklenmedi]'}{' '}
        adresinden bize ulaşabilirsiniz.
      </p>
    </LegalPageLayout>
  )
}
