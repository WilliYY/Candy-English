// A scene lives only in Catty's last reply. Each step has a small vocabulary of
// expected replies, so a change of topic immediately returns to ordinary chat.
const scenes = [
  {
    pt: "restaurante", en: "restaurant",
    question: "Hi! What would you like to order?",
    task: "Peça uma comida ou bebida.", hint: "I'd like a sandwich, please.",
    accepts: /\b(?:sandwich(?:es)?|teas?|coffees?|water|soups?|salads?|juices?|pizzas?|burgers?|pasta|rice|fish|chicken|bread|cakes?|milk|fries|lemonade|wraps?)\b/,
    followUp: "For here or to go?",
    help: "Vai comer aqui ou levar?", example: "For here, please.",
    finish: /\b(?:here|to go|take ?away|dine in)\b/,
    end: "Perfect! Your order will be ready soon.",
  },
  {
    pt: "aeroporto", en: "airport",
    question: "Welcome aboard! Would you like a window or an aisle seat?",
    task: "Escolha uma poltrona na janela ou no corredor.", hint: "A window seat, please.",
    accepts: /\b(?:window|aisle|either)\b/,
    followUp: "Do you have a carry-on bag?",
    help: "Você tem bagagem de mão?", example: "Yes, I have one small bag.",
    finish: /^(?:yes|no|i (?:have|don't have)|just one|one bag)\b/,
    end: "All set! Enjoy your flight.",
  },
  {
    pt: "hotel", en: "hotel",
    question: "Welcome! How many nights would you like to stay?",
    task: "Invente uma estadia de uma a sete noites.", hint: "Two nights, please.",
    accepts: /\b(?:one|two|three|four|five|six|seven|[1-7]) nights?\b/,
    followUp: "Would you like breakfast included?",
    help: "Quer incluir o café da manhã?", example: "Yes, please. What time is breakfast?",
    finish: /^(?:yes|no|sure|please|i would|i'd love|i'd like)\b/,
    end: "Thanks! Breakfast is available from seven to ten.",
  },
  {
    pt: "entrevista", en: "interview",
    question: "Imagine you're joining our school club. What are you good at?",
    task: "Invente uma habilidade para a entrevista do clube.", hint: "I'm good at drawing.",
    accepts: /\b(?:good at|can|enjoy|like|love|skilled at)\s+\w+/,
    followUp: "How could you help our team?",
    help: "Como você poderia ajudar o grupo?", example: "I could design a poster.",
    finish: /^(?:i can|i could|i would|i'd|by)\s+\w+/,
    end: "Thanks for sharing your idea! We'd love to have you on the team.",
  },
  {
    pt: "cotidiano", en: "daily life",
    question: "Hey! What do you usually do after school?",
    task: "Invente uma atividade para depois da aula.", hint: "I usually read a book.",
    accepts: /\b(?:play|walk|ride|study|watch|swim|read|sleep|rest|dance|draw|listen|go|eat|do)\b/,
    followUp: "Sounds fun! How often do you do that?",
    help: "Com que frequência você faz isso?", example: "Twice a week.",
    finish: /\b(?:every|once|twice|times|often|daily|usually|sometimes|rarely|weekends|always|never)\b/,
    end: "Nice! Thanks for telling me about your routine.",
  },
  {
    pt: "compras", en: "shopping",
    question: "Hi! What are you looking for today?",
    task: "Escolha uma roupa e diga a cor ou o tamanho.", hint: "I'm looking for a blue T-shirt.",
    accepts: /\b(?:shirts?|jeans|shoes|sneakers|jacket|dress|skirt|pants|sweater|hat|socks|boots|hoodie|shorts)\b/,
    followUp: "Would you like to try it on first?",
    help: "Quer experimentar antes?", example: "Yes, please. Where's the fitting room?",
    finish: /^(?:yes|no|sure|please|where|i would|i'd|can i)\b/,
    end: "The fitting room is on your left. Just let me know if you need another size.",
  },
  {
    pt: "biblioteca", en: "library",
    question: "What kind of book would you like to read?",
    task: "Diga qual tipo de livro você quer ler.", hint: "I'd love a mystery book.",
    accepts: /\b(?:books?|stor(?:y|ies)|comics?|fantasy|mystery|adventure|history|science|fiction|novels?|romance|poetry|sports)\b/,
    followUp: "Would you like to read here or take the book home?",
    help: "Vai ler aqui ou levar para casa?", example: "Can I take it home, please?",
    finish: /\b(?:here|home|borrow|take it|library)\b/,
    end: "Great choice! Enjoy your book.",
  },
  {
    pt: "viagem", en: "travel",
    question: "Good morning! Where would you like to go?",
    task: "Imagine um destino para a viagem de trem.", hint: "A ticket to London, please.",
    accepts: /\b(?:to|for|visit)\s+[a-z]+|\b(?:london|paris|new york|boston|lisbon|tokyo)\b/,
    followUp: "Would you like a one-way ticket or a return ticket?",
    help: "Só ida ou ida e volta?", example: "A return ticket, please.",
    finish: /\b(?:one[- ]way|return|round[- ]trip|single)\b/,
    end: "Here's your ticket. Have a great trip!",
  },
];

export function getPracticeSceneReply(message: string, previous: string, level: number) {
  const start = message.match(/^(?:quero |vamos )?(simular|simulacao|simulate|role[ -]?play) (?:(?:no|na|um|uma|a|an|the) )?(.+)$/);
  const scene = start
    ? scenes.find(({ pt, en }) => [pt, en].includes(start[2]))
    : scenes.find(({ question, followUp }) => previous.includes(question) || previous.includes(followUp));
  if (!scene) return;
  const english = start ? /^(?:simulate|role)/.test(start[1]) : previous.startsWith("Role-play");
  const header = english ? "Role-play · " + scene.en : "Simulação · " + scene.pt;
  const advanced = english ? "Add a reason or a follow-up question." : "Acrescente um motivo ou outra pergunta.";
  const second = !start && previous.includes(scene.followUp);
  const step = (next: boolean, help = false) => {
    const prompt = next ? scene.followUp : scene.question;
    const example = next ? scene.example : scene.hint;
    const clue = help || level === 0 ? (english ? "Try " : "Experimente ") + "“" + example + "”" :
      level === 2 ? advanced : "";
    return [header, prompt, english ? "" : next ? scene.help : scene.task, clue].filter(Boolean).join("\n");
  };
  if (start) return step(false);
  if (/^(?:dica|help|hint|nao sei|i don't know|ajuda|nao entendi|o que (?:isso )?significa|como (?:eu )?respondo|what does (?:it|that) mean|pode repetir|repeat)$/.test(message)) {
    return step(second, true) + (english ? "\n" + (second ? scene.help : scene.task) : "");
  }
  if (/^(?:sair|parar|stop|exit|encerrar simulacao)$/.test(message)) {
    return english ? "Let's take a break. What should we practice next?" : "Pausa na simulação! O que vamos treinar agora?";
  }
  // A new study request must not be mistaken for a reply just because it
  // contains a word from the menu or the current scene.
  if (/^(?:como|qual|tradu[cz]\w*|o que|me explic\w*|explain|translate|what does|how do i say|corrij\w*|corrig\w*)\b/.test(message)) return;
  const combined = (scene.en === "restaurant" || scene.en === "travel") && scene.accepts.test(message);
  if ((second || combined) && scene.finish.test(message)) {
    return scene.end + (english ? " 😺 Now try the scene with a different answer." : " 😺 Cena completa! Tente de novo com outra resposta.");
  }
  if (!second && scene.accepts.test(message)) return step(true);
}
