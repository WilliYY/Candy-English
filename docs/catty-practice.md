# Prática individual da Catty

No chat de estudante, os comandos funcionam pelo mesmo backend no site e no aplicativo. Os exercícios e os diálogos usam texto local. Não há envio automático de lembretes.

| Comando em português | Comando em inglês | Resultado |
| --- | --- | --- |
| Revisar | Review | Retoma a revisão mais antiga que já venceu. |
| Vamos praticar | Let's practice | Oferece uma lacuna do nível atual, priorizando revisões pendentes. |
| Dica | Hint | Dá uma pista sem contar erro. |
| Meu progresso | My progress | Mostra acertos, tentativas e revisões. |
| Desafio da semana | Weekly challenge | Propõe um exercício que muda na segunda-feira de São Paulo. |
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

## Validação local

Execute `npx --no-install tsx --test src/lib/__tests__/catty-practice.test.ts src/lib/__tests__/catty-study.test.ts`. A suíte cobre as cinco cenas nos dois idiomas, troca da semana, proteção do histórico, dicas, progressão por nível e datas de revisão.
