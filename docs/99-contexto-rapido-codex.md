# 99 - Contexto Rapido para Codex

Atualização 05/11/2026: encerrada a correção conjunta de quatro falhas web/app.
O financeiro web rejeita alterações de status com versão desatualizada; salvar
dados financeiros no app preserva o status até uma ação explícita de pagamento;
manutenção bloqueia operações de alunos já autenticados (HTTP 503 no mobile,
sem revogar a sessão); revogação de sessão limpa autenticação, consultas e
arquivos protegidos do app. Referências: `docs/08-autenticacao-e-permissoes.md`,
`docs/13-financeiro.md`, `docs/18-mobile-api.md` e os testes de regressão.

Código web `a3d26ea` publicado no Oracle, com merge operacional `d8977dc`,
imagem saudável e Next.js `15.5.28`. Também atualizados `eslint-config-next`
para `15.5.28` e Sharp para `0.35.5` devido ao alerta crítico descrito em
`docs/11-seguranca.md`. Sem alteração de schema/migration. Backup cifrado novo
e imagem anterior preservados; PostgreSQL e serviços da Catty não foram
recriados. Houve 359 testes web e 128 testes nativos aprovados, typecheck/lint,
builds Docker e seis smokes tanto isolados quanto publicados: servidor,
autenticação, avatar, mobile-auth, financeiro Teacher e venda/fatura.

