# 18 - API móvel

## Secretaria e Financeiro — 29/12/2026

O cadastro interno sem objetivo continua compatível com clientes que exigem
texto. A leitura da Teacher devolve **Não informado** quando o objetivo está
vazio. A lista usa **Cadastro de aluno** como subtítulo alternativo. Esses
textos não são gravados na ficha.

Em `/api/mobile/v1/admin/finance/editor`, o contrato de parâmetros continua
igual. `FORECAST` salva o padrão a partir do mês informado. `CREATE` abre uma
única pendência e mantém as condições como padrão. `UPDATE` altera o lançamento
selecionado e define o padrão para os meses sem lançamento. A edição de aulas
segue independente. Os detalhes mensais usam a mesma vigência do site.

## Catty

O endpoint `/api/mobile/v1/catty/chat` compartilha a tutoria, as correções, o limite de contexto e a revisão local com o chat do site. O contrato de resposta permanece igual, inclusive `source: "fallback"` para a tutoria local. A conversa é separada por usuário, área e tarefa. Uma tela móvel sem tarefa não importa o histórico de uma tarefa específica da web. Ver `docs/catty-comportamento.md`.

O site e o app compartilham as mesmas cotas por conta. O chat novo devolve `openai` ou `fallback`. O valor anterior `gemini` continua válido no histórico. O servidor rejeita corpos acima de 32 KiB com HTTP 413 e excesso de mensagens com HTTP 429 e `Retry-After`.

## Alunos do ano anterior

Os GET administrativos de `/api/mobile/v1/admin/finance` e
`/api/mobile/v1/admin/agenda` aceitam `includePreviousYearStudents=1`.
Somente com essa opção, `finance` ou `agenda` pode trazer
`previousYearStudents` com `id` do cadastro da área, `name` e `unit`.
O formato original continua disponível para clientes instalados. A autorização
continua exclusiva de ADMIN e as consultas respeitam polo e busca por nome.

No financeiro, a primeira página de Todos mostra os cadastros de dezembro
sem lançamento no mês, conforme o documento 13. Na agenda, aparecem os
cadastros ativos com aula regular no ano anterior e sem aula ativa no mês.
Rotinas distintas do mesmo aluno conservam seus próprios identificadores.
Esses dados ficam separados das aulas, mensalidades e respectivos totais.

No GET de financeiro, combinar `includePreviousYearStudents=1` com
`includePreviousYearDetails=1` acrescenta `reference` a cada cadastro de
referência. O objeto contém apenas `amountCents`, `paymentDay` e
`paymentMethod` da mensalidade de dezembro anterior, sem compras ou estado
de pagamento. Dados incompletos retornam `null`. Sem a segunda opção, a
estrutura original de três campos permanece inalterada.

## Manutenção com access token anterior — 01/11/2026

`authorizeMobileAccess` consulta o estado atual da manutenção antes de autorizar
operações de `STUDENT`. A resposta é HTTP 503 com `error.code=MANUTENCAO`, inclusive
em leitura, escrita, chat, perfil e downloads. O token não é revogado nem recebe
nova versão por esse bloqueio; pode voltar a funcionar após a manutenção, se
ainda estiver válido. `ADMIN` e `TEACHER` continuam autorizados sem consultar
essa configuração. Login, rotação do refresh e logout mantêm seus fluxos.

As rotas preservam os erros de autenticação existentes para tokens inválidos ou
expirados. Clientes instalados recebem o código de manutenção já utilizado no
login, sem exigir mudança no formato JSON ou migração de dados.

## Integração site/app e preparação Android — 19/10/2026

Site e aplicativo mantêm o mesmo backend e banco. Alterações de dados devem
aparecer nos dois clientes após reconsulta; o financeiro nativo atualiza a tela
ativa a cada 15 segundos. Uma alteração de interface ou funcionalidade no site
também exige verificar e ajustar o recurso correspondente no app nativo,
preservando compatibilidade com versões já instaladas. Não criar um banco
financeiro paralelo nem presumir que mudanças de layout web alterem o app.

