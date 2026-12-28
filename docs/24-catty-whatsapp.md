# Catty no WhatsApp — especificação da primeira versão

## Reconexão da sessão existente

O serviço `catty-evolution` usa a imagem 2.3.0 fixada por digest. O parâmetro
`CONFIG_SESSION_PHONE_VERSION` fica vazio para o Baileys consultar a versão
atual do WhatsApp Web ao abrir uma conexão. O valor fixo anterior ficou
desatualizado. Em 28/12/2026, reiniciar o socket com a versão antiga manteve
`connecting`. Recriar somente o conector com detecção automática restabeleceu
`open` e o acesso ao grupo previamente autorizado, sem novo pareamento.
O erro genérico dos envios anteriores não permite atribuir uma causa única
a cada falha.

Para diagnosticar, diferenciar o estado ao vivo da Evolution do registro
persistido e do heartbeat do worker. Um banco com estado `open` ou worker
saudável não comprova conexão. Se o aplicativo do telefone removeu o vínculo,
pedir novo pareamento ao responsável. Evitar tentativas em sequência.
Para aplicar uma correção de configuração com a sessão preservada, conferir
o projeto, o volume, a rede e a imagem e usar
`docker compose up -d --no-deps --no-build --pull never catty-evolution`.
Não apagar volumes nem executar logout. Confirmar o estado ao vivo e o
identificador autorizado do grupo sem enviar mensagem. Preservar as pausas,
o agendamento e a proteção contra reenvio.

## Medição de IA

As respostas privadas da OpenAI lidas pelo serviço geram um evento `[catty-usage]` no canal `whatsapp` com modelo e contagens de tokens, inclusive quando o texto for recusado pela validação. O evento não contém conversa, contato ou identificação de usuário. As permissões e pausas continuam independentes do chat no AVA. Consulte `docs/catty-comportamento.md` para os limites dessa medição.

## Atualização: bom-dia diário — 17/09/2026

O responsável aprovou a implementação, migration e ativação de uma única rotina
no grupo Interno, às 08:00 em São Paulo, e um envio atrasado nesta data.
`docs/28-catty-bom-dia.md` é a referência atual para esta exceção. Substitui apenas
as afirmações históricas abaixo de que nenhum agendamento de grupo existe.
Conversas privadas continuam sob a pausa original; a rotina tem ativação/pausa
próprias e explícitas em Rotina. Avisos de aula/pagamento, leitura de grupos,
vínculo por pessoa e outros comandos continuam fora desta entrega.

## Rotina ADMIN e teste pontual no grupo (13/09/2026)

- Nova área `/ava/rotina`, com atalho **Rotina** no grupo Catty da navegação
  ADMIN. Exige sessão ADMIN e conta atual ativa/não excluída no banco. O retorno
  do login preserva a rota e a data; Teacher/Student não recebem esses dados.
- Consulta somente leitura: dia da Agenda e competência do Financeiro,
  mensalidades em aberto/vencidas, contagem de pagas e doces pendentes com
  produto/quantidade/valor. Não soma doces duas vezes nem interpreta cadastro
  financeiro incompleto como dívida vencida. Vencidos são relativos ao dia
  atual em `America/Sao_Paulo`, não à data histórica selecionada.
- `AgendaLesson` usa suas ocorrências/status reais; `SCHEDULED` não comprova
  presença. `Sale.invoiceDueDate` é data civil e não deve ser deslocada pelo
  fuso. Cadastros/ocorrências inativos e vendas estornadas não entram na lista.
- Mostra estado real do canal, fila, manutenção e últimas 12 ações auditadas.
  Avisos de aula, pagamento e grupo aparecem **Não configurada**, sem próxima
  execução. Não há formulário de agendamento ou scheduler de lembretes nesta
  versão: frequência, destinatários e conteúdo ainda serão escolhidos.
- Tela sem escrita, consulta à IA ou envio WhatsApp. Nenhuma migration,
  dependência, mudança de role, cobrança ou regra da fila é necessária.
  A proposta de liberação individual abaixo continua pendente de implementação.
- Teste real de grupo autorizado explicitamente nesta conversa em 12/09:
  conferidos grupo único `Interno`, conexão aberta, ADMIN ativo e canal pausado;
  reserva de operação única em `CattyWhatsappAudit` antes de uma única chamada.
  Transporte retornou HTTP 201 e identificador válido, status `PENDING`.
  Auditoria `GROUP_TEST_ACCEPTED` registra aceite, não entrega/leitura; não
  houve retry nem ativação do canal. Texto identificava o teste, sem dados de
  alunos ou financeiro. Não versionar JID, telefone, mensagem ou credenciais.
- Cobertura: testes de domínio/dados/UI e callback; `scripts/auth-smoke.ts`
  inclui rota anônima, callback com data, ADMIN e bloqueio Teacher/Student.
  Comandos: `npx tsx --test src/lib/__tests__/catty-routine*.test.*`,
  `npm run typecheck`, `npm run lint`, `npm run build` e smokes Docker.
