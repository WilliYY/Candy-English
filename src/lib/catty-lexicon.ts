type Word = { en: string; pt: string; example: string; tip?: string };

// The index contains only reviewed entries. Never fill a reply with an unknown fragment.
const entries: [en: string, pt: string, example: string, tip?: string][] = [
  ["dog", "cachorro", "My dog loves the park.", "Em “dog”, termine no som de g, sem acrescentar uma vogal."],
  ["cat", "gato", "My cat is sleeping.", "Para o a de “cat” /kæt/, abra a boca um pouco mais do que em “é”."],
  ["bird", "pássaro", "There's a bird in the tree."],
  ["rabbit", "coelho", "The rabbit is eating a carrot."],
  ["horse", "cavalo", "Can you ride a horse?"],
  ["fish", "peixe", "I can see a fish."],
  ["friend", "amigo", "This is my friend Sam.", "“Friend” tem uma sílaba só. O ie soa como o é de “pé”."],
  ["family", "família", "My family lives here."],
  ["mother", "mãe", "My mother loves music."],
  ["father", "pai", "My father cooks on Sundays."],
  ["sister", "irmã", "My sister plays the guitar."],
  ["brother", "irmão", "My brother likes soccer."],
  ["parents", "pais", "My parents are at home."],
  ["country", "país", "Brazil is a country in South America."],
  ["relatives", "parentes", "We're visiting our relatives."],
  ["child", "criança", "The child is drawing a picture."],
  ["children", "crianças", "The children are playing outside."],
  ["teacher", "professor", "Our teacher speaks English.", "Em “teacher” /ˈtiːtʃər/, alongue o i da primeira sílaba. O ch soa como o tch de “tchau”."],
  ["student", "aluno", "I'm a student.", "Comece “student” com os sons s e t juntos, sem colocar um i antes."],
  ["school", "escola", "We walk to school.", "Em “school” /skuːl/, comece com sk e alongue o som de u."],
  ["classroom", "sala de aula", "Our classroom has two windows."],
  ["book", "livro", "I'm reading a book.", "Em “book” /bʊk/, o som de u é curto e relaxado."],
  ["notebook", "caderno", "Open your notebook."],
  ["pencil", "lápis", "Can I borrow a pencil?"],
  ["pen", "caneta", "I need a blue pen."],
  ["backpack", "mochila", "My backpack is on the chair."],
  ["library", "biblioteca", "I borrowed a book from the library."],
  ["bookstore", "livraria", "I bought a book at the bookstore."],
  ["house", "casa", "Our house has a garden."],
  ["bedroom", "quarto", "My bedroom is small."],
  ["bathroom", "banheiro", "Where's the bathroom?"],
  ["kitchen", "cozinha", "Dad is in the kitchen."],
  ["door", "porta", "Please close the door."],
  ["window", "janela", "Can I open the window?"],
  ["table", "mesa", "The keys are on the table."],
  ["chair", "cadeira", "Is this chair free?"],
  ["water", "água", "Can I have some water?", "Em “water”, comece com os lábios arredondados para o w e dê mais força à primeira sílaba."],
  ["still water", "água sem gás", "Could I have some still water, please?"],
  ["sparkling water", "água com gás", "Could I have some sparkling water, please?"],
  ["a glass of water", "um copo de água", "Could I have a glass of water, please?"],
  ["coffee", "café", "Would you like some coffee?"],
  ["milk", "leite", "I'd like some milk."],
  ["bread", "pão", "We need some bread."],
  ["apple", "maçã", "I ate an apple."],
  ["strawberry", "morango", "That's a big strawberry!"],
  ["breakfast", "café da manhã", "What's for breakfast?"],
  ["lunch", "almoço", "Let's have lunch together."],
  ["dinner", "jantar", "Dinner is ready."],
  ["snack", "lanche", "Let's have a snack."],
  ["today", "hoje", "I'm busy today."],
  ["tomorrow", "amanhã", "See you tomorrow."],
  ["yesterday", "ontem", "It rained yesterday."],
  ["weekend", "fim de semana", "What are you doing this weekend?"],
  ["rain", "chuva", "I love the sound of rain."],
  ["sun", "sol", "The sun is out."],
  ["beach", "praia", "Let's go to the beach.", "Em “beach” /biːtʃ/, alongue o som de i antes do tch."],
  ["soccer", "futebol", "I play soccer after school."],
  ["fun", "divertido", "The game was fun."],
  ["funny", "engraçado", "That joke was funny."],
  ["actually", "na verdade", "Actually, I prefer tea."],
  ["currently", "atualmente", "I'm currently studying English."],
  ["pretend", "fingir", "Let's pretend we're on the moon."],
  ["intend", "pretender", "I intend to study tonight."],
  ["push", "empurrar", "Push the door."],
  ["pull", "puxar", "Pull the handle."],
  ["borrow", "pegar emprestado", "Can I borrow your pen?"],
  ["lend", "emprestar", "Can you lend me your pen?"],
  ["learn", "aprender", "I want to learn English."],
  ["teach", "ensinar", "Can you teach me this song?"],
  ["thought", "pensamento", "I had a funny thought.", "Em “thought” /θɔːt/ no inglês britânico, encoste a ponta da língua entre os dentes e solte o ar sem voz. O gh é mudo. Termine no t."],
  ["think", "pensar", "I think you're right.", "Em “think” /θɪŋk/, solte o ar entre a língua e os dentes, sem vibrar a garganta."],
  ["through", "através de", "We walked through the park.", "Em “through” /θruː/, solte o ar no th, passe para o r e alongue o u. O gh é mudo."],
  ["three", "três", "I have three pencils.", "Em “three” /θriː/, solte o ar entre a língua e os dentes, passe ao r e alongue o i."],
  ["world", "mundo", "We travel around the world.", "Em “world”, arredonde os lábios para o w e termine em ld. A palavra tem uma sílaba."],
  ["beautiful", "bonito", "What a beautiful day!", "Em “beautiful” /ˈbjuːtɪfəl/, dê mais força ao começo, com o som de “biu”."],
  ["English", "inglês", "I speak English.", "Em “English”, dê mais força à primeira sílaba e termine no som de sh."],
  ["good morning", "bom dia", "Good morning, everyone!"],
  ["good afternoon", "boa tarde", "Good afternoon, class!"],
  ["thank you", "obrigado", "Thank you for helping me.", "No th de “thank”, solte o ar com a língua entre os dentes e sem vibrar a garganta."],
  ["you're welcome", "de nada", "You're welcome! I'm happy to help."],
  ["please", "por favor", "Can you help me, please?"],
  ["excuse me", "com licença", "Excuse me, is this seat free?"],
  ["I'm sorry", "me desculpe", "I'm sorry I'm late."],
  ["see you later", "até mais", "See you later, Sam!"],
  ["how are you?", "como você está?", "Hi, Alex! How are you?"],
  ["I miss you", "estou com saudade de você", "I miss you. Can we talk tonight?"],
  ["I'm hungry", "estou com fome", "I'm hungry. Let's have lunch."],
  ["I'm thirsty", "estou com sede", "I'm thirsty. Can I have some water?"],
  ["I'm tired", "estou cansado", "I'm tired. I need a break."],
  ["I'm running late", "estou atrasado", "I'm running late. See you soon!"],
  ["I don't understand", "não entendi", "I don't understand. Could you repeat that?"],
  ["Could you repeat that?", "pode repetir?", "Sorry, could you repeat that?"],
  ["Can you help me?", "pode me ajudar?", "Excuse me, can you help me?"],
  ["May I go to the bathroom?", "posso ir ao banheiro?", "May I go to the bathroom, please?"],
  ["I'd like to check in", "quero fazer o check-in", "Hi, I'd like to check in, please."],
  ["Is breakfast included?", "o café da manhã está incluído?", "Excuse me, is breakfast included?"],
  ["window seat", "assento na janela", "Could I have a window seat, please?"],
  ["the bill", "a conta do restaurante", "Could I have the bill, please?"],
];