O resumo de gastos do endpoint `/admin/finance/activity` agrega a quantidade e
o valor de **todo o período/unidade**, independentemente da lista limitada aos
50 gastos mais recentes. O contrato JSON permanece compatível; o app identifica
quando mostra apenas o recorte recente. Regressão cobre 51 registros, garantindo
que o 51º também faça parte da contagem e da soma.

Os perfis Android preview/produção usam explicitamente o backend público HTTPS
e ignoram `.env` local. Configuração, requisitos de conta, passos de publicação e
evidências ficam no projeto móvel em `docs/publicacao-android.md`.

Publicação do backend em 19/10/2026: código `03abe15`, sem migration. Prisma,
TypeScript, lint e build local aprovados; 336 testes gerais e regressões
direcionadas de versão/gastos aprovados. As imagens Docker foram construídas
no Oracle e somente o app foi recriado, preservando o overlay WhatsApp. App
saudável e smokes de servidor, autenticação, avatar e sessões móveis aprovados
no ambiente publicado. Google OAuth foi ignorado por não estar configurado;
o app usa as credenciais existentes de email/senha. Imagem anterior preservada
em `candy-english-app:before-mobile-publication-20261019` para rollback.

## Objetivo

O aplicativo Candy English para Android e iOS usa o mesmo backend Next.js,
PostgreSQL, usuários, roles e regras do AVA web. A API fica sob
`/api/mobile/v1` e nunca expõe acesso direto ao banco ou ao storage.

## Autenticação

Rotas:

- `POST /api/mobile/v1/auth/login`
- `POST /api/mobile/v1/auth/refresh`
- `POST /api/mobile/v1/auth/logout`
- `GET /api/mobile/v1/auth/me`

O login usa `authenticatePasswordCredentials`, a mesma verificação de senha,
usuário ativo, rate limit e manutenção do site. O app recebe um access token de
15 minutos e um refresh token rotativo de 30 dias.

Controles:

- tokens aleatórios com prefixos diferentes;
- somente SHA-256 dos tokens no PostgreSQL;
- refresh de uso único, com detecção de replay;
- vínculo com `MobileDevice.installationId`;
- revogação por logout, replay, usuário inativo ou `User.sessionVersion`;
- respostas `no-store`, request ID e mensagens sem segredo;
- senha usada apenas no login e nunca persistida pelo app.

## Dados por role

- `GET /api/mobile/v1/overview` devolve indicadores e próximo item autorizados.
- `GET /api/mobile/v1/modules/[module]` devolve listas nativas normalizadas.
- `GET /api/mobile/v1/chat/threads` lista somente vínculos autorizados.
- `GET /api/mobile/v1/admin/finance/periods` lista os cadastros financeiros elegíveis para o mês e ano selecionados. `POST` abre uma mensalidade ausente após a confirmação explícita de um administrador ativo. A abertura de competência e os filtros estão documentados em `docs/13-financeiro.md`.
- `GET /api/mobile/v1/chat/messages` carrega as últimas 200 mensagens do vínculo autorizado em ordem cronológica. A resposta padrão contém exatamente `ok` e `messages`, conforme o contrato dos apps já instalados. Com `pagination=1`, o servidor também retorna `nextBefore`, que vale `null` ao chegar ao início da conversa. Para buscar a página anterior, o app mantém `pagination=1` e os dois IDs do vínculo e envia o cursor em `before`. Um cursor inválido recebe HTTP 400.
- `POST /api/mobile/v1/chat/messages` envia mensagem pelo serviço de domínio
  compartilhado com o site.
- `GET /api/mobile/v1/homeworks/[homeworkId]` carrega detalhe, entrega e
  feedback da homework autorizada do aluno.
