# LamorimPromos: incremento 1 do Mega Master 2.0

## Escopo
Evolução incremental de main (9e94f52b65a870e5ec10678c8c004c1c6fec5239). O site atual e o conversor ficam em produção sem alterações até revisão e homologação. A branch cria rotas reais para catálogo, cupons, lojas e gerador, com shell responsivo e verde #24BC88, marca original, tema automático/claro/escuro e uma única busca nas páginas de catálogo. A home original continua como fallback durante a homologação; migrar a home depois da fonte de dados ser confirmada.

## Alternativas
- Substituir tudo por HTML demonstrativo: rejeitado, duplicaria a arquitetura Next e o conversor.
- Evoluir Next em rotas isoladas: adotado, permite revisão e rollback simples.
- Acoplar bots diretamente à vitrine: rejeitado, falhas no site não podem interromper publicação.

## Dados e confiança
Catálogo inicialmente vazio. A fonte futura deve fornecer somente registros publicáveis com origem comprovada, identidade, timestamps, estado, preço em centavos e URL validada pelo conversor canônico. A validação no frontend é defesa adicional, não certificação de afiliação. Não importar dados de concorrentes. Não criar alertas reais até existir serviço com consentimento, autenticação, deduplicação e canal autorizado.

## Plano por fases
1. Catálogo: contrato de dados, normalização, expiração, pesquisa, filtros e ordenação; testes em Node.
2. Navegação: shell próprio e rotas compartilháveis, reutilizar LinkGenerator sem alterar lib/conversion ou n8n; validar build e responsividade.
3. Alertas: gramática determinística e correspondência de termos inteiros, base para serviço futuro; sem simular notificações.
4. Integração futura: identificar fonte autorizada de eventos do bot; publicar feed sanitizado desacoplado; motor persistente e deduplicação; Telegram/Web Push após configuração. Comparação e histórico só com variantes e dados reais.
5. Homologação: CI, revisar acessibilidade, largura 320/375/390/768/1024/1440, medir Core Web Vitals em produção depois de aprovar deploy. Não fazer merge automaticamente.

## Rollback
Enquanto não houver merge, nenhuma alteração em main ou no bot. Se aprovado futuramente, reverter os commits do incremento, sem force push. Não editar produção para testar a branch.

## Referências
- https://nerdofertas.com/ ; /cupons ; /alertas ; /cupom-shopee ; /cupom
- https://www.w3.org/TR/WCAG22/
- https://baymard.com/research/ecommerce-product-lists
- https://www.nngroup.com/articles/characteristics-minimalism/
- https://web.dev/articles/vitals
- https://nextjs.org/docs/app/guides/static-exports

Notion: buscas por LamorimPromos e Promoções não retornaram resultados. Identidade confirmada na documentação task-first; não declarar manual de marca confirmado.
