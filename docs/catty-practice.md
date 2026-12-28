# Prática individual da Catty

No chat de estudante, os comandos funcionam pelo mesmo backend no site e no aplicativo. Os exercícios e os diálogos usam texto local. Não há envio automático de lembretes.

| Comando em português | Comando em inglês | Resultado |
| --- | --- | --- |
| Revisar | Review | Retoma a revisão mais antiga que já venceu. |
| Vamos praticar | Let's practice | Oferece uma lacuna do nível atual, priorizando revisões pendentes. |
| Dica | Hint | Dá uma pista sem contar erro. |
| Meu progresso | My progress | Mostra acertos, tentativas e revisões. |
| Desafio da semana | Weekly challenge | Propõe um exercício que muda na segunda-feira de São Paulo. |
| Dicionário | Dictionary | Aceita uma pergunta ou um termo conhecido e mostra o uso em uma frase. |
| Gramática | Grammar | Oferece temas para pedir explicação, outro exemplo e prática. |
| Pronúncia no hotel | Practice pronunciation at the hotel | Oferece uma frase e um atalho para o exercício de fala correspondente. |
| Simular compras | Role-play shopping | Treina escolha de roupa e uso do provador. |
| Simular biblioteca | Role-play library | Treina escolha de livro e empréstimo. |
| Simular viagem | Role-play travel | Treina escolha de destino e passagem de trem. |
| Simular restaurante | Role-play restaurant | Treina um pedido e a escolha de comer no local ou levar. |
| Simular aeroporto | Role-play airport | Treina a escolha de assento e a conversa sobre bagagem. |
| Simular hotel | Role-play hotel | Treina uma estadia fictícia e o café da manhã. |
| Simular entrevista | Role-play interview | Simula uma conversa para entrar no clube escolar. |
| Simular cotidiano | Role-play daily life | Treina atividades e frequência. |
| Sair | Stop | Encerra a cena atual. |

Os diálogos têm duas perguntas, com vocabulário limitado. Se uma frase não corresponder às respostas previstas, a conversa segue o fluxo normal. A atividade oral ou escrita livre não recebe nota automática das cenas. As simulações usam exemplos fictícios e não precisam de nome, endereço ou documento.

Em prática livre, pedidos como “Corrija minha frase, sem mudar o sentido” acionam as correções gramaticais já disponíveis. Para palavras que costumam gerar confusão em português, experimente “Qual é o significado de lecture?” ou “Traduza a palavra balcony”. O vocabulário local traz um significado, um exemplo em inglês e um termo para comparação. O homework continua com proteção contra resposta pronta.

## Como a revisão é calculada

Os sete temas iniciais são concordância de “agree”, idade com “be”, “hungry”, passado de “go”, “since” e “for”, “do” e “does” e perguntas com “did”. Um erro reconhecido deixa o tema disponível para revisão imediata. Após o acerto, os intervalos são de um, sete e 21 dias a partir da última revisão concluída. As revisões seguintes mantêm o intervalo de 21 dias. Acertos antecipados contam como prática e preservam a data agendada. Um novo erro reinicia a sequência.

O motor considera lacunas conhecidas da última fala da Catty ou correções imediatamente após um erro reconhecido. Uma dúvida livre, pedido de ajuda ou mudança de assunto não equivale a erro. Após dois acertos espaçados, a atividade pode subir uma faixa de dificuldade. Duas ou mais falhas acumuladas com sequência zerada permitem recuar uma faixa. O nível oficial definido pelo professor permanece igual.

O relatório usa o identificador fixo do tópico, o total de tentativas e acertos, a sequência de revisões e as datas da última prática e da próxima revisão. Não se guarda uma cópia de frases ou dados de contato no progresso. O acesso depende da autenticação, da autorização por aluno e dos controles do AVA. O módulo puro não consulta o banco nem chama modelos. A camada de integração deve usar o histórico salvo do próprio aluno e respeitar os bloqueios de segurança e de homework antes de avaliar uma resposta.

## Perguntas e contexto

O primeiro passo continua sendo a verificação de identidade, segurança, privacidade e cota. O servidor web e a API móvel usam o mesmo fluxo. Em `src/lib/catty-tutor.ts`, o dicionário e a gramática respondem a perguntas reconhecidas sem consultar um provedor. As explicações usam conteúdo local revisável. O mini treino de gramática dá pistas e feedback na conversa. Os contadores e revisões persistentes continuam reservados aos tópicos do relatório de prática.

- Depois de “Corrija: I go to school yesterday.”, experimente “E na negativa?”, “E se for uma pergunta?” e “Por quê?”. A transformação usa apenas correções reconhecidas e apresentadas pela Catty. Sem frase identificável, a tutora pede esclarecimento.
- “Como se fala cachorro em inglês?” aceita continuações como “E no plural?” e “E como se pronuncia?”. Para uma palavra ambígua como “banco”, a tutora pede uma pista e distingue sentar de guardar dinheiro.
- “Me explica o verbo to be”, “Outro exemplo”, “Me testa” e “Dica” formam uma sequência curta. Pedidos de respostas prontas e atividades avaliadas continuam protegidos.
- Os novos retornos usam até 32 mensagens do histórico salvo da mesma conta e tarefa. “Mudar de assunto” interrompe a retomada do tópico. O histórico enviado pelo cliente não autoriza a reutilização de uma correção nem a avaliação de uma resposta.
- O app abre a prática no navegador, que pode pedir login. O parâmetro `practice` só seleciona uma das 12 lições fixas. Não há fala livre. O reconhecimento é local quando disponível. O aluno também pode ouvir a própria gravação temporária. O resultado compara palavras reconhecidas, sem nota de sotaque ou avaliação de fonemas.

## Validação local

Execute também `npx --no-install tsx scripts/catty-tutor-smoke.ts` com contas fictícias e transporte bloqueado, e os testes `catty-tutor`, `catty-lexicon` e `catty-speaking` de `src/lib/__tests__`. O avaliador de 50 enunciados em modo offline mede somente o plano básico de respostas e não exercita o fluxo completo do chat.

Os testes de prática e estudo em src/lib/__tests__ cobrem os diálogos, a troca da semana, a proteção do histórico, as dicas, a progressão por nível e as datas de revisão.