function normalize(text: string) {
  // The accent distinguishes “país” (country) from “pais” (parents).
  return text.toLowerCase().normalize("NFC").replace(/\bpaís\b/g, "country")
    .normalize("NFD").replace(/\p{M}/gu, "").replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ").trim().replace(/[?!.]+$/, "").trim();
}

function unquote(text: string) {
  return normalize(text.replace(/^["“'](.+)["”']$/, "$1"));
}

const index = new Map<string, Word>();
for (const [en, pt, example, tip] of entries) {
  const word = { en, pt, example, ...(tip ? { tip } : {}) };
  index.set(normalize(en), word);
  index.set(normalize(pt), word);
}
const aliases = new Map([
  ["cao", "dog"], ["cachorra", "dog"], ["gata", "cat"], ["professora", "teacher"],
  ["estudante", "student"], ["aluna", "student"], ["amiga", "friend"], ["bonita", "beautiful"],
  ["obrigada", "thank you"], ["me desculpa", "i'm sorry"], ["estou cansada", "i'm tired"],
  ["estou atrasada", "i'm running late"], ["nao entendo", "i don't understand"],
  ["estou com saudade", "i miss you"], ["estou com saudades", "i miss you"],
  ["estou com saudades de voce", "i miss you"], ["sinto sua falta", "i miss you"],
  ["estou sentindo sua falta", "i miss you"], ["to com saudade", "i miss you"],
  ["conta do restaurante", "the bill"], ["a conta no restaurante", "the bill"],
  ["um assento na janela", "window seat"], ["um copo d'agua", "a glass of water"],
]);

export function lookupCattyWord(text: string): Word | undefined {
  const key = unquote(normalize(text));
  return index.get(aliases.get(key) ?? key);
}

const contrasts = new Map([
  ["fun|funny", "“Fun” é divertido, algo de que você gosta. “Funny” é engraçado, algo que faz você rir. Uma aula pode ser divertida sem ter piadas."],
  ["actually|currently", "“Actually” significa “na verdade” e serve para esclarecer algo. Para dizer “atualmente”, use “currently”."],
  ["parents|relatives", "“Parents” são seus pais. “Relatives” são parentes, como tios e primos."],
  ["library|bookstore", "Na “library” você pega livros emprestados. Na “bookstore” você compra livros."],
  ["borrow|lend", "Quem recebe algo emprestado usa “borrow”. Quem empresta usa “lend”."],
  ["pretend|intend", "“Pretend” é fingir. Para falar de algo que pretende fazer, use “intend”."],
  ["push|pull", "“Push” é empurrar para longe de você. “Pull” é puxar para perto."],
  ["learn|teach", "Quem aprende usa “learn”. Quem ensina usa “teach”."],
]);

const clarify = new Map([
  ["banco", "Para dinheiro, use “bank”. Para sentar na praça, use “bench”. De qual banco você está falando?"],
  ["manga", "A fruta é “mango”. A manga de uma camiseta é “sleeve”. Qual delas você quis dizer?"],
  ["boa noite", "Ao chegar à noite, diga “Good evening!”. Ao se despedir para dormir, diga “Good night!”."],
  ["saudade", "Quando sente falta de alguém, use “miss”. “I miss you” é “Sinto sua falta”. De quem ou do que você sente saudade?"],
  ["aula", "“Class” pode ser a aula no horário da escola. “Lesson” pode ser a lição que você estuda. Qual é a sua frase?"],
  ["light", "“Light” pode ser luz em “Turn on the light” ou leve em “This bag is light”. Em qual frase apareceu?"],
  ["right", "Em “Turn right”, significa direita. Em “You're right”, significa que você tem razão. Em qual frase apareceu?"],
  ["bat", "Em “a baseball bat”, é um taco. Em “a bat can fly”, é um morcego. Em qual frase apareceu?"],
  ["match", "“Match” pode ser uma partida, um fósforo ou o verbo combinar. Em qual frase apareceu?"],
  ["watch", "“A watch” é um relógio de pulso. Em “I watch TV”, o verbo significa assistir. Qual é a frase?"],
]);

function parseRequest(text: string) {
  if (text.length > 200) return;
  const message = normalize(text).replace(/^catty[,!]? /, "").replace(/,? (?:por favor|please)$/, "");
  const pronunciation = message.match(/^(?:como (?:se |eu )?pronunci(?:a|o|ar)|(?:qual (?:e )?a )?pronuncia de|how (?:do i|do you|can i|to) pronounce) (.+)$/);
  const order = message.match(/^(?:como (?:eu )?(?:posso pedir|pedir|peco|pediria)|how (?:do|can) i (?:order|ask for)) (.+)$/);
  const translation = message.match(/^(?:como (?:eu |se |posso |eu posso )?(?:diz|digo|dizer|fala|falo|falar|escreve|escrevo|escrever|traduzo|traduzir|chama)|traduz(?:a|ir)?|o que (?:significa|quer dizer)|qual (?:e )?(?:a traducao|o significado) de|translate|how (?:do i|do you|can i|to) say|what is the meaning of)[: ]+(.+)$/);
  const meaning = !/^\/?catty\b/.test(normalize(text)) && message.match(/^what does (.+) mean(?: in portuguese)?$/);
  const raw = pronunciation?.[1] ?? order?.[1] ?? translation?.[1] ?? (meaning ? meaning[1] : undefined);
  if (!raw) return;
  const target = unquote(raw.replace(/^(?:(?:em|para|pro) (?:o )?(?:ingles|portugues(?: do brasil)?))[: ]+/, "")
    .replace(/^(?:a palavra|a expressao|a frase|the word|the phrase) /, "")
    .replace(/ (?:em|para|pro|in|into|to) (?:o )?(?:ingles|portugues(?: do brasil)?|english|portuguese)$/, ""));
  return { target, pronunciation: Boolean(pronunciation), order: Boolean(order), english: /^(?:what|how|translate)\b/.test(message) };
}

export function cattyWordTarget(text: string): string | undefined {
  const request = parseRequest(text);
  return request ? lookupCattyWord(request.target)?.en : undefined;
}

export function getCattyLexiconReply(text: string, studentLevel?: string): string | undefined {
  if (text.length > 200) return;
  const message = normalize(text).replace(/^catty[,!]? /, "");
  const pair = message.match(/^(?:(?:qual (?:e )?a )?diferenca entre |what(?:'s| is) the difference between )(.+) (?:and|e) (.+)$/)
    ?? message.match(/^([a-z]+) (?:vs\.?|versus) ([a-z]+)$/);
  if (pair) {
    const left = unquote(pair[1]);
    const right = unquote(pair[2]);
    const contrast = contrasts.get(left + "|" + right) ?? contrasts.get(right + "|" + left);
    if (!contrast) return;
    return contrast + " “" + index.get(left)!.example + "” “" + index.get(right)!.example + "”";
  }
  const request = parseRequest(text);
  if (!request) return;
  const { target, pronunciation, order, english } = request;
  const word = lookupCattyWord(target);
  if (!word) return pronunciation || order ? undefined : clarify.get(target);
  if (pronunciation) return word.tip;
  if (order) return word.example.startsWith("Could I have ") ? word.example : undefined;
  const invitation = /^[BC][12]/i.test(studentLevel ?? "") ? " Can you use it in a different situation?" : "";
  if (english) return "“" + word.en + "” means “" + word.pt + "” in Portuguese. “" + word.example + "”" + invitation;
  if (word.en === "I miss you") {
    return "Se estiver falando com a pessoa de quem sente saudade, diga “I miss you”. Para outro alvo, troque “you”, como em “I miss my friends”.";
  }
  if (word.en === "thought") {
    return "“Thought” pode ser “pensamento” em “I had a thought” ou o passado de “think” em “I thought about it” (pensei nisso). Qual é sua frase?";
  }
  return "“" + word.en + "” significa “" + word.pt + "”. “" + word.example + "”" + invitation;
}