- Conferência visual isolada com dados fictícios: 320, 768, 1024 e 1440 px,
  sem overflow horizontal ou nomes cortados; campo de data navegável por
  teclado, preferência de movimento reduzido aplicada e console sem erros.
  Não confundir esta prévia visual com prova de acesso autenticado em produção.
- Audit nativo em 13/09: 0 críticas e 12 altas preexistentes, concentradas no
  tooling ESLint/Prisma e transitivas (incluindo `mysql2`, não usado pelo banco
  PostgreSQL do app). Nenhuma dependência/lockfile alterado. A nova tela não
  encaminha entrada externa a configuração/globs dessas ferramentas; atualização
  e avaliação completa das transitivas permanecem pendentes para revisão até
  20/09/2026. Não aplicar `audit fix --force` junto desta entrega.
- Validação local do incremento: 313 testes gerais/mobile/JSX (9 novos),
  Prisma validate, TypeScript, lint e build aprovados. Prévia fictícia encerrada
  e helper temporário removido; nenhuma fixture visual gravada no banco.
- Primeiro smoke publicado detectou HTTP 200 anônimo com redirecionamento em
  streaming causado por `loading.tsx`; a resposta não continha dados internos.
  O skeleton passa a ficar em `Suspense` explícito, abaixo dos dois guards,
  preservando o redirecionamento HTTP e o callback antes de iniciar streaming.
  O smoke existente é o teste de regressão; não aceitar 200 no teste para
  contornar a falha. Correção `bc9d03e` validada e publicada em 13/09/2026.
- Publicação concluída: incremento `b6e15d3` e correção `bc9d03e` enviados ao
  GitHub e incorporados no Oracle, preservando o overlay WhatsApp, sem migration.
  Repetidos 313 testes, typecheck, lint e build. Auth/avatar passaram no candidato
  e os três smokes publicados passaram (46 linhas OK). HTTP público: health 200;
  Rotina anônima 307 com callback/data preservados e cache privado/no-store.
  Imagem ativa igual à construída, app saudável e worker recente; canal pausado.
  Candidato removido e zero contas temporárias desta validação remanescentes.
  O teste de grupo permanece aceito, sem nova chamada ou confirmação de leitura.
- Cuidado operacional: `docker compose run` dos tools pode recriar o app por
  dependência quando a imagem mudou; isso ocorreu ao validar o candidato.
  Usar `--no-deps` nos smokes de candidato quando app/banco já estão saudáveis,
  para manter separadas a validação candidata e a publicação. Os três smokes
  finais foram executados com `--no-deps` contra o app publicado.
- Arquivos do incremento: `src/app/ava/rotina/page.tsx` e `error.tsx`, componentes
  `catty-routine-panel.tsx`/`catty-routine-loading.tsx`, navegação
  `ava-workspace-shell.tsx`, domínio/dados `catty-whatsapp/routine-*.ts`, validação
  `validations/catty-routine.ts`, callback `ava-callback-url.ts`, três arquivos
  `catty-routine*.test.*` e `scripts/auth-smoke.ts`; documentação em AGENTS,
  decisões, Financeiro, Agenda, Catty, contexto rápido e plano/checklist.

## Proposta: liberação por pessoa, boas-vindas e grupo Interno (12/09/2026)

**Status: especificação para aprovação; não implementada.** A alteração aditiva
de banco e a publicação desta etapa dependem de aprovação do responsável.
Não confundir esta proposta com a versão GPT-5.4 já publicada abaixo.

### Objetivo e limites

- O ADMIN escolhe, em `/ava/whatsapp`, uma conta ativa do AVA e libera a Catty
  para aquele telefone. Nome, perfil e telefone mascarado aparecem juntos.
  Selecionar alguém não envia mensagem nem ativa o canal automaticamente.
- Separar a liberação geral das preferências **Avisos de aula** e **Avisos de
  pagamento**. Ambas começam desligadas; a tela informa que são preferências
  preparadas, enquanto os disparos ainda não estiverem implementados.
- ADMIN e TEACHER vinculados e liberados podem conversar com a Catty.
  STUDENT pode receber os avisos escolhidos, mas suas mensagens não acionam IA,
  ferramentas ou consultas. `SAIR` continua funcionando para todos.
- Somente ADMIN administra permissões. Receber avisos ou ser integrante de um
  grupo não concede acesso ao Financeiro, à Agenda ou à administração do AVA.
- O vínculo dos dois contatos administrativos já autorizados foi confirmado
  pelo responsável nesta conversa. Aplicá-lo por identidade exata e estado
  esperado, com auditoria, sem publicar emails/telefones ou embuti-los em migration.

### Persistência e autorização propostas

- Adicionar vínculo opcional e único `CattyWhatsappContact.userId` com `User`;
  flags de aula/pagamento inicialmente falsas e marcador duradouro de primeira
  tentativa de boas-vindas. Manter telefone cifrado e hash único existentes.
