# Catty para professores

## Prática e evolução

A tela `/ava/catty-professor` e a consulta `GET /api/mobile/v1/teacher/catty/practice` usam o mesmo serviço. A página exige sessão do AVA. O app usa a sessão móvel vinculada ao dispositivo. O serviço verifica novamente o papel atual e a conta ativa no banco antes de consultar os alunos. Somente ADMIN e TEACHER têm acesso.

A equipe pode selecionar qualquer aluno ativo com perfil de estudante. A seleção mostra tentativas, acertos, sequência nas revisões, última prática e data da próxima revisão por tópico, em horário de São Paulo. Os números são acumulados desde o início do registro da prática. Exercícios adiantados podem aumentar a contagem de acertos sem avançar a sequência de revisões. A consulta geral mostra até três temas com mais respostas incorretas entre os alunos ativos, junto do total de tentativas em cada tema.

O relatório usa os contadores de `CattyPractice`. Nenhuma conversa, resposta digitada, memória pessoal, data de nascimento, matrícula financeira ou contato faz parte do relatório. O seletor entrega apenas identificador e nome. A permissão para alterar artefatos e sugestões do Catty Learning permanece independente.

## Preparar uma aula

Ao selecionar um aluno, o serviço sugere primeiro a revisão pendente mais antiga. Sem revisão pendente, prioriza o tópico com maior número de erros do aluno. Na ausência de prática individual, usa a dificuldade mais frequente da escola ou o primeiro tema. O nível inicial acompanha o cadastro e começa pelo básico se o nível estiver em branco. O professor pode escolher outro nível para a atividade. A seleção preserva o cadastro do aluno.

Cada um dos sete tópicos tem seis séries rotativas de três exercícios, gabarito, sugestão de aula, explicação e um desafio que varia às segundas-feiras. No básico, o aluno escolhe entre duas alternativas. No intermediário, completa lacunas a partir de pistas. No avançado, corrige os exemplos e justifica a escolha. A geração ocorre no servidor com conteúdo fixo local. A atividade é um rascunho para revisão. O site permite copiar apenas as perguntas e o desafio. O app permite selecionar o texto do material.

## Contrato móvel

Os filtros opcionais são `student` (ID do usuário), `level` (`basic`, `intermediate`, `advanced`), `topic` (ID permitido pelo catálogo) e `version` (0 a 5). A resposta inclui `practice` com seletor, relatório do aluno escolhido, totais por assunto, opções e material. Uma seleção indisponível retorna `unavailable: true` e relatório vazio. O servidor nunca seleciona outro estudante automaticamente. Respostas usam `Cache-Control: no-store`. Filtros inválidos recebem HTTP 400, sessão ausente ou expirada recebe 401, conta sem permissão recebe 403 e falha de leitura recebe 503.

A consulta é adicional. Versões anteriores do app continuam usando os mesmos endpoints. O painel nativo só consulta dados quando a pessoa toca em **Prática e evolução**.

## Verificação

- Web — `node node_modules/tsx/dist/cli.mjs --test src/lib/__tests__/catty-teacher.test.ts`.
- App — `node node_modules/jest/bin/jest.js --runInBand --runTestsByPath src/features/catty/__tests__/teacher-catty-practice-panel-test.tsx src/features/catty/__tests__/teacher-catty-screen-test.tsx`.
- Confira como ADMIN e TEACHER a visão geral, a escolha de um aluno com prática e de um aluno sem tentativas, a troca de nível e o gabarito. Como STUDENT, confirme a recusa da rota e da API.
