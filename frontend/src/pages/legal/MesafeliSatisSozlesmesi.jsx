import usePublicSettings from '../../hooks/usePublicSettings'
import LegalPageLayout from '../../components/LegalPageLayout'

export default function MesafeliSatisSozlesmesi() {
  const { companyName, companyAddress, companyPhone, companyEmail, companyTaxId } = usePublicSettings()
  const name = companyName || '[Firma adı — Admin Panel > Ayarlar\'dan girin]'

  return (
    <LegalPageLayout title="Mesafeli Satış Sözleşmesi" slug="mesafeli-satis-sozlesmesi">
      <p style={{ fontSize: 'var(--text-sm)', color: 'var(--gray-500)' }}>
        Bu sözleşme, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği
        hükümleri uyarınca hazırlanmıştır. Ödemenizi tamamladığınızda bu sözleşmeyi kabul etmiş sayılırsınız.
      </p>

      <h2>1. Taraflar</h2>
      <p>
        <b>Satıcı:</b> {name}<br />
        Adres: {companyAddress || '[Admin Panel > Ayarlar\'dan girin]'}<br />
        Telefon: {companyPhone || '[Admin Panel > Ayarlar\'dan girin]'}<br />
        E-posta: {companyEmail || '[Admin Panel > Ayarlar\'dan girin]'}<br />
        Vergi/TC Kimlik No: {companyTaxId || '[Admin Panel > Ayarlar\'dan girin]'}
      </p>
      <p><b>Alıcı:</b> Sitemiz üzerinden sipariş veren gerçek/tüzel kişi (bundan sonra "Alıcı" olarak anılacaktır).</p>

      <h2>2. Sözleşmenin Konusu</h2>
      <p>
        İşbu sözleşmenin konusu, Alıcı'nın Satıcı'ya ait internet sitesinden elektronik ortamda siparişini
        verdiği, sözleşmede belirtilen niteliklere sahip ürünün satışı ve teslimi ile ilgili olarak 6502 sayılı
        Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği hükümleri gereğince tarafların
        hak ve yükümlülüklerinin belirlenmesidir.
      </p>

      <h2>3. Sözleşme Konusu Ürün ve Ödeme Bilgileri</h2>
      <p>
        Ürünün türü, miktarı, marka/modeli, satış bedeli, ödeme şekli ve teslimat bilgileri, sipariş
        onayı sırasında sitede gösterilen ve/veya sipariş sonrası e-posta ile Alıcı'ya iletilen bilgilerde
        belirtildiği gibidir. Bu bilgiler işbu sözleşmenin ayrılmaz parçasıdır.
      </p>

      <h2>4. Genel Hükümler</h2>
      <ul>
        <li>Alıcı, sözleşme konusu ürünün temel nitelikleri, satış fiyatı ve ödeme şekli ile teslimata ilişkin bilgileri sipariş vermeden önce okuyup bilgi sahibi olduğunu kabul eder.</li>
        <li>Ürün, siparişin Satıcı'ya ulaşmasından itibaren yasal 30 günlük süreyi aşmamak koşuluyla, sitede belirtilen süre içinde Alıcı'nın belirttiği adrese teslim edilir.</li>
        <li>Ürün teslimatı sırasında herhangi bir sebeple ödenmesi gereken tutar ödenmez veya banka kayıtlarında iptal edilirse, Satıcı ürünü teslim yükümlülüğünden kurtulur.</li>
      </ul>

      <h2>5. Cayma Hakkı</h2>
      <p>
        Alıcı, ürünün kendisine veya gösterdiği adresteki kişi/kuruluşa tesliminden itibaren <b>14 (on dört) gün</b>{' '}
        içinde, hiçbir hukuki ve cezai sorumluluk üstlenmeksizin ve hiçbir gerekçe göstermeksizin cayma hakkına
        sahiptir. Cayma hakkının kullanılması için bu süre içinde Satıcı'ya {companyEmail || '[e-posta]'} adresi
        üzerinden yazılı bildirimde bulunulması yeterlidir. Cayma hakkı kullanılan ürünün, faturasıyla ve
        kutusu/ambalajı ile birlikte, kullanılmamış ve satılabilir durumda iade edilmesi gerekmektedir.
      </p>

      <h3>Cayma Hakkının Kullanılamayacağı Ürünler</h3>
      <p>
        Mesafeli Sözleşmeler Yönetmeliği'nin 15. maddesi uyarınca; Alıcı'nın istekleri doğrultusunda
        kişiselleştirilmiş ürünlerde, hızlı bozulan veya son kullanma tarihi geçebilecek ürünlerde ve
        hijyenik açıdan iadesi uygun olmayan (ambalajı açılmış kişisel bakım ürünleri vb.) ürünlerde cayma
        hakkı kullanılamaz.
      </p>

      <h2>6. İade Süreci</h2>
      <p>
        Cayma hakkının kullanılmasını takip eden 14 gün içinde ürün bedeli, Alıcı'ya, siparişte kullanılan ödeme
        aracına uygun bir şekilde iade edilir. Ayrıntılı bilgi için{' '}
        <a href="/iade-ve-teslimat" style={{ color: 'var(--brand-600)', fontWeight: 600 }}>İade ve Teslimat Şartları</a> sayfamızı inceleyebilirsiniz.
      </p>

      <h2>7. Temerrüt Hali</h2>
      <p>
        Alıcı'nın kredi kartı ile yaptığı ödemelerde temerrüde düşmesi halinde, kart sahibi bankanın kendi
        mevzuatı çerçevesinde faiz oranı uygulanabilir ve Alıcı'nın bankaya karşı sorumluluğu devam eder.
      </p>

      <h2>8. Yetkili Mahkeme</h2>
      <p>
        İşbu sözleşmeden doğan uyuşmazlıklarda, Ticaret Bakanlığı'nca ilan edilen değere kadar Tüketici
        Hakem Heyetleri, üzerindeki uyuşmazlıklarda ise Tüketici Mahkemeleri yetkilidir.
      </p>
    </LegalPageLayout>
  )
}
