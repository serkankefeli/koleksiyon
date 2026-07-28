import usePublicSettings from '../../hooks/usePublicSettings'
import LegalPageLayout from '../../components/LegalPageLayout'

export default function Hakkimizda() {
  const { companyName } = usePublicSettings()
  const name = companyName || 'koleksiyon.me'

  return (
    <LegalPageLayout title="Hakkımızda" slug="hakkimizda">
      <p>
        {name} olarak, doğal taş ve el yapımı tesbih tutkusuyla yola çıktık. Amacımız; kehribar, oltu taşı ve
        daha birçok değerli malzemeden üretilen tesbihleri, kalitesinden ödün vermeden, uygun fiyatlarla
        sevenlerine ulaştırmak.
      </p>
      <p>
        Sattığımız her ürün özenle seçilir, elden geçirilir ve size ulaşmadan önce kalite kontrolünden geçer.
        Müşteri memnuniyeti önceliğimizdir — herhangi bir soru veya sorununuzda{' '}
        <a href="/iletisim" style={{ color: 'var(--brand-600)', fontWeight: 600 }}>iletişim sayfamızdan</a> bize
        ulaşabilirsiniz.
      </p>
      <p style={{ fontSize: 'var(--text-sm)', color: 'var(--gray-500)' }}>
        (Bu metin bir şablondur — Admin Panel üzerinden marka hikayenizi güncelleyebilirsiniz.)
      </p>
    </LegalPageLayout>
  )
}
