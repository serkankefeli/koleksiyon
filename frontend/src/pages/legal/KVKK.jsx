import usePublicSettings from '../../hooks/usePublicSettings'
import LegalPageLayout from '../../components/LegalPageLayout'

export default function KVKK() {
  const { companyName, companyAddress, companyEmail } = usePublicSettings()
  const name = companyName || '[Firma adı — Admin Panel > Ayarlar\'dan girin]'

  return (
    <LegalPageLayout title="KVKK Aydınlatma Metni" slug="kvkk">
      <p>
        6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") uyarınca, veri sorumlusu sıfatıyla{' '}
        <b>{name}</b> tarafından işlenen kişisel verileriniz hakkında sizi bilgilendirmek isteriz.
      </p>

      <h2>1. Veri Sorumlusu</h2>
      <p>
        {name}<br />
        {companyAddress || '[Adres — Admin Panel > Ayarlar\'dan girin]'}
      </p>

      <h2>2. İşlenen Kişisel Veriler</h2>
      <p>Kimlik bilgileri (ad-soyad), iletişim bilgileri (e-posta, telefon, adres), müşteri işlem bilgileri (sipariş, ödeme, iade geçmişi) ve site kullanım verileri.</p>

      <h2>3. Kişisel Verilerin İşlenme Amaçları</h2>
      <ul>
        <li>Satış ve teslimat süreçlerinin yürütülmesi</li>
        <li>Sözleşme süreçlerinin yürütülmesi (Mesafeli Satış Sözleşmesi)</li>
        <li>Müşteri ilişkileri yönetimi ve destek taleplerinin karşılanması</li>
        <li>Yasal yükümlülüklerin (fatura, vergi mevzuatı vb.) yerine getirilmesi</li>
      </ul>

      <h2>4. Kişisel Verilerin Aktarılması</h2>
      <p>
        Kişisel verileriniz; kargo firmaları (teslimat amacıyla), iyzico (ödeme işlemleri amacıyla) ve yasal
        zorunluluk halinde yetkili kamu kurumlarıyla, KVKK'nın 8. ve 9. maddelerinde belirtilen şartlara uygun
        olarak paylaşılabilir.
      </p>

      <h2>5. Kişisel Veri Toplamanın Yöntemi ve Hukuki Sebebi</h2>
      <p>
        Kişisel verileriniz, sitemiz üzerinden elektronik ortamda, bir sözleşmenin kurulması veya ifasıyla
        doğrudan doğruya ilgili olması ve hukuki yükümlülüklerimizin yerine getirilmesi hukuki sebeplerine
        dayanılarak toplanmaktadır.
      </p>

      <h2>6. KVKK Madde 11 Kapsamındaki Haklarınız</h2>
      <p>KVKK'nın 11. maddesi uyarınca aşağıdaki haklara sahipsiniz:</p>
      <ul>
        <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme</li>
        <li>İşlenmişse buna ilişkin bilgi talep etme</li>
        <li>İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme</li>
        <li>Yurt içinde/yurt dışında aktarıldığı üçüncü kişileri bilme</li>
        <li>Eksik/yanlış işlenmişse düzeltilmesini isteme</li>
        <li>KVKK'da öngörülen şartlar çerçevesinde silinmesini/yok edilmesini isteme</li>
        <li>İşlemenin münhasıran otomatik sistemler yoluyla analiz edilmesi sonucu aleyhinize bir sonucun ortaya çıkmasına itiraz etme</li>
        <li>Kanuna aykırı işlenme nedeniyle uğradığınız zararın giderilmesini talep etme</li>
      </ul>

      <h2>7. Başvuru Yöntemi</h2>
      <p>
        Bu haklarınızı kullanmak için taleplerinizi{' '}
        {companyEmail ? <a href={`mailto:${companyEmail}`}>{companyEmail}</a> : '[e-posta adresi Admin Panel\'den eklenmedi]'}{' '}
        adresine yazılı olarak iletebilirsiniz.
      </p>
    </LegalPageLayout>
  )
}
