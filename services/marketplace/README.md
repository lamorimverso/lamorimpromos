# Serviço de catálogo e alertas — homologação

Este serviço roda separado do bot e do conversor existentes. O frontend Next.js permanece estático. Requer Node.js 22.13+ com node:sqlite; banco SQLite local, modo WAL e transações. Não há dependência de Redis, Docker ou novos pacotes neste incremento. Não está implantado em nenhum servidor.

## Executar em desenvolvimento
Configure em um terminal (somente valores locais de teste; não publique segredos):
- LP_MARKETPLACE_DB: caminho fora do diretório público, com acesso restrito.
- LP_MARKETPLACE_TOKEN: segredo aleatório de pelo menos 32 bytes, somente no servidor.
- LP_MARKETPLACE_ORIGIN: origem HTTPS do frontend sem caminho; em desenvolvimento pode ser http://localhost:3000.
- LP_MARKETPLACE_PORT: padrão 8788.
Execute `node services/marketplace/start.mjs`. O processo escuta somente 127.0.0.1.

## Contrato de integração (novos endpoints do serviço; não são webhooks existentes)
- GET /healthz: saúde HTTP.
- GET /v1/catalog: snapshot JSON com schemaVersion, generatedAt e records ativos (máximo 2000, mais recentes). Sem credenciais ou dados de usuários.
- POST /v1/internal/events: Authorization Bearer, JSON {eventId, type:"upsert", record}. O registro exige id, kind, title, store, source, state:"active", safeToPublish:true, URL HTTPS, verifiedAt e expiresAt UTC; oferta exige productId, category e priceCents; cupom exige benefit e code ou automatic:true. Campos extras são descartados. O emissor confiável é responsável por comprovar identidade e afiliação; o serviço não reconverte nem consulta URLs.
- Para retirar item: {eventId, type:"withdraw", recordId, verifiedAt}. Eventos mais antigos não reativam um item retirado. eventId deve ser único e imutável; reutilização com payload divergente retorna conflito.
- POST /v1/internal/alerts: {owner,query,filters}. GET /v1/internal/alerts?owner=...; PATCH /v1/internal/alerts/{id} {owner,state:"active"|"paused"}; DELETE /v1/internal/alerts/{id}?owner=...; GET /v1/internal/inbox?owner=...
- Os endpoints internos exigem o mesmo token de serviço. O owner deve vir de um gateway autenticado, nunca de um usuário não autenticado. NÃO expor essas rotas diretamente ao navegador; não há gateway de identidade neste incremento.

## Integridade e limites
A ingestão e criação da inbox são atômicas. Deduplicação por alerta, tipo, loja, identidade, preço, desconto e condições. Uma mudança de condições pode gerar novo evento. Inbox não equivale a notificação enviada. Alertas pausados não recebem novas correspondências; exclusão remove histórico vinculado. Até 50 alertas por owner e 5000 no total; o matcher percorre alertas ativos dentro desse limite. Antes de escalar é necessário processamento assíncrono e índice de candidatos. Limite de 200 itens retornados por inbox; retenção/expurgo e paginação devem ser definidos antes de produção. O snapshot é limitado a 2000 registros; não representa inventário ilimitado.
O serviço não busca URLs externas: não é proxy, não deve receber segredos nos campos públicos. Autorização do produtor, TLS, rate limiting por cliente, backup/restore e proxy que publique somente GET /v1/catalog são pré-requisitos de implantação.

## Conectar ao frontend
O build pode receber NEXT_PUBLIC_LAMORIMPROMOS_CATALOG_URL apontando para o GET público autorizado. Não inclua o token do serviço em variável NEXT_PUBLIC. Sem configuração, a vitrine permanece com feed estático vazio. A integração do produtor real, a autenticação de visitantes e a entrega Telegram/Web Push ficam pendentes.

## Testar e rollback
Execute npm test e npm run build. Testes usam banco temporário ou :memory: e URLs example.com; não executam conversão real nem mandam mensagens. Não faça merge do PR de homologação antes de validar. Para rollback após aprovação, interrompa exclusivamente este serviço e retire a variável pública de feed em novo build. Preserve o banco e backups. Não altere a operação do bot.

## Comparação e observações de preço
Campos opcionais `gtin` (texto GTIN-8/12/13/14 com checksum), `condition: "new"` e `comparisonEligible: true` qualificam uma oferta de preço unitário em BRL. O produtor confiável deve comprovar que o GTIN corresponde à variante exata, embalagem/quantidade, produto novo e preço comparável (sem troca, assinatura ou desconto condicionado). Validação do checksum não comprova identidade. Metadados inválidos ou ausentes não excluem uma oferta comum, mas a impedem de aparecer no comparador. GTIN é normalizado para 14 dígitos.
Cada evento elegível aceito grava, na mesma transação, o preço observado, GTIN, loja e instante verificado. Repetições e eventos obsoletos não criam histórico; `previousPriceCents` não é usado como observação. A consulta interna do store `priceHistory(gtin, limit=200)` retorna até 500 observações, mais recentes primeiro. Retirada de uma oferta preserva as observações anteriores. Nenhuma rota pública de histórico é habilitada; retenção, auditoria, exposição e UI de histórico dependem de dados reais e política de operação. O banco existente recebe a nova tabela via CREATE TABLE IF NOT EXISTS; faça backup antes de iniciar a versão.
