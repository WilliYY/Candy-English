import { runCattyModelEvaluation } from "./catty-model-eval-runner";

runCattyModelEvaluation(process.argv.slice(2), () => process.env.OPENAI_API_KEY)
  .then((result) => {
    console.log(JSON.stringify(result));
    if ("stopped" in result && result.stopped) process.exitCode = 1;
  })
  .catch(() => {
    // Provider errors can contain request headers, IDs, or response excerpts.
    console.error("Avaliação interrompida. Confira o modo, o limite de custo e a configuração do ambiente.");
    process.exitCode = 1;
  });