App: código-fonte `32a73c9`; workflow `7e9b9c1` validou o novo APK em emulador
Android 35. AAB `0.1.0`, código `3`, enviado pelo EAS e confirmado como
`completed` na faixa interna da Google Play por leitura posterior da API em
05/11/2026. Outras faixas não mudaram e nenhuma alteração de testadores foi
enviada. Não confundir com produção pública nem com teste físico no S23 Ultra,
ainda não confirmado. Builds, hashes e recibos em
`candy english app/docs/publicacao-android.md` e fora do Git em
`D:\Codex-outputs\candy-english\2026-11-05-correcoes\`.

Atualização 19/10/2026: o responsável reafirmou que alterações no site também
devem aparecer no app. Dados usam o mesmo backend/banco; mudanças de interface
e funcionalidades exigem verificar ambos os frontends. A preparação Android
está em `candy english app/docs/publicacao-android.md`; não declarar publicação
sem AAB/build, acesso à Play Console e verificação na loja.

Atualização 17/09/2026: bom-dia da Catty no grupo Interno possui rotina diária
às 08:00 São Paulo e controles próprios em `/ava/rotina`; não confundir com a
pausa das conversas privadas. Migration autorizada e exceção tardia de hoje
em `docs/28-catty-bom-dia.md`. Não repetir um envio real para testar.

Atualização 13/09/2026: `/ava/rotina`, atalho **Rotina** no grupo Catty do ADMIN,
consulta Agenda por dia, Financeiro da competência, doces e ações auditadas.
Não cadastra agendamentos, não envia dados à IA/WhatsApp e não muda o banco.
Teste pontual no Interno autorizado pelo usuário retornou HTTP 201 (`PENDING`):
aceite não comprova entrega. Canal preservado pausado. Liberação por conta do
AVA e lembretes continuam pendentes; ver estado detalhado em `docs/24-catty-whatsapp.md`.

Publicação da Rotina confirmada em 13/09/2026: `b6e15d3`/`bc9d03e`, 313 testes,
typecheck/lint/build e 46 checks publicados de servidor/auth/avatar aprovados.
Skeleton só após autorização (Suspense interno); anônimo recebe HTTP 307,
callback/data preservados. App saudável, canal pausado e fixtures removidas.

Atualização 12/09/2026: Catty WhatsApp usa OpenAI `gpt-5.4` por `CATTY_WHATSAPP_OPENAI_MODEL`, sem gatilho nominal, até 280 tokens de saída e fallback local sem segunda chamada paga. A configuração do chat pedagógico web/mobile permanece inalterada. Trocar o modelo ou autorizar contato não dá role ADMIN ao telefone. Consulta financeira, agenda, grupos e quotas diárias individuais são etapas separadas; ver `docs/24-catty-whatsapp.md`.

Publicação GPT-5.4 confirmada: `e9f8984`, 291 testes gerais, 9 mobile auth, 14 verificações isoladas, typecheck/lint/build e smokes publicados de servidor/auth/avatar aprovados. Consulta fictícia ao modelo respondeu HTTP 200 sem enviar WhatsApp. Canal conectado, pausado e com dois contatos autorizados; segundo vínculo ADMIN aguarda confirmação. O registro de instalação abaixo é histórico anterior ao pareamento.

Publicacao 12/09/2026: Catty WhatsApp em `/ava/whatsapp`, somente ADMIN, instalada e pausada, sem numero pareado, contatos ou mensagens. Evolution/worker/banco exclusivos; nunca compartilhar sessao/chaves nem reiniciar Miauby. `COMPOSE_FILE` no `.env` inclui `docker-compose.whatsapp.yml`; preservar esse overlay em futuros deploys. Migration `20260911140000_catty_whatsapp`, backup/restore, 285 testes e smokes candidate/published aprovados. Nenhum comando financeiro/administrativo por WhatsApp. Pareamento e conferencia visual autenticada pendentes. Operacao, limites, seguranca e evidencias em `docs/24-catty-whatsapp.md`.

Atualizacao 10/09/2026: Financeiro Teacher permite `Marcar como pago` e `Cancelar pagamento` com autor/data no `FinancialLog` e aviso interno Admin, sem valores de terceiros. Mensalidade inclui doces vinculados; compras separadas sao confirmadas por fatura mensal do comprador, atomicamente pelo conjunto esperado. Nao libera edicao de valores/gastos/relatorios nem cria/reabre linha inativa. Ver `docs/13-financeiro.md`; smoke `npm run audit:teacher-finance` usa somente fixtures temporarias.

Publicacao confirmada em 11/09/2026: `4420c60` no Oracle, migration `20260910150000_allow_monthly_invoice_settlement` aplicada apos backup verificado, sem reescrever vendas/pagamentos. Restore isolado, 266 testes, 40 verificacoes de constraint, build/CI e smokes autenticados financeiro/vendas/auth/avatar/mobile aprovados. HTTP 200 e app healthy. Conferencia visual pendente por timeout do Chrome; detalhes e limites em `docs/13-financeiro.md`.

## Para que serve

Este documento existe para reduzir o prompt necessario ao continuar o projeto Candy English em outro chat. Ele nao substitui `AGENTS.md`, `README.md` nem os docs oficiais; ele aponta o caminho rapido e registra o estado operacional recente.

## Prompt minimo para novo chat

Use este prompt e complete apenas o pedido:

```text
Estou no projeto Candy English em C:\Projetos\candy-english.
Leia AGENTS.md, README.md e docs/99-contexto-rapido-codex.md.
Depois execute meu pedido seguindo os padroes do projeto: [meu pedido aqui]
```

## Roteiro automatico esperado

Ao receber o prompt minimo, o agente deve:

1. Ler `AGENTS.md`, `README.md` e este arquivo.
2. Ler os docs especificos do modulo antes de alterar arquivos.
3. Usar `rg` para localizar codigo e referencias.
4. Fazer mudancas pequenas, rastreaveis e reversiveis.
5. Atualizar documentacao quando houver mudanca de fluxo, regra, permissao, layout importante, banco, deploy ou integracao.
6. Rodar validacoes proporcionais ao risco.
7. Fazer commit e push quando a implementacao estiver concluida, salvo pedido contrario.
8. Fazer pull/deploy Oracle por conta propria quando a mudanca precisar ir para producao e houver acesso operacional.
9. Se nao houver SSH, chave, sessao remota ou permissao para acessar o Oracle, informar o bloqueio exato e deixar os comandos PuTTY de deploy.
10. Finalizar em portugues com arquivos alterados, docs, comandos, validacoes, pendencias, riscos, commit/push e deploy.

## Estado atual resumido

- Site institucional e AVA proprio em `/ava`.
- O site publico mostra no footer um contador discreto de visitas via `/api/site-visits` e `SiteVisitCounter`; ele registra apenas total agregado, sem IP/user-agent persistido, e usa cooldown local no navegador para reduzir inflacao por refresh.
- `/privacidade` publica o aviso de dados/cookies e aparece no footer, login, sidebar do AVA e chat da Catty. Nao ha banner de consentimento porque a versao atual usa somente cookies essenciais; copias locais de atividades expiram em 7 dias e sao removidas na entrega, bloqueio ou logout. Detalhes em `docs/23-privacidade-e-cookies.md`.
- Roles atuais: `ADMIN`, `TEACHER` e `STUDENT`.
- Login Google esta desativado por enquanto; o AVA usa email/senha pelo Credentials Provider.
- Login do AVA tem o CTA publico `Quero ser aluno Candy`; ele abre WhatsApp em nova aba com mensagem pronta e nao grava `StudentPreRegistration` automaticamente.
- `/ava/secretaria` usa `SECRETARIA_PERMISSION_MATRIX` em `src/lib/roles.ts`: Admin ve Cadastro, agenda, contratos, administracao e APIs; Teacher cadastra alunos para a propria teacher e ve somente registros antigos proprios/atribuidos; Student nao acessa. Financeiro completo fica exclusivo de Admin, enquanto Teacher recebe apenas situacao mensal sem valores de todos os alunos ativos; Vendas fica para Admin/Teacher; Ponto fica para Admin e Teacher individualmente habilitado.
- Contratos: Admin pode excluir qualquer contrato; Teacher somente contrato individual, nunca contrato geral; Student nao exclui. A server action revalida role e contrato antes de remover o registro e o PDF.
- O fluxo novo `Cadastro` exige email/login, senha inicial editavel e confirmacao e cria, em uma unica transaction, `StudentPreRegistration` auditavel ja convertido, User STUDENT com hash seguro, StudentProfile, vinculo teacher quando aplicavel, financeiro e agenda. Registros antigos abertos continuam em `Cadastros anteriores` com busca, edicao e `Tornar aluno`; nao sao apagados nem recriados.
- `/ava/escolha` deve permanecer limpa, sem sidebar de trabalho. Admin ve `AVA`, `SECRETARIA`, `FINANCEIRO`, `VENDAS` e `PONTO`; Teacher ve `AVA`, `SECRETARIA`, `FINANCEIRO` limitado, `VENDAS` e `PONTO` somente com perfil ativo; Student entra direto. `AvaWorkspaceShell` separa os modos sem misturar menus.
- Admin gerencia usuarios, cadastra alunos com AVA liberado no mesmo envio e usa `Alunos cadastrados` na Secretaria para localizar todos, editar nome/email/telefone/polo e conferir ligacoes com teacher, financeiro e agenda. A edicao cadastral segue exclusiva de `ADMIN`; Teacher ve todos os alunos ativos em modo de consulta e pode atuar nos fluxos pedagogicos permitidos.
- Na base Admin, `Excluir conta` exige motivo + texto `EXCLUIR`, encerra sessoes, remove a conta das listagens e agenda anonimização em 2 anos. A rotina `retention:anonymize-users -- --apply` limpa identidade, senha, contato, avatar e perfil pessoal, mas preserva uma linha tecnica para nao quebrar historicos relacionados.
- O financeiro admin em `/ava/admin?task=financeiro` e uma area propria com blocos internos `Alunos` e `Pagamentos`: `Alunos` mostra linhas mensais tipo planilha com nome, polo, mensalidade, vencimento, situacao e `Pago hoje`, seletor de mes com setas, totais e filtros; tambem mostra faturas separadas de produtos de alunos e professores, discriminadas da mensalidade, e permite ao Admin confirmar/reabrir o recebimento. `Pagamentos` registra gastos internos em `FinancialExpense`, por mes e unidade. `/ava/teacher?task=financeiro` projeta todos os alunos ativos sem valores e, em bloco isolado, itens/total somente da fatura pessoal da Teacher autenticada.
- O PDV em `/ava/vendas` permite Admin/Teacher pesquisar e manter produtos, controlar estoque, registrar venda paga na hora ou cobrar na competencia mensal de qualquer aluno ativo ou professor cadastrado. Produto zerado fica vermelho e nao entra no carrinho. Para aluno, a compra usa a mensalidade aberta do mes atual; se estiver paga/inativa, usa a mensalidade aberta do proximo mes. Se a proxima nao estiver aberta, bloqueia sem consumir estoque. Somente a ausencia de mensalidade no mes atual mantem a fatura apenas de produtos. Mensalidade e doces aparecem discriminados por nome, quantidade e valores; nenhum pagamento escolar e reaberto. Professor aparece identificado no seletor; a compra marcada fica em `Sale.buyerUserId`, o perfil mostra `Fatura pendente` e o clique abre o Financeiro.
- O ponto em `/ava/ponto` aceita batidas ilimitadas alternadas, justificativa opcional, horario do servidor e anti-duplicacao. Admin habilita pessoas, adiciona/corrige batidas com revisao imutavel e baixa PDF; Teacher ativo ve apenas o proprio espelho.
- A agenda admin em `/ava/admin?task=agenda` usa `AgendaStudent` vinculado 1:1 ao `StudentProfile`, `AgendaLesson` para ocorrencias reais e `AgendaLog` para historico. A tela abre no mes atual/dia de hoje e prioriza uma planilha mensal por aluno, agrupada por `Polo 1 - Ivate` e `Polo 2 - Douradina`, com busca, filtros de situacao e colunas de rotina, aulas, presencas, faltas, pendencias e proxima aula. O dia selecionado preserva os controles `Veio`/`Nao veio`/`Resetar`; a ficha do aluno mantem edicao da rotina, presencas/faltas e historico. Todo aluno criado pela Secretaria, Admin, Financeiro, Agenda ou mobile Admin garante Financeiro e Agenda vinculados na mesma transaction; dados incompletos ficam como `Completar`, sem criar outro aluno por nome.
- Teacher cria aulas, homework interativo, materiais, feedback, mensagens, contratos, ve a aula ao vivo em manutencao temporaria e pode cadastrar alunos `STUDENT` vinculados a propria teacher, com financeiro/agenda criados apenas para aquele aluno na transaction; registros antigos proprios/atribuidos continuam convertiveis.
- Student acessa aulas, homework, mensagens, contratos, perfil, avatar e ve a aula ao vivo em manutencao temporaria. Aluno sem foto ve um popup diario limpo com o video `public/brand/profile-photo-popup.mp4`; clicar no video abre `/ava/student?task=perfil`, e fechar marca o dia visto no navegador.
- Admin, teacher e student veem Candy XP persistente nos seus paineis: nivel, barra amarela, fontes de XP, trilha infinita, streak, badges, ultimos eventos, roadmap, ranking interno do AVA para alunos/profs e slot visual para jogos/missoes futuras.
- Candy XP usa `src/lib/candy-xp.ts` para curva infinita e `src/lib/candy-xp-persistence.ts` para eventos `CandyXpEvent`, perfil/cache `CandyXpProfile`, badges e catalogo inicial de missoes com `sourceKey` anti-duplicacao. A primeira foto do perfil do student vale 500 XP na fonte `Foto do perfil` e usa `sourceKey` fixa para nao duplicar em reenvio/troca.
- O ranking Candy XP fica nos resumos de Student, Teacher e Admin, usa `src/lib/candy-xp-ranking.ts` para ler `CandyXpProfile` no servidor, mostra top com nome, avatar/foto, role (`Prof` para teacher), nivel, XP total, XP restante e progresso, pagina de 10 em 10 quando houver mais participantes, destaca o usuario logado quando ele nao aparece no top e nao exibe email, telefone, documento, contrato, pagamento ou credencial. O mini card de perfil/XP de Student e Teacher mostra a posicao pessoal na propria categoria (`alunos` ou `teachers`), e 0 XP exibe incentivo para iniciar uma missao.
- Atividades Candy XP existem em `/ava/admin?task=candy-xp` e `/ava/student?task=candy-xp`: admin cria missao com PDF/imagem do Canva, liberacao e XP sem perguntas novas obrigatorias; depois abre o editor do PDF no proprio card e desenha areas `TINY_TEXT`, texto, marcar ou desenho para todos os alunos liberados. O formulario cria por padrao como `Publicado` para `Todos os alunos`, entao aparece na aba Candy XP de todos os students. O student ve uma estante de quadrados lado a lado, cada um com previa curta, status, progresso e XP; ao escolher um quadrado, a missao selecionada abre abaixo para responder no PDF/imagem com autosave e pode ganhar XP automaticamente, mantendo compatibilidade com atividades antigas que tinham perguntas.
- Arquivos de atividades Candy XP sao servidos por `/ava/candy-xp-assets/[activityId]` com permissao por role/publicacao/assignment.
- `LISTENING` interativo ainda e exclusivo de homework/aula interativa; Candy XP nao deve habilitar listening ate ter actions/rotas proprias.
- Upload de PDF do Candy XP, homework interativo e aula interativa tenta otimizar com Ghostscript no servidor via `src/lib/file-optimization.ts`; se falhar, salva o original.
- Homework e aula interativa usam PDF/imagem original como fundo protegido.
- Teacher desenha campos manualmente sobre o arquivo; o autosave do editor preserva alteracoes locais quando a teacher continua criando durante uma gravacao, reconcilia IDs persistidos e agenda outra confirmacao automatica sem fazer refresh que sobrescreva a tela com uma versao antiga.
- Homeworks interativas reais criadas em `Criar/Ver Homework` podem ser replicadas para outro aluno pelo card do editor. A action cria uma nova `Lesson` e um novo `Homework` para o aluno escolhido, copia perguntas e `HomeworkInteractiveField` (`Texto`, `Letra/Num`, `Marcar`, `Desenho`, `Listening`) e aponta `replicatedFromHomeworkId` para a origem. O PDF/imagem otimizado pode ser reaproveitado por caminho de storage, mas cada aluno ve um item proprio e tem `HomeworkSubmission`, rascunho, entrega e correcao isolados. Admin e Teacher replicam para qualquer aluno ativo; aulas interativas `lesson-manual` nao usam esse fluxo.
- Campos de texto mostram `texto` como guia apenas no editor de Admin/Teacher; na tela do aluno, a palavra-guia nao aparece, ficando somente linhas discretas e a resposta digitada. A ferramenta `Letra/Num` cria `TINY_TEXT` para V/F, A/B/C/D ou numero curto com caixa centralizada de ate 2 caracteres; a ferramenta `Listening` cria `LISTENING`, uma area sobre o texto/frases com botao `Ouvir` no fim direito, tenta ler automaticamente a camada de texto do PDF localmente com cache por pagina e filtro estrito dentro do box, depois usa um recorte pequeno com retry via Gemini sem ampliar para o arquivo inteiro quando o recorte ja existe, permite ajuste manual em campo estavel e toca audio OpenAI text-to-speech em voz feminina/animada com botao unico de ouvir/pausar e proximas reproducoes alternando normal/devagar sem mostrar rotulos tecnicos ao aluno; campos de marcar/desenho continuam aparecendo apenas como a marca ou os tracos preenchidos.
- Campo de desenho funciona com mouse/dedo e permite desfazer o ultimo traco.
- Atividades criadas por `Aulas` aparecem em `Aulas e Materiais`.
- Atividades criadas por `Criar/Ver Homework` aparecem em `Responder homework`.
- No Student mobile, homework e atividade interativa mostram acao clara de abrir/fechar; a homework mais recente abre automaticamente mesmo quando ha varias, e a aula mais recente abre com sua primeira atividade. O PDF/imagem usa modo de leitura com pagina minima de `560px` abaixo de `640px`, rolagem horizontal local, renderizacao gradual de paginas, menor densidade de canvas e fallback protegido para baixar o arquivo original quando houver falha visual, sem abrir visualizador externo. Itens antigos ficam recolhidos para nao carregar varios PDFs, tablet/desktop continuam responsivos sem largura minima e falha de Server Action/conexao fica contida no card com rascunho local preservado e acao de atualizar.
- Corrigir homework mostra o PDF com a entrega marcada e separa `Aguardando correcao` de `Corrigidos`.
- Itens de correcao ficam minimizados por padrao.
- Contratos PDF sao visualizados no AVA por rota protegida.
- Catty so responde para usuario logado no AVA; `/api/catty/chat` exige `auth()` com role `ADMIN`, `TEACHER` ou `STUDENT`, detecta uma intencao leve da mensagem antes de chamar IA/fallback, incluindo correcao, traducao, explicacao de palavra, `advanced_word_meaning`, conversacao, homework, Candy XP, aula/material, mensagem para teacher, criacao de atividade para teacher, feedback para aluno, motivacao, duvida do AVA, codigo/API, pergunta fora do tema, pedido de resposta pronta, pergunta confusa ou pergunta grande misturada, usa historico persistido/local recente limitado para contexto de IA, mas retencao no banco pode chegar a 50.000 mensagens por usuario/contexto para acompanhar anos de estudo, adiciona contexto seguro derivado no servidor com role, primeiro nome e nivel do aluno quando existir, pode usar esse primeiro nome em respostas seguras sem repetir toda hora, nunca em tema sensivel, adiciona ate 3 itens aprovados do Catty Learning Center priorizados por intencao/tags/texto quando relevantes, adiciona ate 5 memorias pessoais `CattyUserMemory.ACTIVE` do proprio usuario priorizadas por intencao/texto/uso/recencia, com no maximo 2 dificuldades e 2 interesses/temas por contexto, pode sugerir um artefato de personalidade padrao ou customizado em `src/lib/catty-artifacts.ts`/`CattyUserArtifact` com base no interesse seguro do aluno e variar som/emoji/bordao/exemplo pelo historico recente, retorna `messageId` para permitir feedback discreto da resposta, usa o motor próprio e somente a OpenAI para conversas externas elegíveis, com cotas por conta e por escola, fallback local autorizado quando nao ha chave, a chamada falha ou a resposta da IA vem vazia/cortada/generica/insegura/fora do escopo Candy, e mantem personalidade oficial centralizada em `src/lib/catty-personality.ts`. Em pratica de ingles, toda pergunta em ingles deve vir com traducao curta em portugues, e correcoes usam `Better`, `English tip` e `Em portugues`; nos comandos de `advanced_word_meaning`, ingles e principal e a Catty responde com definicao, exemplo e `Your turn`, aceita palavras, expressoes e phrasal verbs com ate 15 palavras e mantem pedidos de `translation` no fluxo de traducao.
- O contexto visual da Catty reconhece `/ava/admin`, `/ava/teacher` e `/ava/student` diretamente; `/ava/escolha`, `/ava/secretaria`, `/ava/vendas`, `/ava/ponto` e futuros modulos autenticados herdam a area de `session.user.role`. Assim `ADMIN`, `TEACHER` e `STUDENT` conversam nos modulos que suas paginas autorizam, enquanto visitante e login sem sessao continuam bloqueados. Somente `area` e `task` chegam ao chat, nunca dados internos da tela.
- Catty Learning Center fica em `/ava/admin?task=catty-learning` e `/ava/teacher?task=catty-learning`: `STUDENT` pode enviar feedback discreto da propria resposta da Catty, `TEACHER` revisa feedback proprio ou de alunos vinculados e pode sugerir aprendizado pendente, `ADMIN` aprova globalmente; apenas `CattyLearningItem.status=APPROVED` entra no prompt/fallback, e a validacao recusa senha, pagamento, contrato, telefone, documento, email, token, chave ou dados privados.
- Catty User Memory fica em `CattyUserMemory`/`CattyMemoryEvent`: memorias pessoais sao separadas por `User.id`, podem guardar interesses, temas favoritos, dificuldades, objetivo ou estilo de explicacao, mas nunca senha, pagamento, contrato, documento, telefone, endereco, email, token ou chave; `TEACHER` so acessa aluno vinculado e a rota de resposta sempre filtra pelo usuario logado. Quando uma mensagem contradiz uma memoria ativa, a helper marca como `FLAGGED` e registra evento, sem apagar automaticamente. Quando o usuario pede para parar de usar um tema, a helper cria memoria de estilo `avoid_*` para bloquear aquele artefato. Admin/Teacher usam a entrada simples `Catty dos alunos` para ver resumo de memoria ativa do aluno selecionado; Student ve apenas `Catty aprendendo`.
- Catty User Artifacts fica em `CattyUserArtifact` e na tarefa `Catty dos alunos` apenas para Admin/Teacher: Admin gerencia todos e Teacher alunos vinculados. Student nao ve a tela nem altera artefatos por action. O fluxo principal e aluno -> gosto -> gerar emojis/sons/bordoes -> salvar gosto ativo. Campos principais: `themeId`, `label`, `emojis`, `catchphrases`, `sounds`, `example`, `toneRule`, `status`, `isPrimary`, `lastUsedAt` e `usageCount`. Somente `ACTIVE` entra no prompt/fallback e nos baloes locais do AVA logado daquele usuario; `PENDING`, `DISABLED` e `ARCHIVED` ficam fora. `isPrimary=true` prioriza levemente um gosto ativo quando ele combina naturalmente. Ativar sincroniza memoria `FAVORITE_THEME/artifact_*`; desativar sincroniza `STYLE/avoid_*`. Admin/Teacher tambem podem pedir enriquecimento de tema, que usa `CattyArtifactEnrichmentCache`/`CattyArtifactEnrichment` para criar sugestoes cacheadas e revisaveis; busca web e opcional por `CATTY_ARTIFACT_SEARCH_PROVIDER=brave` + `BRAVE_SEARCH_API_KEY`, nunca roda no chat normal, e so ativa depois de aprovacao/edicao humana.
- Ao criar aluno direto pelo Admin ou aceitar pre-cadastro por Admin/Teacher, existe um campo minimizado `Contexto Catty`; quando preenchido, ele grava `CattyUserMemory.NOTE/contexto_catty` ativa para dar contexto pedagogico inicial a Catty, usando a mesma validacao contra dados sensiveis.
- Catty pode criar `PATTERN_SUGGESTION` pendente quando usa fallback sem memoria relevante, encontra pergunta confusa/fora do trilho sem memoria aprovada ou acumula feedbacks negativos recentes; isso aparece na fila de treino, mas nao vira comportamento oficial sem aprovacao.
- Catty tem banco de exemplos em `src/lib/catty-examples.ts`, repertorio ampliado em `src/lib/catty-scenarios.ts`, guia em `docs/catty-comportamento.md` e smoke `npm run audit:catty-behavior` para validar tom, intencoes, fallback, redirecionamento de codigo/API/off-topic, bloqueio de resposta pronta, no maximo um bordao por resposta, ate dois emojis permitidos, personalizacao segura por nome, memoria global aprovada, memoria pessoal segura, artefatos padrao/customizados por interesse, enriquecimento revisavel/cacheado de artefatos, anti-repeticao por historico recente, 115 cenarios curados, 13 comandos obrigatorios meaning/traducao, 33 fallbacks locais de meaning, checklist de 20 fallbacks por cenario, 20 interacoes de pergunta/correcao/fragmento, pelo menos 40 correcoes comuns, 6 conversas continuas e respostas locais. As perguntas elegíveis podem seguir para a OpenAI sem precisar de palavra de ativação.
- O repertorio `catty-scenarios` tem nome, intencao, entrada do usuario, contexto opcional, memoria opcional, resposta ruim, resposta ideal, regra e tags; a rota indexa cenarios por intencao, seleciona ate 4 por intencao/contexto/mensagem/historico/memoria e inclui no prompt como `Cenarios de repertorio da Catty`, sem mandar a base inteira. Quando a IA falha e ha match forte ou entrada exata, o fallback do servidor pode usar a resposta ideal curada antes do fallback generico, preservando o fallback gramatical local quando ele ja corrige e continua melhor.
- Catty tambem tem detector local de pedido de pergunta (`faz uma pergunta`, `ask me a question`, `simple past`, carros/comida) e correcao conversacional para erros comuns de ingles: present simple, `do/does`, `to be`, idade, simple past, `was/were`, futuro com `will`, `there is/are`, artigos, plural, preposicoes, ordem de palavras, `like/would like/want`, `can` e possessivos. Quando a frase ja foi enviada, ela responde com reacao curta, `Better: ...`, `English tip: ...`, `Em portugues: ...` e pergunta relacionada traduzida; em homework, usa como estrutura parecida sem entregar gabarito. A continuidade multi-turno usa historico curto para juntar gostos com `and`, completar fragmentos seguros, como `chocolate` -> `I like chocolate.` e `red cars` -> `I like red cars.`, e entender respostas curtas a ultima pergunta da Catty (`yes`, `no`, `yes I do`, `I don't`, `me too`, `sometimes`, `pizza`, `because it is good`), corrigindo o auxiliar esperado em perguntas com `do/does`, `be`, `can`, `did` ou `will` antes de cair em confusao.
- Catty recebe do `RootLayout` apenas o nome da sessao e os artefatos `ACTIVE` do proprio usuario para baloes visuais locais no AVA logado; o widget usa primeiro nome, mistura gosto aprovado com frases Candy genericas, troca fala a cada 10 segundos apenas em desktop, evita repetir a frase atual e nao chama IA para esses baloes. O chat aberto da Catty deve priorizar area util de conversa: cabecalho compacto, sem frase explicativa longa nem chips decorativos sem acao, e atalhos de estudo funcionais em faixa curta acima do input. Em telas compactas de mobile e tablet abaixo de desktop (`<1024px`), os baloes automaticos publicos e logados usam contadores separados, mostram no maximo 3 falas por rota, mantem a terceira por poucos segundos e depois escondem o balao. Baloes visuais da Catty nao capturam clique, para nao bloquear login, tarefas ou botoes proximos; somente o botao/painel da Catty ficam clicaveis. Para visitante sem login no site/login, a Catty e mascote publica com baloes aleatorios e clique bloqueado por aviso pequeno, sem abrir chat real nem chamar API.
- Header do site usa destaque forte no item de navegacao ativo.
- Home atual usa `public/brand/home-candy-2.mp4` como fundo do primeiro card dominante do hero em loop mudo, com palco menos horizontal, zoom leve e fundo branco reduzido quando sobra area.
- No hero da home, o conteudo de intro e um banner/carrossel em `src/components/site/home-banner-carousel.tsx` com `intro-1.mp4`, `home-banner-aula-julho-2026.jpeg` como segundo slide e `intro-2.mp4`, setas, bolinhas, troca automatica em 8 segundos, videos iniciados por clique e pausa da troca automatica quando um video e reproduzido.
- Logos principais usam `BrandLogo` com `public/brand/candy-logo-animated.webm` em loop transparente e poster `public/brand/candy-logo-animated-poster.png`; manter `object-contain` e fallback para `prefers-reduced-motion`. No header da home, a logo fica em janela arredondada com `overflow-hidden`, escala interna menor e encaixe levemente mais baixo para a animacao nao escapar nem cortar na barra branca. No topo interno do AVA, manter a logo animada em janela arredondada mais alta, com `overflow-hidden`, escala controlada e hover leve para aparecer inteira sem passar da sidebar. O login usa uma unica logo estatica no topo (`BrandLogo animated={false}`); o video de fundo e os baloes decorativos podem ser pausados e respeitam movimento reduzido.
- O componente `src/components/site/home-hero-loop-video.tsx` garante autoplay mudo do video principal; `src/components/site/home-banner-carousel.tsx` controla slides, setas, indicadores, play/pause e som do banner.