- `POST /api/mobile/v1/homeworks/[homeworkId]/submit` envia homework `TEXT`
  pelo mesmo serviço de domínio usado no AVA web.
- `GET /api/mobile/v1/lessons/[lessonId]` entrega somente a aula `PUBLISHED`
  vinculada ao aluno, com materiais, vocabulário e homeworks. Materiais externos
  são expostos ao app somente quando usam HTTPS e não contêm credenciais na URL.
- `GET /api/mobile/v1/teacher/lessons/[lessonId]` entrega à teacher somente uma
  aula pertencente ao próprio perfil, inclusive `DRAFT` e `ARCHIVED`, com
  materiais seguros, vocabulário e o estado de planejamento das homeworks. A
  resposta não inclui entregas, respostas ou identificadores internos de perfil.
- `GET /api/mobile/v1/teacher/lessons/options` lista até 100 alunos vinculados,
  sem email ou dados financeiros, para o seletor nativo da aula.
- `POST /api/mobile/v1/teacher/lessons` cria uma aula da teacher autenticada e
  `GET|PUT /api/mobile/v1/teacher/lessons/[lessonId]/editor` carrega ou atualiza
  somente uma aula própria. Materiais e vocabulário são validados e substituídos
  na mesma transação; o editor recusa aulas acima dos limites em vez de truncar.
  Criação usa UUID de operação idempotente e edição exige `expectedUpdatedAt`,
  retornando conflito quando site ou outro aparelho já salvou uma versão nova.
- `GET /api/mobile/v1/teacher/homeworks/options` lista somente aulas próprias e
  alunos ativos vinculados, sem email ou dados financeiros. `POST
  /api/mobile/v1/teacher/homeworks` cria homework `TEXT` com perguntas e
  atribuições na mesma transação.
- `GET|PUT|DELETE
  /api/mobile/v1/teacher/homeworks/[homeworkId]/editor` carrega, atualiza ou
  exclui somente homework da teacher autenticada. Edição e exclusão exigem
  `expectedUpdatedAt`; atribuições ficam bloqueadas depois da primeira entrega,
  exclusão tem registro idempotente durável e o editor recusa listas acima dos
  limites em vez de truncar silenciosamente.
- `GET|PUT /api/mobile/v1/teacher/homeworks/[homeworkId]/fields` carrega e salva
  até 120 campos da homework interativa da própria teacher. O app preserva
  página, posição e tamanho usados pelo site, normaliza os limites de cada tipo
  e nunca expõe o caminho interno do arquivo. A gravação exige UUID idempotente
  e `expectedUpdatedAt`; campos ficam somente para leitura depois da primeira
  entrega e uma versão mais nova gera conflito em vez de ser sobrescrita.
- `POST /api/mobile/v1/teacher/homeworks/[homeworkId]/duplicate` replica texto,
  perguntas, campos interativos e a referência segura do arquivo somente para
  alunos vinculados. Cada destino usa uma chave idempotente própria, evitando
  cópias repetidas por toque duplo ou repetição da requisição.
- `GET /api/mobile/v1/teacher/submissions` lista até 100 entregas não rascunho
  dos homeworks da própria teacher, sem email ou identificadores de usuário.
  `GET /api/mobile/v1/teacher/submissions/[submissionId]` entrega respostas,
  perguntas e referências necessárias para a correção, recusando conteúdo acima
  dos limites seguros em vez de truncar silenciosamente.
- `POST /api/mobile/v1/teacher/submissions/[submissionId]/review` envia feedback
  e `POST /api/mobile/v1/teacher/submissions/[submissionId]/redo` libera uma nova
  tentativa. As duas operações usam UUID idempotente, lock transacional e a
  versão esperada de `status`, `submittedAt` e `reviewedAt`; uma correção feita
  no site ou em outro aparelho gera conflito em vez de ser sobrescrita. Nenhuma
  dessas rotas envia email.
