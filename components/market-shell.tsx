'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links = [
  ['/ofertas','Ofertas'], ['/cupons','Cupons'], ['/lojas','Lojas'],
  ['/alertas','Alertas'], ['/gerar-link','Gerar link'],
] as const;
type Theme = 'auto' | 'light' | 'dark';

export function MarketShell({ children, avatar }: { children: ReactNode; avatar: string }) {
  const pathname = usePathname();
  const [theme,setTheme] = useState<Theme>('auto');
  useEffect(() => {
    try {
      const value = localStorage.getItem('lp-market-theme');
      if (value === 'light' || value === 'dark' || value === 'auto') setTheme(value);
    } catch {}
  }, []);
  function changeTheme(value: Theme) {
    setTheme(value);
    try { localStorage.setItem('lp-market-theme',value); } catch {}
  }
  return (
    <div className="lp-market" data-theme={theme}>
      <a className="lp-skip" href="#market-main">Ir ao conteúdo</a>
      <header className="lp-header">
        <div className="lp-wrap lp-header-inner">
          <Link className="lp-brand" href="/ofertas">
            <img src={avatar} width={44} height={44} alt="" />
            <span>Lamorim das <span className="lp-brand-accent">Promoções</span><small>Economize no que você gosta.</small></span>
          </Link>
          <nav aria-label="Navegação principal" className="lp-nav">
            {links.map(([href,label]) => (
              <Link key={href} href={href} aria-current={pathname.replace(/\/$/,'') === href ? 'page' : undefined}>{label}</Link>
            ))}
          </nav>
          <label className="lp-theme"><span className="lp-sr">Tema</span>
            <select aria-label="Tema" value={theme} onChange={e => changeTheme(e.target.value as Theme)}>
              <option value="auto">Sistema</option><option value="light">Claro</option><option value="dark">Escuro</option>
            </select>
          </label>
        </div>
      </header>
      <main id="market-main" className="lp-wrap lp-main">{children}</main>
      <footer className="lp-footer"><div className="lp-wrap">
        <p>Lamorim das Promoções · Tecnologia, games e cultura geek.</p>
        <p>Curadoria de ofertas; não somos a loja. Alguns links podem gerar comissão. Preços e disponibilidade podem mudar.</p>
        <Link href="/">Conversor original</Link>
      </div></footer>
    </div>
  );
}
