import Link from 'next/link';
import { BrandMark } from '@/components/brand-mark';
import { ToolSwitcher } from '@/components/tool-switcher';

export default function HomePage() {
  return (
    <main id="topo" className="site-page">
      <header className="site-hero">
        <div className="site-hero-inner">
          <BrandMark />
        </div>
      </header>

      <div className="site-content">
        <nav className="site-portal-nav" aria-label="Explorar promoções">
          <Link href="/ofertas">Ofertas</Link>
          <Link href="/cupons">Cupons</Link>
          <Link href="/lojas">Lojas</Link>
          <Link href="/comparar">Comparar</Link>
        </nav>
        <ToolSwitcher />

        <footer className="site-footer">
          <p>Links de afiliados. Ao usar, você concorda com nossos Termos de Uso.</p>
          <p>© 2026 lamorim das promoções.</p>
        </footer>
      </div>
    </main>
  );
}