- `PUT /api/mobile/v1/homeworks/[homeworkId]/interactive` salva o rascunho
  interativo de forma idempotente.
- `POST /api/mobile/v1/homeworks/[homeworkId]/interactive` entrega a atividade
  interativa e bloqueia reenvio divergente.
- `GET /api/mobile/v1/homeworks/[homeworkId]/listening/[fieldId]` gera o áudio
  protegido normal ou lento sem expor a frase configurada.
- `GET /api/mobile/v1/modules/contracts` lista somente contratos gerais ou
  permitidos pelo papel: o aluno vê os próprios e a teacher vê os de alunos
  vinculados. A resposta não contém caminho de storage e recusa mais de 50
  itens em vez de truncar silenciosamente para a teacher.
- `GET /api/mobile/v1/contracts/[contractId]` entrega o PDF dentro do mesmo
  escopo por bearer token, com limite de 8 MB, assinatura validada, headers
  `no-store`/`nosniff` e nome de download sem injeção de cabeçalhos.
- `GET /api/mobile/v1/teacher/pre-registrations/[requestId]` entrega à teacher
  somente pré-cadastro próprio ou atribuído, com dados de contato e prontidão
  administrativa. A resposta não expõe endereço, documentos, mensalidade,
  storage ou registros financeiros.
- `POST /api/mobile/v1/teacher/pre-registrations/[requestId]/convert` converte o
  pré-cadastro autorizado pelo mesmo núcleo transacional usado no site. Exige
  confirmação explícita, email, senha inicial e UUID de operação; o UUID fica
  persistido para tornar repetições idempotentes. Agenda incompleta exige uma
  segunda confirmação e não cria ocorrências falsas. Dados financeiros
  incompletos ficam marcados como `Completar` e não entram no fluxo de
  pagamento até serem regularizados. A senha é usada somente para gerar o hash
  e nunca é devolvida ou registrada.
- `GET /api/mobile/v1/profile` entrega somente o perfil do aluno autenticado.
- `PATCH /api/mobile/v1/profile` atualiza nome, contato e dados do aluno pelo
  mesmo serviço de domínio usado no AVA web.
- `GET /api/mobile/v1/profile/avatar` entrega somente a foto do aluno
  autenticado, sem expor o caminho interno do arquivo.
- `POST /api/mobile/v1/profile/avatar` recebe JPEG, PNG ou WebP de até 2 MB,
  confere a assinatura real do arquivo e substitui a foto de forma transacional.
- `GET /api/mobile/v1/candy-xp` sincroniza de forma idempotente o XP do perfil e
  entrega progresso, streak, badges, eventos recentes, ranking interno de alunos
  e atividades `PUBLISHED` gerais ou atribuídas ao próprio aluno.
  A resposta não inclui e-mail, `userId`, `avatarPath`, respostas corretas ou
  qualquer caminho interno de arquivo.
- `GET /api/mobile/v1/candy-xp/:activityId` entrega perguntas, alternativas,
  campos interativos e somente o envio do aluno autenticado. Respostas corretas
  e caminhos de storage permanecem no servidor.
- `PUT /api/mobile/v1/candy-xp/:activityId/submission` salva rascunho e
  `POST /api/mobile/v1/candy-xp/:activityId/submission` envia a missão. Os dois
  fluxos usam lock transacional; repetição do mesmo envio é idempotente e XP
  automático possui `sourceKey` único.
- `GET /api/mobile/v1/candy-xp/:activityId/asset` entrega PDF ou imagem somente
  ao aluno no escopo da atividade, com validação de tamanho e assinatura.
- `GET /api/mobile/v1/teacher/candy-xp` sincroniza a jornada pedagógica da
  teacher pelas mesmas chaves idempotentes usadas no site: perfil, alunos
  vinculados, aulas, homeworks, feedbacks revisados e aulas ao vivo. O ranking
  inclui somente teachers e a resposta remove `userId`, caminhos de avatar,
  respostas corretas, atividades privadas de alunos e campos de storage. Cada
  fonte é limitada; o servidor recusa excesso em vez de truncar XP.
