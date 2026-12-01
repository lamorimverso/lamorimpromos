# Lamorim das Promoções — Clean Marketplace + Compact Deals

**Objetivo:** refinar a apresentação das páginas já publicadas sem alterar o conversor, as regras de afiliação, a API, as automações ou a origem dos dados.
**Arquitetura:** manter Next.js e os componentes atuais. Acrescentar alternância acessível de grade/lista, preferência local, cards com hierarquia de produto, preço, desconto verificável e ação, cabeçalho responsivo, filtros progressivos e mensagem de catálogo indisponível.
**Identidade:** nome Lamorim das Promoções, avatar original, verde-floresta #146C49, verde #24BC88, grafite #10151A, branco suave #F5F7F6. Tipografia de sistema legível sem dependência externa adicional.
**Referências visuais:** Shadcn UI Blocks (compact list e product cards), Pagedone (minimal storefront), Nerd Ofertas (arquitetura de navegação). Não copiar código, imagens, logotipos ou identidade de terceiros.

## Plano
- [ ] Testar grade/lista, persistência e ausência de regressão em navegação, filtros e alertas.
- [ ] Alterar components/market-catalog.tsx: modo grade/lista, agrupamento do cartão, preço e desconto calculado somente com preço anterior válido. Estado vazio mantém acesso às ferramentas.
- [ ] Alterar components/market-shell.tsx e app/(market)/market.css: hierarquia e espaçamento, avatar sem alteração, navegação compacta, layout de lista responsivo.
- [ ] Rodar CI e testes de navegador em seis larguras com feed de teste interceptado somente no navegador do CI. Não inserir ofertas de teste no catálogo publicado.
- [ ] Publicar exclusivamente os arquivos aprovados na main, preservando a raiz e a versão demonstrativa antiga. Verificar /ofertas/ e demais rotas após o deploy.
**Rollback:** reverter apenas o commit de apresentação. Não alterar serviços, dados nem credenciais.
