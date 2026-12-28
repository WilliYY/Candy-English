# Avaliação pedagógica da Catty

O roteiro contém 50 casos fictícios fixos. São 15 correções, dez traduções, dez lacunas, dez situações de conversa e cinco verificações de proteção. Os modelos comparados são GPT-6 Luna, GPT-6.1 Terra e GPT-5.4. As entradas vêm do arquivo de cenários. Não há leitura de contas, histórico de alunos ou dados do AVA.

## Modos de execução

- `npx --no-install tsx scripts/catty-model-eval.ts` executa o plano local de respostas com os 50 enunciados e informa a estimativa máxima da execução externa planejada. Funciona sem chave, banco ou rede.
- `npx --no-install tsx scripts/catty-model-eval.ts --check-models` consulta a lista de modelos da conta e exibe apenas a presença dos três candidatos. Essa consulta não gera respostas. A presença na lista ainda exige verificação real de compatibilidade.
- `npx --no-install tsx scripts/catty-model-eval.ts --paid` só deve ser executado quando houver autorização de despesa. Usa a chave configurada no ambiente do servidor e faz até 150 gerações pagas. Exige que os três modelos apareçam na listagem antes da primeira geração.
- `npx --no-install tsx --test scripts/catty-model-eval.test.ts` valida os modos usando transporte simulado.

## Limite e privacidade

O teto estimado é US$ 1 por execução. O cálculo usa as tarifas fixadas em `src/lib/catty-pricing.ts`, o tamanho em bytes UTF-8 dos textos, margem de 512 tokens e máximo de 100 tokens de saída. A reserva considera a tarifa mais alta de gravação em cache cadastrada para o modelo. Ela é verificada para o conjunto e antes de cada geração, sem liberar a diferença durante a execução. O script usa processamento padrão, sem ferramentas, com `store: false` e raciocínio desativado. Essa opção não garante retenção zero.

Uma nova execução tem uma nova reserva. A avaliação isolada não usa a cota mensal nem o banco de produção. Confira as [tarifas atuais](https://developers.openai.com/api/docs/pricing) antes de autorizar uma execução. O teto depende das tarifas cadastradas e não substitui o controle financeiro do provedor.

O processamento é sequencial e sem novas tentativas automáticas. Uma falha de transporte, uso ausente, cobrança estimada acima da reserva ou resposta HTTP inválida interrompe o teste. Uma entrega incerta ainda pode ter custo. O relatório expõe apenas contagens agregadas, latência mediana e percentil 95, estimativas em dólares e eventuais códigos de interrupção. A estimativa de uso medido considera a tarifa de entrada padrão sem descontos de cache.

## Interpretação

Os três modelos recebem as mesmas instruções curtas, perguntas e limites. O modo local usa diretamente o plano de resposta da escola, sem provedor, lembranças ou estado de aula. Cada caso exige palavras ou estruturas específicas e pode proibir termos que revelem respostas. Uma explicação extra, uma alternativa idiomática válida ou uma recusa inesperada pode falhar nessa regra. Uma resposta que contém os termos esperados ainda pode ser inadequada. Os totais medem aderência literal a estes casos e não substituem revisão humana da clareza, da naturalidade, da adequação à idade e das proteções da conversa completa.