- Contatos antigos não ganham vínculo/role automaticamente por nome. Contatos
  sem vínculo válido ficam impedidos de conversar, mesmo se antes autorizados.
- Conferir conta ativa, não excluída, telefone atual, consentimento e role tanto
  na entrada quanto imediatamente antes do envio. Revogação, troca de telefone
  ou desativação devem invalidar itens pendentes; não basta ocultar o botão.
- Sem telefone válido não é possível liberar. Aceitar formato brasileiro com
  DDD e normalizar para E.164, rejeitando formato inválido, números fictícios
  evidentes, telefone compartilhado/ambíguo ou já vinculado a outra conta.
  Formato válido não comprova posse nem existência de uma conta WhatsApp.
- Alteração do telefone exige nova liberação; nunca transferir autorização para
  o novo número silenciosamente. Não modificar o telefone de uma conta apenas
  porque outra pessoa o informou em uma conversa com a Catty.
- A liberação da equipe registra quem autorizou e quando, mas não deve inventar
  consentimento do destinatário. Exibir confirmação de autorização para contato,
  permitir retirada imediata e manter a orientação `SAIR` nas mensagens.

### Boas-vindas e personalidade

- Incluir apresentação no primeiro envio individual, manual ou automático.
  Não depender do histórico de conversa, que expira em 24 horas.
- Reservar a primeira tentativa na mesma transação que marca o envio, sob o
  lock/lease existentes. Timeout ou entrega incerta não geram repetição
  automática; o sistema não pode prometer entrega exatamente uma vez.
- Pausar, reiniciar ou revogar/liberar o mesmo contato preserva o marcador.
  Exclusão definitiva dos dados, solicitada separadamente, pode reiniciar essa
  apresentação numa futura autorização; não reter conteúdo só para evitá-la.
- Reusar a identidade oficial de `catty-personality.ts`: calorosa, direta,
  levemente felina, com humor discreto e inglês curto quando fizer sentido.
  Nada de abertura genérica em toda resposta, excesso de emojis ou cobrança
  constrangedora. A Catty se identifica como assistente com IA.
- Exemplo de primeira apresentação: “Miau! 🐾 Sou a Catty, a assistente com IA
  da Candy English. Vou trazer os avisos que a equipe liberar por aqui.
  Para parar de receber mensagens, envie SAIR.” Para a equipe autorizada,
  pode acrescentar convite curto para conversar, sem prometer consultas ainda
  inexistentes. Não acrescentar esse convite para alunos nesta fase.

### Grupo Interno

- Consulta somente leitura no transporte retornou HTTP 200 e um único grupo
  chamado `Interno`, com 5 participantes no momento da verificação.
  Não foram lidas mensagens nem enviados avisos; não versionar JID ou membros.
- Preparar cadastro de destino de grupo separado dos contatos individuais,
  com JID cifrado/hash único, nome, autor/data da autorização e envio desativado.
  A seleção deve usar o identificador exato conferido no servidor, nunca apenas
  nome informado pelo cliente. Se houver nomes duplicados, exigir escolha.
- Nesta etapa, grupos continuam sem conversa automática e sem disparos. Os
  lembretes, horários e conteúdo serão escolhidos pelo responsável depois.
  Nenhum detalhe de inadimplência individual ou dado financeiro será publicado
  em grupo por inferência; isso exige regra própria de privacidade e escopo.
