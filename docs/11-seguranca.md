# Seguranca e defesa em camadas

## Proteções do chat da Catty

O AVA valida sessão, restringe solicitações de outros sites, limita a leitura do JSON a 32 KiB e bloqueia padrões comuns de contatos e segredos. São filtros preventivos e podem não reconhecer todos os dados sensíveis. O modelo não recebe a data de nascimento nem o nome de cadastro como campo de perfil. Cotas e teste de concorrência em `docs/catty-comportamento.md`.

## Dependências transitivas do site — 23/12/2026

O lockfile atualiza `cross-spawn` para 7.1.2, `minimatch` para 11.0.22 e as
duas linhas de `semver` para 6.3.2 e 7.8.6. O Prisma CLI 7.10.1 fixa
`mysql2` em 3.24.4. O override restrito a essa versão do Prisma usa 3.25.0,
que contém a [correção do mysql2](https://github.com/advisories/GHSA-f763-mv98-7rv9).
O sistema continua usando PostgreSQL com o adaptador `@prisma/adapter-pg`.

Na próxima atualização do Prisma, conferir a versão resolvida de `mysql2` e
remover o override se a dependência já estiver corrigida. Validar com
`npm ci`, `npm audit`, `npm audit --omit=dev` e o fluxo de qualidade do GitHub.
Manter o bloqueio da compilação em caso de aviso crítico.

## Último administrador ativo — 22/11/2026

Ativação/desativação web, exclusão web e alteração de status mobile compartilham
o advisory lock transacional `admin-user-access`. A conta e a contagem de ADMIN
ativos não excluídos são lidas após o lock, na mesma transação da alteração.
Desativação e exclusão concorrentes não podem remover o último ADMIN ativo.
Excluir uma conta ADMIN já inativa não consome o acesso do ADMIN remanescente.
O teste `admin-user-access.test.ts` cobre duas desativações concorrentes com
contas fictícias e bloqueio transacional simulado; a validação PostgreSQL deve
usar banco isolado, nunca contas reais.

## Correção de dependência crítica — 04/11/2026

Antes de publicar as correções de financeiro/sessão/manutenção, `npm audit`
identificou GHSA-2464-fhr4-w9xw (CVE-2026-96889), execução remota de código na
otimização de imagens SVG do Next.js. A faixa afetada inclui 15.5.25; a primeira
versão corrigida é 15.5.28. O projeto permanece na série 15.5 e alinha
`next`/`eslint-config-next` em 15.5.28 e `sharp`/`overrides.sharp` em 0.35.5.
Não há alteração de schema, autenticação ou permissões por essa atualização.
O lock deve ser regenerado e audit, testes, typecheck, lint e build precisam
ser verificados novamente antes do deploy. Isso não implica ausência de outros
avisos de dependências.

Referências: [advisory oficial](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw)
e [boletim Next.js](https://nextjs.org/blog/nextjs-security-update-october-14-2026).

Validação local após o patch: 359 testes aprovados, TypeScript e lint aprovados;
`npm audit --audit-level=critical` aprovado, com zero críticos. A consulta ainda
apontou 15 avisos altos e 5 moderados; devem ser triados separadamente. O lock
alterou somente Next.js/ESLint correspondente e Sharp/libvips para as plataformas
suportadas. Build e verificações HTTP da imagem candidata antecedem o deploy.

## Objetivo

Este documento registra o que protege o Candy English, o que depende da infraestrutura externa e como verificar cada controle. Nenhuma camada isolada impede todo ataque; o objetivo e reduzir superficie, limitar abuso, detectar incidente e recuperar o servico sem perder dados.

## Estado dos 15 controles

| # | Controle | Estado | Evidencia e proxima barreira |
|---|---|---|---|
| 1 | Protecao contra DDoS | Externo pendente | O app fica atras do proxy Oracle, mas absorcao de ataque volumetrico exige CDN/anti-DDoS antes do servidor. Ativar Cloudflare ou equivalente sem expor o IP de origem. |
| 2 | WAF | Externo pendente | CSP e validacao no app nao substituem WAF. Ativar regras gerenciadas OWASP no provedor de borda, primeiro em modo de observacao. |
| 3 | Rate limiting | Parcial | Login web/mobile limita 8 falhas por conta e 30 por origem em 15 minutos. Limite geral por rota/IP deve ser feito na borda para nao sobrecarregar o Node. |
| 4 | Brute force e credential stuffing | Implementado no login | Resposta generica, hash ficticio para email inexistente, locks transacionais e limite por conta/origem. Alertas agregados usam `LoginAttempt`. |
| 5 | MFA/2FA de administradores | Retirado por pedido em 2026-09-08 | Todas as roles usam email e senha. Campo, verificacao TOTP e painel/actions removidos; registros antigos cifrados ficam preservados e inertes. Senha vazada nao tem mais a barreira de segundo fator. |
| 6 | Controle de acesso e permissoes | Implementado no app | `auth()` e role sao validados nas actions/rotas, com autorizacao por dado para aluno/teacher/admin. UI escondida nunca e a unica barreira. |
| 7 | Protecao das APIs | Parcial forte | Rotas privadas autenticam, validam payload com Zod, limitam login e evitam IDs livres. WAF/rate limit de borda e inventario periodico continuam necessarios. |
| 8 | SQL Injection, XSS e CSRF | Implementado por padrao, revisar continuamente | Prisma parametriza consultas, React escapa texto, Auth.js protege o fluxo de credenciais e CSP reduz impacto de XSS. Toda query raw, HTML injetado e nova action exigem revisao. |
| 9 | Sessoes e cookies | Implementado | Auth.js usa sessao assinada, cookies seguros em HTTPS e `sessionVersion` para revogacao; sessoes moveis guardam hashes e possuem rotacao/revogacao. |
| 10 | Banco nao exposto | Implementado no Compose | PostgreSQL nao publica porta no host; somente a rede Docker acessa. O app publica em `127.0.0.1` por padrao. Firewall Oracle deve manter 5432 fechado. |
| 11 | Senhas, chaves e `.env` | Implementado no repositorio | `.env`, `private/`, segredos e uploads sao ignorados. Senhas usam bcrypt; cofre e registros MFA legados usam cifra autenticada; respostas/logs nao exibem valores. Segredos reais ficam apenas no servidor. |
| 12 | Logs, monitoramento e alertas | Notificação configurável | `monitor-production.sh` verifica saúde, contêineres, disco, backup e falhas de login. O cron registra incidentes no journal. Quando houver webhook, somente uma resposta HTTP 2xx inicia o intervalo de supressão de alertas repetidos. Em caso de falha, a próxima execução tenta entregar o alerta novamente. |
| 13 | Backup e recuperacao | Implementado local; copia externa pendente | Backup cifra banco+storage, valida checksums e possui restore drill isolado. Ainda e obrigatoria uma copia externa/imutavel com credencial e retencao proprias. |
| 14 | Dependencias e correcoes | Automatizado | CI valida schema, testes, tipos, lint, build e bloqueia vulnerabilidade critica. Dependabot abre atualizacoes semanais. Alertas presos ao Prisma nao devem ser resolvidos por downgrade forcado. |
| 15 | Pentest periodico | Processo externo pendente | Contratar teste autenticado ao menos anual e apos mudanca importante em auth, financeiro ou upload. Corrigir por severidade e repetir o teste das falhas encontradas. |

## Atualizacao de dependencias em 09/09/2026

A auditoria bloqueou a entrega de vendas por avisos criticos no Next.js 15.5.22. Foram fixadas as versoes `next`/`eslint-config-next` em `15.5.25` e `sharp` (incluindo override) em `0.35.4`, mantendo Next.js 15 e sem migration. A atualizacao cobre o processamento de imagens do framework e o uso direto do Sharp em uploads. Nao usar `npm audit fix --force` nem reduzir o gate critico para contornar o alerta.

Referencias oficiais: [Next.js / AVIF](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4), [Next.js / Windows](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36), [Sharp 0.35.4](https://github.com/lovell/sharp/releases/tag/v0.35.4).

Validar auditoria, testes unitarios (incluindo conversao de imagens), tipos, lint e build; em Docker, validar checkout, login, avatar e health. Alertas altos remanescentes devem ser triados separadamente, sem downgrade forcado do Prisma.

Auditoria local apos a atualizacao: `npm audit --audit-level=critical` retornou `0`, com zero criticos e 12 alertas altos transitivos (`brace-expansion`/ESLint, `deepmerge-ts`/Prisma e `mysql2`). Este resultado nao significa ausencia de riscos. O projeto usa PostgreSQL; atualizar Prisma por downgrade automatico para resolver a auditoria nao foi autorizado nem aplicado.

## Monitoramento no Oracle

O script `scripts/monitor-production.sh` nao altera dados. Ele retorna `0` quando tudo esta normal e `1` quando encontra indisponibilidade, container parado, disco alto, backup antigo ou muitas falhas de login.

Preparacao opcional de alerta externo, sem versionar o endpoint:

```bash
cd /home/ubuntu/projetos/candy-english
install -d -m 700 private
install -m 600 /dev/null private/monitor.env
nano private/monitor.env
```

Conteudo do arquivo privado:

```dotenv
CANDY_ALERT_WEBHOOK_URL="https://endpoint-seguro-fornecido-pelo-operador"
```

Teste manual:

```bash
./scripts/monitor-production.sh
```

Cron a cada cinco minutos:

```cron
*/5 * * * * flock -n /tmp/candy-monitor.lock bash -lc 'cd /home/ubuntu/projetos/candy-english && ./scripts/monitor-production.sh' 2>&1 | logger -t candy-monitor
```

Variaveis opcionais: `CANDY_PUBLIC_HEALTH_URL`, `CANDY_BACKUP_DIR`, `CANDY_MAX_BACKUP_AGE_HOURS`, `CANDY_MAX_DISK_PERCENT`, `CANDY_LOGIN_FAILURE_ALERT_THRESHOLD`, `CANDY_ALERT_REPEAT_MINUTES`, `CANDY_MONITOR_STATE_DIR` e `CANDY_MONITOR_ENV_FILE`.

## Protecao de borda ainda necessaria

Cloudflare ou servico equivalente precisa ser configurado fora do repositorio:

1. proxy DNS somente para o site, mantendo email e outros registros intactos;
2. SSL estrito ate o Oracle;
3. regras gerenciadas de WAF em observacao antes de bloquear;
4. rate limit especifico para login e rotas publicas de escrita;
5. bloqueio do acesso direto ao Oracle, aceitando HTTP/HTTPS apenas pelos IPs da borda quando operacionalmente seguro;
6. alerta de picos 4xx/5xx e trafego anormal.

Alterar nameserver, firewall ou IP de origem sem acesso de recuperacao pode derrubar o site. Essa etapa exige acesso ao DNS/Cloudflare e deve ter rollback testado.

## Rotina minima

- A cada 5 minutos: monitor de health/containers/disco/backup/login.
- Diariamente: backup criptografado e verificacao.
- Semanalmente: restore drill e triagem do Dependabot/auditoria.
- Mensalmente: revisar usuarios Admin, acessos, portas publicas, logs e restaurabilidade externa.
- Anualmente ou apos mudanca critica: pentest autenticado independente.

## Resposta a incidente

1. preservar logs e estado antes de reiniciar;
2. revogar sessoes/credenciais afetadas e conter a origem na borda;
3. confirmar integridade de banco, uploads e ultimo backup;
4. corrigir a causa com mudanca rastreavel e validar smokes;
5. restaurar somente por ambiente/volume novo quando houver suspeita de corrupcao;
6. registrar linha do tempo, alcance, dados afetados e medidas preventivas.

### Catty · conteúdo e orçamento

O servidor filtra tentativas comuns de substituir as regras, pedidos de conteúdo
impróprio e indícios de risco pessoal. Mensagens bloqueadas recebem orientação
local antes de histórico, novas memórias ou geração externa. A filtragem por
padrões pode errar nos dois sentidos e não substitui supervisão pedagógica.
O histórico fornecido somente pelo cliente não pontua exercícios e não é
repassado à IA. A tela de orçamento exige ADMIN ativo, valida formato,
versão e conta no servidor. O acesso ao relatório requer ADMIN ou TEACHER
ativo e lista só estudantes ativos. Nenhuma permissão nasce do texto do chat.