- A consulta de histórico da Catty devolve HTTP 503 quando a leitura falha. HTTP 200 com `messages: []` indica uma conversa vazia. O cliente pode repetir a consulta mantendo as mensagens já exibidas.
- `GET /api/mobile/v1/catty/chat` entrega o histórico privado da Catty para o
  usuário do bearer token e `POST /api/mobile/v1/catty/chat` continua a conversa.
  Site e app usam o mesmo handler, histórico, memória pedagógica, limites,
  provedores de IA e fallback; nenhuma chave de IA é enviada ao celular.
- `GET /api/mobile/v1/teacher/catty/management` entrega somente as sugestões
  criadas pela teacher autenticada e os artefatos dos alunos vinculados ativos,
  sem e-mail, mensagens, memórias internas ou dados de outras teachers. As
  fontes são limitadas e o servidor recusa excesso em vez de truncar.
- `POST /api/mobile/v1/teacher/catty/learning` cria uma sugestão sempre
  `PENDING`; categorias globais de personalidade e contexto Candy continuam
  reservadas ao Admin. `PUT /api/mobile/v1/teacher/catty/artifacts` e
  `PATCH /api/mobile/v1/teacher/catty/artifacts/:artifactId` reutilizam a mesma
  validação e autorização do site e aceitam somente alunos vinculados.
- `GET /api/mobile/v1/live-class` entrega o mesmo estado de manutenção da aula
  ao vivo usado pelo site. Quando o recurso for reativado, o aluno recebe apenas
  salas ativas gerais ou próprias, a teacher apenas suas salas e o admin a visão
  operacional. Links de entrada são limitados a HTTPS e nenhum campo interno de
  perfil é exposto.
- `GET /api/mobile/v1/notifications` monta a caixa de avisos do aluno com aulas
  liberadas, homework pendente, correções e conquistas de XP. A consulta usa os
  mesmos registros do site, aceita apenas `STUDENT`, limita a resposta a 50
  itens e não inclui feedback privado, respostas, dados financeiros ou campos
  internos de perfil.

Escopos atuais:

- `STUDENT`: aulas próprias, homework liberado, Candy XP, Catty, aula ao vivo,
  avisos derivados dos próprios dados, mensagens dos próprios vínculos e
  contratos gerais/próprios.
- `TEACHER`: alunos vinculados, detalhes e planejamento das próprias aulas,
  homeworks próprios, submissões desses homeworks, mensagens vinculadas,
  Candy XP pedagógico próprio, Catty Learning pendente para aprovação,
  artefatos dos alunos vinculados e pré-cadastros próprios/atribuídos.
- `ADMIN`: usuários, Secretaria, financeiro, agenda, supervisão do AVA e
  indicadores gerais.

O servidor valida role e vínculo antes da consulta. Escolher outro slug no app
não amplia a permissão.

O site e a API móvel compartilham `getAuthorizedContractDocument` para contratos.
O app mantém o bearer token somente no cabeçalho, valida tipo, tamanho e
assinatura do PDF, usa cache temporário limitado a 64 MB e o remove no logout.

O chat web e o móvel chamam `sendAuthorizedChatMessage`; a regra de vínculo não
fica duplicada nos dois clientes.

O envio de homework `TEXT` no site e no app chama
`submitStudentTextHomework`. A operação usa lock transacional por
homework/aluno, aceita vínculo direto ou atribuição explícita, oculta
homeworks não publicadas, não sobrescreve correções e trata a repetição da mesma
resposta enviada como idempotente.