- Referência do transporte: [endpoint oficial Fetch All Groups](https://github.com/evolution-foundation/docs-evolution/blob/main/v2/api-reference/group-controller/fetch-all-groups.mdx).

### Estrutura, padrões e validação

- Stack existente: Next.js 15, TypeScript, PostgreSQL 17, Prisma 7, Zod e
  React Hook Form. Sem nova dependência, provedor, serviço ou compartilhamento
  com Miauby. Preservar o chat pedagógico web/mobile e seu modelo atual.
- Domínio e guardas: `src/lib/catty-whatsapp/`; validação:
  `src/lib/validations/catty-whatsapp.ts`; ações/página:
  `src/app/ava/whatsapp/`; UI: componentes `catty-whatsapp-*` em
  `src/components/ava/`; dados: schema e migration em `prisma/`.
- Exemplo do padrão existente a preservar: `await requireWhatsappAdmin();`
  antes de leitura administrativa e `getPrisma()` para persistência. Nunca
  confiar em role, nome, destinatário ou flags recebidos da UI sem revalidação.
- Testes com `node:test` em `src/lib/__tests__/catty-whatsapp-*.test.ts`,
  transporte/IA falsos e smoke isolado: telefone ausente/inválido/duplicado,
  estudante inbound bloqueado, STAFF ativo permitido, conta excluída/troca de
  role/telefone durante fila, `SAIR`, preferências, dois workers, reinício,
  expiração do histórico e entrega incerta sem duplicar boas-vindas.
- Comandos previstos: `npx tsx --test src/lib/__tests__/catty-whatsapp-*.test.ts`,
  `npm run prisma:validate`, `npm run typecheck`, `npm run lint`, `npm run build`
  e `npx tsx scripts/catty-whatsapp-smoke.ts --isolated-schema` no ambiente de
  teste configurado, com rede de envio bloqueada e remoção das fixtures.
- Sempre: testes antes da entrega, auditoria sem conteúdo/segredos, nomes
  legíveis e UI responsiva. Pedir aprovação antes da migration; não adicionar
  dependências ou modificar CI sem necessidade aprovada. Nunca testar com
  contatos reais, ligar o canal ou conceder acesso amplo ao banco para a IA.
- Antes de produção: backup verificável, validar migration isolada, manter
  `docker-compose.whatsapp.yml`, migrar antes de recriar o app, executar smokes
  servidor/auth/avatar e confirmar canal pausado. Rollback preserva tabelas e
  histórico; nenhuma migration destrutiva para voltar à versão anterior.
- Evidência desta análise: worker recente, canal pausado e apenas uma mensagem
  `SENT` (teste anterior), sem itens pendentes. Nenhuma alteração de dados,
  schema ou aplicação foi feita nesta etapa de especificação.

## GPT-5.4 no canal (12/09/2026)

- Pedido explícito do responsável: usar `gpt-5.4` no WhatsApp. O modelo é
  configurável por `CATTY_WHATSAPP_OPENAI_MODEL`, independente de
  `OPENAI_CATTY_MODEL`. Não altera o modelo nem o custo contratado do chat
  pedagógico web/mobile automaticamente.
- Toda conversa autorizada usa OpenAI, sem exigir chamar "Catty" pelo nome.
  Uma chamada por geração, até 280 tokens de saída, `reasoning.effort=none`,
  timeout de 12 segundos e `store=false`. Sem chave, erro ou resposta inválida,
  usa repertório local; não faz uma segunda chamada paga ao Gemini.
- Mantidos os limites existentes de 100 mensagens/24h no canal, 10 por contato/h,
  20 pendentes, histórico curto, autorização, opt-out e pausa. Esses limites não
  são um teto financeiro mensal nem uma quota diária individual de tokens.
- A troca do modelo não concede permissões administrativas aos telefones.
  Consulta financeira, agenda e grupos continuam pendentes de implementação
  própria, com vínculo de identidade validado, permissões e testes. Não liberar
  grupos antes de o responsável indicar quais e quais tipos de aviso podem receber.
- Próxima etapa pedagógica proposta, ainda não ativada: quota persistente por
  usuário, orçamento global com bloqueio, medição de entrada/saída e histórico
  resumido. Não usar apenas o rate limit em memória como controle de gasto.
- Testes `catty-whatsapp-reply.test.ts` usam fetch falso; nenhum teste envia
  WhatsApp, acessa dados de alunos ou consome API paga.
- Validação local: 6 testes novos, 291 gerais, 9 de autenticação mobile,
  TypeScript, lint e build aprovados. Audit: 0 críticas e 12 altas preexistentes;
  nenhuma dependência modificada. Sem migration ou alterações em roles.
- Estado operacional conferido nesta etapa: número pareado anteriormente,
  primeiro teste recebido pelo responsável, dois contatos explicitamente
  autorizados cadastrados via serviço administrativo auditado, fila vazia e
  canal ainda pausado. Não registrar telefones completos em Git. Identidade
  administrativa da segunda pessoa aguarda confirmação; não existe vínculo de
  permissão por telefone nesta versão.
- Publicação confirmada: commit `e9f8984` enviado ao GitHub e integrado no
  Oracle, preservando os merges operacionais existentes. Imagem anterior mantida
  em `candy-english-app:pre-gpt54-e9f8984`. Apenas o app Candy foi recriado;
  overlay e sessão Evolution preservados, sem migração.
- 14 verificações isoladas da fila passaram e o schema temporário foi removido.
  No app publicado, smokes de servidor, autenticação e avatar passaram; imagem
  em execução corresponde à recém-construída, app saudável, worker recente,
  Evolution `open`, dois contatos autorizados e nenhuma nova mensagem WhatsApp.
- Uma consulta pontual paga de validação, sem dados pessoais e sem envio ao
  WhatsApp, retornou HTTP 200, `gpt-5.4-2026-03-05`, status `completed`, 2.357
  tokens de entrada e 55 de saída. Custo estimado sem desconto de cache:
  US$ 0,0067175 com entrada a US$ 2,50/milhão e saída a US$ 15/milhão.
  Isso não mede o custo médio dos alunos: histórico e personalização mudam a
  entrada. Com 2.357 tokens de entrada e o teto de 280 de saída, o exemplo seria
  US$ 10,09/1.000 respostas, sem áudio, ferramentas, impostos ou câmbio.

Referência de modelo e preços: [OpenAI GPT-5.4](https://developers.openai.com/api/docs/models/gpt-5.4).
Valores dependem do consumo total de tokens, inclusive instruções e contexto;
áudio e ferramentas, se adicionados no futuro, têm custos separados.

Status em 11/09/2026: implementação autorizada pelo usuário ao pedir continuidade
após a apresentação desta proposta. Tabelas e serviços exclusivos aprovados;
pareamento e ativação permanecem separados da instalação.

## Objetivo e escopo

Disponibilizar a Catty no WhatsApp para uso interno e poucos contatos externos
autorizados. Reaproveitar os padrões comprovados do Miauby, sem copiar seu domínio
de farmácia nem compartilhar sua sessão, credenciais, filas ou banco.

A primeira versão terá painel administrativo, conexão por QR Code, pausa geral,
contatos autorizados, conversa textual com a Catty e envio manual individual.
Comandos de negócio serão definidos posteriormente pelo usuário neste projeto.
Não haverá acesso a financeiro, contratos, alunos, senhas ou ações do AVA pelo
WhatsApp nesta etapa. O telefone não confere uma role do AVA.

## Arquitetura proposta

WhatsApp → Evolution API exclusiva da Candy → webhook autenticado do Candy →
fila persistente → resposta textual da Catty → envio pela Evolution API.

- Next.js 15, TypeScript, Prisma 7 e PostgreSQL 17 existentes.
- Painel `/ava/whatsapp`, acessível apenas por `ADMIN`, com atalho na seção Catty.
- Actions validam sessão, role e conta ativa no servidor a cada operação.
- Modelos `CattyWhatsapp*` isolam contatos, estado operacional e mensagens da
  Catty dentro do banco Candy. Migration exclusivamente aditiva.
- Evolution API e worker em serviços Docker separados, com limites de recursos,
  credenciais e volumes próprios. Banco do transporte não exposto publicamente.
- Integração desligada por padrão. Pareamento e ativação são ações explícitas;
  conectar o número não deve liberar automaticamente as respostas.
- Usar APIs HTTP e bibliotecas já instaladas; não adicionar dependências npm
  nesta etapa sem necessidade demonstrada.
- Reutilizar personalidade e regras seguras da Catty por uma entrada própria
  de canal. Não simular login ou chamar o handler autenticado com usuário fictício.
- Históricos web/mobile e WhatsApp permanecem separados. Nenhuma memória pessoal
  de aluno ou informação interna do AVA é enviada ao provedor de IA.

## Comportamento e limites

1. Admin cadastra um contato com nome, telefone internacional e confirmação de
   autorização para receber mensagens. O contato pode ser bloqueado depois.
2. Somente mensagens textuais recentes de contatos autorizados entram na fila.
   Ignorar grupos, status, mensagens próprias, eventos de outra instância,
   sincronizações antigas, anexos e contatos desconhecidos.
3. Mensagens repetidas do provedor não geram uma nova resposta. Identificador de
   instância e identificador da mensagem compõem a chave de deduplicação.
4. Processamento limitado por contato e globalmente, com fila pequena e prazo de
   validade. Um contato não pode consumir toda a capacidade da Catty.
5. Antes de qualquer envio, revalidar pausa geral e autorização do destinatário.
   Não enviar automaticamente toda uma fila antiga ao reativar o canal.
6. Envio manual exige destinatário autorizado, texto, confirmação e identificador
   de operação contra clique duplicado. Não criar disparos em massa.
7. Pedido de interrupção do destinatário bloqueia novos envios; não depender da
   IA para reconhecer essa ação. A UI deixa o bloqueio e seu motivo visíveis.
8. Em timeout após tentativa de envio, registrar entrega incerta para verificação,
   sem repetir automaticamente e arriscar duplicidade. Não prometer exactly-once
   em uma integração externa sem suporte transacional do provedor.
9. QR Code é temporário e visível somente ao admin; não vai para logs, auditoria
   persistente ou documentação. Status e erros são sanitizados.
10. Sem áudios, imagens, cobranças, lembretes agendados ou comandos operacionais
    nesta primeira versão. Novos comandos terão permissão e testes próprios.

## Proteção e retenção propostas

- Webhook com segredo exclusivo, verificação em tempo constante e limite de
  tamanho do corpo antes do parsing. Não transportar o segredo na query string.
- Worker com autenticação interna distinta; não usar a sessão do navegador.
- Telefones e conteúdo persistido criptografados com AES-256-GCM; hash com chave
  para busca do telefone; exibição mascarada na listagem administrativa.
- Segredos apenas no ambiente/cofre autorizado; nunca no cliente ou Git.
- Proposta de retenção: conteúdo das conversas por até 24 horas; metadados
  mínimos de entrega e auditoria por até 30 dias. Deduplicação e validade dos
  eventos devem continuar seguras depois da limpeza. Contatos autorizados
  persistem até remoção administrativa, sem reaproveitar autorização expirada.
- Logs não registram texto das conversas, telefone completo, QR ou respostas
  integrais dos serviços externos. Auditoria registra ação, autor e horário.
- Avisar sobre o uso de IA e oferecer interrupção das mensagens. A política de
  privacidade deve descrever o canal antes da ativação.

## Estrutura prevista e estilo

- `src/lib/catty-whatsapp/`: domínio, transporte, fila e geração de resposta.
- `src/lib/validations/`: validações Zod de entrada administrativa.
- `src/lib/__tests__/catty-whatsapp-*.test.ts`: testes unitários com `node:test`.
- `src/app/api/catty/whatsapp/`: webhook e endpoint interno do worker.
- `src/app/ava/whatsapp/`: página e actions administrativas.
- `src/components/ava/`: componentes do painel seguindo a direção visual Candy.
- `prisma/`: modelos e migration aditiva.
- `scripts/`: worker e smoke com fixtures temporárias.
- `ops/`: configuração Docker isolada do transporte.

Seguir Server Components para leitura, server actions para escrita, `getPrisma()`
para banco e validação explícita de autorização. Exemplo de contrato pretendido:

```ts
type CattyWhatsappResult =
  | { ok: true; message: string }
  | { ok: false; message: string };
```

Nenhum erro retornado ao cliente deve incluir o objeto bruto do provedor.

## Critérios de aceite e testes

- Admin acessa o painel; anônimo, aluno, professor e admin desativado não gerenciam
  o canal, nem por acesso direto às actions.
- Configuração incompleta ou canal pausado não provoca chamadas de envio.
- QR funciona com o contrato da versão Evolution selecionada; a sessão Miauby
  permanece intocada. Validar o transporte com mock antes do pareamento real.
- Duplicação, concorrência, bloqueio, opt-out, limite, atraso e retomada não
  provocam envios extras. Testes de falha distinguem erro certo de entrega incerta.
- Conteúdo criptografado não aparece em colunas de texto simples ou logs.
- Painel legível em celular e desktop, navegação por teclado, estados vazio,
  carregando e erro, sem botões encobertos pela Catty.
- Fluxos de login, Catty web/mobile, financeiro e vendas continuam passando nos
  testes existentes. Nenhum teste envia WhatsApp ou altera movimentações reais.

Comandos existentes de validação:

```bash
npx tsx --test src/lib/__tests__/catty-whatsapp-*.test.ts
npm run test:mobile-homework
npm run test:mobile-auth
npm run prisma:validate
npm run typecheck
npm run lint
npm run build
docker compose --profile tools run --rm audit-server-smoke
docker compose --profile tools run --rm audit-server-smoke npm run audit:auth-smoke
docker compose --profile tools run --rm audit-server-smoke npm run audit:avatar-smoke
```

O comando de teste específico só será executável após a criação dos testes.
Antes do deploy: backup verificado, teste da migration em banco temporário,
candidate smoke, revisão e migração antes de recriar o app. A publicação deve
manter o canal pausado e sem pareamento até a próxima etapa com o usuário.

## Limites de execução

- Sempre: mudanças pequenas, testes antes do commit, entradas validadas, docs de
  banco/arquitetura/segurança/deploy atualizados e preservação dos dados atuais.
- Confirmar antes: novas tabelas e serviços desta proposta; qualquer dependência
  adicional, custo contratado ou expansão para comandos e dados do AVA.
- Nunca: modificar a instalação Miauby, compartilhar a sessão WhatsApp existente,
  expor segredos, testar com mensagens reais sem autorização específica ou
  afirmar pareamento/entrega sem observação.

## Riscos e decisões ainda abertas

- O transporte por Baileys é não oficial: funcionamento atual não elimina risco
  de bloqueio ou desconexão. A versão em uso no Miauby é apenas referência de
  compatibilidade, não comprovação de ausência de vulnerabilidades.
- Confirmar capacidade do Oracle antes de subir novos serviços. Se faltar
  capacidade, deixar configuração pronta e informar a limitação; não comprar
  infraestrutura nem reduzir recursos do Miauby silenciosamente.
- IA usa os provedores já configurados na Candy, sujeita às respectivas quotas e
  custos. Canal pausado não deve gerar consumo. Expor limites no painel.
- Número, contatos e comandos específicos serão escolhidos depois, sem importar
  automaticamente a base de alunos ou a agenda do telefone.
- Retenção de 24 horas/30 dias é proposta de minimização, não prazo legal afirmado.

Referências técnicas consultadas:

- [Baileys — escopo e aviso do projeto](https://github.com/WhiskeySockets/Baileys).
- [Evolution API — rotas da versão 2.3.0](https://github.com/evolution-foundation/evolution-api/blob/2.3.0/src/api/routes/instance.router.ts).
- [Evolution — configuração de webhooks](https://github.com/evolution-foundation/docs-evolution/blob/main/v2/en/configuration/webhooks.mdx).
- Referência local, somente leitura: `C:\Users\Williany\Desktop\wimifarma-com\apps\miauw-whatsapp`.

## Implementação e operação (12/09/2026)

Estado: publicado no Oracle em 12/09/2026, com canal pausado, worker saudável,
zero contatos/mensagens e Evolution sem instâncias. Pareamento ainda não feito.
Não interpretar existência do painel como canal ativo.
O usuário esclareceu que a base Miauby foi obtida de um repositório GitHub e
funcionou; a referência concreta verificada é o clone local e o transporte
Evolution existente, não um novo repositório presumido.

### Configuração

- `CATTY_WHATSAPP_ENABLED=false` é o padrão. `true` habilita infraestrutura,
  não despausa `CattyWhatsappChannel.paused`.
- Quatro segredos independentes: `CATTY_WHATSAPP_ENCRYPTION_KEY` (64 caracteres
  hexadecimais), `CATTY_WHATSAPP_WEBHOOK_SECRET`, `CATTY_WHATSAPP_WORKER_SECRET`
  e `CATTY_EVOLUTION_API_KEY` (mínimo 32 caracteres cada).
- `CATTY_EVOLUTION_DB_PASSWORD`: senha hexadecimal independente, para não
  introduzir caracteres reservados na URL interna do banco do transporte.
- Guardar segredos no `.env` protegido, nunca em commits, histórico de mensagens
  ou screenshots. Não trocar a chave de criptografia sem migração dos ciphertexts.
- Overlay `docker-compose.whatsapp.yml`; limites máximos adicionais configurados:
  worker 128 MiB, Evolution 768 MiB e banco 256 MiB. Nenhuma porta nova é publicada.
- Rede `catty-channel` liga app/worker/Evolution; banco Evolution fica apenas na
  rede interna `catty-database`. As redes e volumes Miauby não são referenciados.
- Evolution usa `evoapicloud/evolution-api:v2.3.0` fixada no digest
  `sha256:83d0833a44a08a4121c887c7d9472563a06084269739a70248058808c09c065a`,
  conferido na imagem existente. Logs Docker desse transporte são desabilitados
  porque a implementação upstream pode imprimir QR apesar do nível silencioso.
  Worker registra somente transições de saúde. Não exibir respostas brutas da API.

### Instalação / atualização

1. Validar testes, backup e restore; aplicar migration aditiva antes do app.
2. Provisionar segredos independentes sem mostrar valores. Configurar o ambiente
   habilitado somente para a infraestrutura. O banco continua pausado.
   No Linux, `node scripts/configure-catty-whatsapp.mjs --apply` cria somente
   chaves ausentes, preserva `.env` anterior com modo 600 e define `COMPOSE_FILE`
   para manter o overlay em futuros deploys. Recusa chaves inválidas/repetidas
   e configuração Compose prévia incompatível. Nunca executa pareamento/envio.
3. Usar sempre o overlay ao recriar o app quando o canal estiver instalado:

```bash
cd /home/ubuntu/projetos/candy-english
docker compose --profile tools run --rm migrate
docker compose -f docker-compose.yml -f docker-compose.whatsapp.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.whatsapp.yml up -d --no-deps app
docker compose -f docker-compose.yml -f docker-compose.whatsapp.yml up -d catty-evolution-db catty-evolution catty-worker
docker compose -f docker-compose.yml -f docker-compose.whatsapp.yml ps
```

4. Admin abre `/ava/whatsapp`, cadastra somente pessoas autorizadas e gera QR.
   Ler em WhatsApp → Aparelhos conectados. Não compartilhar QR ou sessão.
5. Consultar conexão; ativação exige estado `open` e heartbeat recente do worker.
   Somente então clicar `Ativar envios`. Não importar contatos automaticamente.
6. Validar a primeira conversa com destinatário de teste escolhido pelo usuário.
   Nenhum teste automatizado usa número real. Comandos novos continuam pendentes.

### Limites e recuperação

- Até 100 contatos; 100 mensagens aceitas/24h, 10 por contato/hora e 20 pendentes.
  Janela deslizante, limites checados sob lock; mensagens canceladas contam.
- Eventos recebidos com mais de 5 minutos ou de antes do consentimento são
  ignorados. A fila também expira em 5 minutos. `SAIR`, `PARAR`, `STOP` e frases
  previstas bloqueiam o contato sem IA, mesmo quando o canal está pausado.
- Pausar cancela QUEUED/PROCESSING. Envio já em transmissão pode terminar.
- `SENT` significa aceitação pelo transporte, não entrega/leitura confirmada.
  `UNCERTAIN` nunca é repetido automaticamente; conferir no celular primeiro.
- Worker adquire lease de 120s e processa uma mensagem por chamada, a cada 10s.
  Queda antes do envio permite retomar até 3 tentativas dentro do prazo; queda
  depois de iniciar envio vira `UNCERTAIN`. O botão não reenvia automaticamente.
- Histórico da UI contém status e autor, não texto das conversas. Consentimento
  e operação manual exigem confirmação. Autor manual precisa continuar ADMIN
  ativo na hora do envio; desativação/rebaixamento cancela a operação pendente.
- Conteúdo expira em 24h; registros/auditoria em 30 dias. Limpeza ocorre no worker
  inclusive pausado. Indisponibilidade pode atrasar a eliminação física, mas
  contexto expirado não volta à IA. Backups cifrados seguem a retenção própria
  atual de 14 dias; após restore, executar limpeza antes de reativar.
- O backup existente do banco Candy inclui as tabelas do canal. Sessão e banco
  Evolution separados não fazem parte desse backup; perda deles requer novo
  pareamento. Não copiar sessão do Miauby como forma de recuperação.

### Evidências da publicação (12/09/2026)

- 19 testes unitários aprovados; domínio, criptografia, limites de body,
  configuração, provisionamento, permissão e transporte com fetch fake.
- 14 verificações integradas aprovadas em schema temporário no PostgreSQL do
  Oracle: concorrência, deduplicação, pausa, opt-out, expiração, retenção, envio
  incerto, operação manual e lease. Schema removido no finally; zero mensagens
  reais. Admin desativado também é impedido de enviar operação manual pendente.
- 285 testes gerais (incluem os 19 da Catty), 9 testes de autenticação mobile,
  Prisma validate, typecheck, lint e build aprovados
  em 12/09. Audit npm: zero críticas e 12 altas preexistentes; nenhuma dependência
  npm foi adicionada ou atualizada neste trabalho.
- Revisão independente encontrou 3 bugs, reproduzidos com testes: opt-out antigo
  após nova autorização, erro HTTP400 pós-envio e falha tardia de worker sem lease.
  Corrigidos antes da publicação; revisão final não encontrou novos bloqueios.
- Backup cifrado `candy-20260912T115824Z.tar.gz.enc` verificado e restaurado em
  container isolado: 63 tabelas antes da migration. Migration
  `20260911140000_catty_whatsapp` aplicada sem alterações em vendas/mensalidades.
- Builds Docker de app/migrate/audit aprovados. Smokes de servidor, auth, avatar,
  vendas/fatura, financeiro Teacher e autenticação mobile passaram tanto na
  candidata quanto no app publicado; fixtures dos smokes foram removidas.
- A primeira candidata falhou no health porque o storage foi montado somente
  leitura; banco estava saudável. Com a mesma montagem gravável da produção,
  health e upload passaram. Não foi necessário alterar código do health.
- Na inicialização do worker, o YAML separou a vírgula de `tmpfs` em duas entradas.
  Corrigido em `05f5e94` usando string entre aspas; Compose resolvido conferido e
  worker iniciado saudável. Não houve liberação de mensagens durante a correção.
- HTTP público `/api/health`: banco/storage OK. App, worker e bancos saudáveis;
  Evolution respondeu HTTP 200 com zero instâncias. Nenhuma nova porta pública.
  Novos serviços com zero reinícios; Miauby/Evolution Wimifarma conservaram seus
  horários de início de agosto e não foram reiniciados.
- Commits de implementação: `faa2fee`, `2a09d19`, `a1a8c8d`, `c49af61`,
  correção operacional `05f5e94`; todos enviados ao GitHub e integrados no Oracle.
  Imagem anterior preservada em `candy-english-app:pre-catty-20260912`.
- Verificação visual autenticada e pareamento pendentes: navegador disponível
  abriu `/ava/login?callbackUrl=%2Fava%2Fwhatsapp`, sem sessão ADMIN. Testes HTTP
  autenticados confirmaram acesso ADMIN e bloqueio de Teacher/Student/anônimo.
  Nenhum QR foi solicitado nem mensagem real enviada.

### Próxima ação do responsável

Entrar como ADMIN em `/ava/whatsapp`, usar `Gerar QR Code`, escanear o QR com
o número escolhido e confirmar os contatos autorizados. Ativar respostas é uma
ação separada; conectar não despausa o canal. Comandos de negócio continuam fora
do escopo desta versão. Validar o primeiro envio somente com destinatário que
autorize o teste e verificar no celular antes de repetir qualquer envio incerto.

### Limite do ensaio de arquivos AVA — 22/11/2026

O ensaio descrito em docs/05-comandos.md passa a extrair e ler referências privadas do storage contra o PostgreSQL restaurado descartável. Essa evidência continua exclusiva do AVA. Não restaura volumes Evolution, não confere QR/sessão, pareamento, recebimento ou entrega WhatsApp. A recuperação do canal exige autorização operacional própria e novo pareamento quando necessário, preservando pausa e evitando qualquer envio real como teste.

### Medição compartilhada

A chamada privada passa pelo orçamento do ADMIN em Rotina e pelos filtros
de segurança da Catty. Falta de orçamento ou erro de medição mantém as
respostas locais. Permanecem as permissões, as pausas e as cotas próprias
do canal. A consulta administrativa não altera a conexão.
