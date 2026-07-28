import usePublicSettings from '../../hooks/usePublicSettings'
import LegalPageLayout from '../../components/LegalPageLayout'

export default function IadeTeslimat() {
  const { companyEmail } = usePublicSettings()

  return (
    <LegalPageLayout title="İade ve Teslimat Şartları" slug="iade-teslimat">
      <h2>Teslimat</h2>
      <ul>
        <li>Siparişleriniz, ödeme onayının ardından 1-3 iş günü içinde kargoya teslim edilir.</li>
        <li>Kargo süresi, bulunduğunuz bölgeye göre genellikle 1-4 iş günü arasında değişir.</li>
        <li>Kargo ücreti, ödeme sayfasında sipariş toplamınıza otomatik olarak eklenir.</li>
        <li>Siparişiniz kargoya verildiğinde e-posta ile bilgilendirilirsiniz.</li>
        <li>Sipariş durumunuzu dilediğiniz zaman <a href="/siparis-sorgula" style={{ color: 'var(--brand-600)', fontWeight: 600 }}>Siparişimi Bul</a> sayfasından (sipariş no + e-posta ile) takip edebilirsiniz.</li>
      </ul>

      <h2>İade Koşulları</h2>
      <p>
        Ürünü teslim aldığınız tarihten itibaren <b>14 gün içinde</b>, kullanılmamış ve satılabilir durumda
        olması koşuluyla iade edebilirsiniz. Detaylı hukuki koşullar için{' '}
        <a href="/mesafeli-satis-sozlesmesi" style={{ color: 'var(--brand-600)', fontWeight: 600 }}>Mesafeli Satış Sözleşmesi</a>{' '}
        sayfamızı inceleyiniz.
      </p>

      <h3>İade Nasıl Yapılır?</h3>
      <ol>
        <li>Hesabınıza giriş yapıp "Siparişlerim" sayfasından ilgili siparişte "İade Talebi Oluştur" butonuna tıklayın (veya bizimle <a href="/iletisim" style={{ color: 'var(--brand-600)', fontWeight: 600 }}>iletişime</a> geçin).</li>
        <li>İade sebebinizi kısaca belirtin, talebiniz tarafımızca değerlendirilir.</li>
        <li>Talebiniz onaylandığında ürünü orijinal ambalajıyla, size bildirilen adrese gönderirsiniz.</li>
        <li>Ürün tarafımıza ulaştıktan ve kontrol edildikten sonra ücret iadeniz, ödemeyi yaptığınız yönteme yapılır.</li>
      </ol>

      <h3>İade Edilemeyen Ürünler</h3>
      <p>
        Kişiye özel üretilen (isim yazımı, özel dizim vb.) ürünler ve hijyen açısından ambalajı açılmış
        ürünlerde, ürün kusurlu olmadığı sürece iade kabul edilmez.
      </p>

      <h2>Değişim</h2>
      <p>
        Yanlış/hasarlı ürün teslim aldıysanız, ek ücret ödemeden ürün değişimi veya tam iade hakkınız
        bulunmaktadır. Bu durumda lütfen ürünü teslim aldıktan sonraki 3 gün içinde{' '}
        {companyEmail ? <a href={`mailto:${companyEmail}`}>{companyEmail}</a> : 'iletişim sayfamız üzerinden'}{' '}
        bize bildirin.
      </p>
    </LegalPageLayout>
  )
}