Rascunho e entrega interativa no site e no app chamam
`saveStudentInteractiveHomeworkDraft` e
`submitStudentInteractiveHomework`. O serviço normaliza campos, valida
obrigatórios, usa o mesmo lock transacional e aceita somente o aluno vinculado.
O listening web e móvel usa `synthesizeListeningSpeech`; a chave OpenAI e a
frase do exercício permanecem somente no servidor. Replays usam cache em
memória com tamanho e validade limitados. Novas gerações aceitam no máximo 10
solicitações por usuário a cada minuto em cada instância do servidor; uma
implantação horizontal deve substituir esse limite local por armazenamento
compartilhado.

## Persistência

A migration `20260730121000_mobile_sessions` adiciona:

- `MobileDevice`
- `MobileSession`
- `MobileRefreshToken`

Ela deve ser aplicada com `prisma migrate deploy` antes de liberar o login
móvel em produção.

A migration
`20260801193000_mobile_pre_registration_conversion_idempotency` adiciona a
chave idempotente durável da conversão móvel. Ela também deve ser aplicada antes
de liberar essa operação no app.

## Validação

```bash
npm run test:mobile-auth
npm run test:mobile-homework
npm run typecheck
npm run lint
npm run prisma:validate
npm run build
```

Com PostgreSQL disponível:

```bash
npm run audit:mobile-auth
```

Ou pelo ambiente Docker:

```bash
docker compose --profile tools run --rm audit-server-smoke npm run audit:mobile-auth
```

O smoke integrado cria usuários temporários das três roles, valida
login/me/logout, rotação, replay e revogação por `sessionVersion`, e remove os
dados no final.

## Cuidados operacionais

- Não registrar Authorization, access token, refresh token ou senha.
- Não expor o cofre administrativo `APIs e senhas` no celular.
- Não publicar o app antes da migration e do smoke integrado no ambiente.
- As operações de escrita dos módulos serão extraídas das server actions para
  serviços de domínio compartilhados, sem duplicar regras entre web e API.

### Ajustes mensais do Financeiro administrativo — 26/12/2026

Em `/api/mobile/v1/admin/finance/editor`, GET com `studentId` financeiro, `year` e `month` retorna `editor` com versão opaca, tipo FORECAST ou PAYMENT, valores do mês e agenda autorizada ou nula. Exige sessão mobile ADMIN ativa. O contrato anterior da lista permanece igual e a referência inclui a previsão ajustada quando existir.

POST com os mesmos identificadores, `version` e `action` aceita FORECAST, CREATE ou UPDATE com `amountCents`, `paymentDay` e `paymentMethod`. Para AGENDA use a versão da agenda, `weekdays` (0–6), `time` (HH:mm) e `applyMonth`. O cliente confirma a criação de pendência e a aplicação de aulas. Em conflito, recarregue a ficha antes de reenviar. A resposta de sucesso contém `ok` e `message`. Consulte os documentos 13 e 14.

### Catty · prática pedagógica

O contrato do chat permanece compatível. Agora também aceita os comandos de
`catty-practice.md`. O relatório e o gerador usam
`GET /api/mobile/v1/teacher/catty/practice`, protegido por bearer e conta ativa
ADMIN ou TEACHER. Parâmetros e retorno em `catty-professor.md`. O atalho de voz
abre `/ava/pronuncia` no navegador sem enviar credenciais na URL. Pode exigir
autenticação web. Os atalhos e o painel nativo dependem de uma versão nova.
O login aceita o retorno às rotas locais exatas `/ava/pronuncia` e
`/ava/catty-professor`. As verificações de perfil continuam na página de destino.

O chat mantém os mesmos campos, inclusive para versões já instaladas. Os
novos atalhos de vocabulário e gramática e as simulações adicionais são
atalhos de texto. Uma resposta de prática de pronúncia pode começar com
`Pronúncia · hotel` ou `Pronunciation · hotel`. O app confere o identificador
na lista de lições e monta o link interno `/ava/pronuncia?practice=hotel`.
O site preserva o exercício válido na volta do login. Não há URL recebida
como comando nem compartilhamento da sessão nativa com o navegador.