## Docs mais usados por tipo de tarefa

- Arquitetura ou rotas: `docs/01-arquitetura.md`
- Banco, Prisma ou migration: `docs/02-banco-de-dados.md`
- Fluxos do AVA: `docs/03-fluxos-do-sistema.md`
- Padroes de codigo: `docs/04-padroes-de-codigo.md`
- Comandos, validacao e deploy: `docs/05-comandos.md`
- Pendencias conhecidas: `docs/06-pendencias.md`
- Decisoes tecnicas: `docs/07-historico-de-decisoes.md`
- Auth e permissoes: `docs/08-autenticacao-e-permissoes.md`
- Deploy/ambiente: `docs/09-deploy-e-ambiente.md`
- Financeiro: `docs/13-financeiro.md`
- Vendas/PDV: `docs/19-vendas.md`
- Ponto: `docs/22-ponto.md`
- Agenda: `docs/14-agenda.md`
- Homework/aula interativa: `docs/15-homework-interativo.md`
- Candy XP/gamificacao: `docs/16-candy-xp.md`
- Atividades Candy XP: `docs/17-candy-xp-atividades.md`
- Direcao visual: `docs/design-direcao.md`

## Comandos locais preferidos

No Windows, prefira `npm.cmd` para evitar bloqueio de PowerShell:

```powershell
npm.cmd run prisma:validate
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd run audit:catty-behavior
```

## Deploy Oracle

O projeto oficial no servidor fica em:

```bash
/home/ubuntu/projetos/candy-english
```

Deploy sem migration:

```bash
cd /home/ubuntu/projetos/candy-english
git pull
docker compose build app audit-server-smoke
docker compose up -d --force-recreate app
sleep 45
docker compose ps
docker compose --profile tools run --rm audit-server-smoke
docker compose --profile tools run --rm audit-server-smoke npm run audit:auth-smoke
docker compose --profile tools run --rm audit-server-smoke npm run audit:avatar-smoke
```

Deploy com migration:

```bash
cd /home/ubuntu/projetos/candy-english
git pull
docker compose up -d postgres
docker compose build app migrate audit-server-smoke
docker compose --profile tools run --rm migrate
docker compose up -d --force-recreate app
sleep 45
docker compose ps
docker compose --profile tools run --rm audit-server-smoke
docker compose --profile tools run --rm audit-server-smoke npm run audit:auth-smoke
docker compose --profile tools run --rm audit-server-smoke npm run audit:avatar-smoke
```

## Cuidados permanentes

- Nunca expor segredos, `.env`, chaves, senhas ou valores revelados do cofre admin.
- Nunca versionar uploads, backups ou arquivos reais de ambiente.
- Nunca abrir PostgreSQL publicamente.
- Login web/mobile limita 8 falhas por email e 30 por origem em 15 minutos; `LoginAttempt.ipHash` guarda somente HMAC com `AUTH_SECRET`, nunca IP bruto. Em producao o proxy precisa sobrescrever `X-Real-IP` e o app continua preso a `127.0.0.1`.
- Desde 2026-09-08, por pedido do responsavel, login web/mobile usa apenas email e senha para todas as roles; codigo, exigencia TOTP e painel/actions MFA foram retirados. `UserMfa` antigo fica cifrado/inativo funcionalmente, sem consulta no login nem migration destrutiva. `mfaCode` opcional e aceito apenas por compatibilidade mobile. A tela de login usa `login.module.css` e `LoginExperience`, com campos grandes, Hello! editorial, baloes suaves, video pausavel e respeito a movimento reduzido.
- A matriz dos 15 controles fica em `docs/11-seguranca.md`; CI/Dependabot e monitor de health, containers, disco, backup e falhas de login estao no repositorio, enquanto DDoS/WAF, copia externa e pentest dependem de operacao externa.
- Nunca reverter mudancas do usuario sem permissao explicita.
- Mudancas sensiveis devem validar `auth()`, role e permissao por dado no servidor.
- `STUDENT` acessa apenas o proprio perfil.
- `TEACHER` atua apenas sobre aulas/homeworks proprios, mas pode selecionar qualquer aluno ativo como destinatario; `StudentTeacherAssignment` e referencia opcional, nao liberacao.
- `ADMIN` pode supervisionar tudo, mas actions sensiveis ainda devem validar role no servidor.
