"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Mic, Square, Volume2 } from "lucide-react";
import { assessSpeaking, speakingError, speakingIndex, speakingTurns } from "@/lib/catty-speaking";

type LocalRecognizer = {
  processLocally: boolean; lang: string;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onstart: () => void; onend: () => void; onerror: (event: { error: string }) => void;
  start(): void; stop(): void; abort(): void;
};
type Engine = { new(): LocalRecognizer; available?: (options: { langs: string[]; processLocally: true }) => Promise<string> };
const style = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-background px-3 py-2 text-sm font-semibold text-primary shadow-sm hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50";

export function CattySpeaking({ initialIndex = 0 }: { initialIndex?: number }) {
  const [index, setIndex] = useState(initialIndex);
  const [focus, setFocus] = useState("");
  const [result, setResult] = useState("");
  const [mode, setMode] = useState<"idle" | "waiting" | "listening">("idle");
  const [playback, setPlayback] = useState("");
  const turn = speakingTurns[index];
  const cancel = useRef<(() => void) | null>(null);
  const stopListening = useRef<(() => void) | null>(null);
  const url = useRef("");
  const sequence = useRef(0);
  const ownsSpeech = useRef(false);
  const busy = mode !== "idle";

  const release = useCallback(() => {
    sequence.current++;
    cancel.current?.();
    cancel.current = null;
    stopListening.current = null;
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = "";
    if (ownsSpeech.current) window.speechSynthesis?.cancel();
  }, []);

  const discard = useCallback(() => {
    release();
    setPlayback("");
    setFocus("");
    setResult("");
    setMode("idle");
  }, [release]);

  useEffect(() => {
    function hide() { if (document.hidden) discard(); }
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); release(); };
  }, [release, discard]);

  function selectTurn(next: number) {
    discard();
    setIndex(next);
  }

  function listen(text: string, rate: number) {
    const synth = window.speechSynthesis;
    const voices = synth?.getVoices().filter(item => item.localService && /^en[-_]/i.test(item.lang));
    const voice = voices?.find(item => /^en[-_]US$/i.test(item.lang)) ?? voices?.[0];
    if (!voice) {
      setResult("Não encontrei uma voz inglesa local. Ative uma voz em inglês no dispositivo ou leia o exemplo.");
      return;
    }
    synth.cancel();
    const phrase = new SpeechSynthesisUtterance(text);
    phrase.voice = voice;
    phrase.lang = voice.lang;
    phrase.rate = rate;
    ownsSpeech.current = true;
    phrase.onend = () => { ownsSpeech.current = false; };
    phrase.onerror = event => {
      ownsSpeech.current = false;
      if (event.error !== "canceled" && event.error !== "interrupted") {
        setResult("Não consegui reproduzir esta voz. Você pode praticar lendo a frase.");
      }
    };
    synth.speak(phrase);
  }

  async function practice() {
    if (busy) return;
    discard();
    const token = sequence.current;
    setMode("waiting");
    const current = () => token === sequence.current;
    const finish = () => {
      if (!current()) return;
      cancel.current = null;
      stopListening.current = null;
      setMode("idle");
    };
    const browser = window as Window & { SpeechRecognition?: Engine; webkitSpeechRecognition?: Engine };
    const EngineClass = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    try {
      const local = await EngineClass?.available?.({ langs: ["en-US"], processLocally: true }).catch(() => null);
      if (!current()) return;
      if (EngineClass && local === "available" && "processLocally" in EngineClass.prototype) {
        const recognition = new EngineClass();
        recognition.lang = "en-US";
        recognition.processLocally = true;
        if (!recognition.processLocally) throw new Error("LOCAL_ONLY");
        let answered = false;
        let timer: number | undefined;
        cancel.current = () => { clearTimeout(timer); recognition.abort(); };
        stopListening.current = () => recognition.stop();
        recognition.onstart = () => {
          if (!current()) return;
          timer = window.setTimeout(() => recognition.stop(), 12_000);
          setMode("listening");
        };
        recognition.onresult = event => {
          if (!current()) return;
          answered = true;
          const feedback = assessSpeaking(turn.line, event.results[0]?.[0]?.transcript ?? "");
          setResult(feedback.message);
          setFocus(feedback.focus ?? "");
        };
        recognition.onerror = event => {
          clearTimeout(timer);
          if (!current()) return;
          answered = true;
          setResult(speakingError(event.error));
          finish();
        };
        recognition.onend = () => {
          clearTimeout(timer);
          if (current() && !answered) setResult(speakingError("no-speech"));
          finish();
        };
        recognition.start();
        return;
      }
      // Never fall back to cloud dictation. A local recording is only for replay.
      if (!window.MediaRecorder) throw new Error("NO_RECORDER");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach(track => track.stop());
      if (!current()) { release(); return; }
      cancel.current = release;
      const recorder = new MediaRecorder(stream);
      const stop = () => {
        if (recorder.state !== "inactive") recorder.stop();
        release();
      };
      const timer = window.setTimeout(stop, 12_000);
      cancel.current = () => { clearTimeout(timer); stop(); };
      stopListening.current = stop;
      recorder.ondataavailable = event => {
        if (!current() || !event.data.size) return;
        url.current = URL.createObjectURL(event.data);
        setPlayback(url.current);
      };
      recorder.onstop = () => {
        clearTimeout(timer);
        release();
        if (current() && url.current) setResult("Ouça sua gravação e compare com o exemplo. O reconhecimento de palavras não está disponível neste aparelho.");
        finish();
      };
      recorder.onerror = () => { if (current()) setResult(speakingError("audio-capture")); stop(); };
      recorder.start();
      setResult("Neste aparelho, você pode gravar e se ouvir. A comparação será feita por você.");
      setMode("listening");
    } catch (error) {
      if (!current()) return;
      cancel.current?.();
      setResult(speakingError(error instanceof Error ? error.name : "unknown"));
      finish();
    }
  }

  return <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border bg-card p-4 shadow-sm sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      <span>Conversa com a Catty</span><span>{index + 1} de {speakingTurns.length}</span>
    </div>
    <h1 className="text-2xl font-bold text-primary">Pratique sua pronúncia</h1>
    <label className="block text-sm font-semibold text-primary">Situação
      <select className="mt-1 block min-h-11 w-full rounded-xl border bg-background px-3 text-base font-normal"
        value={turn.id} onChange={event => selectTurn(speakingIndex(event.target.value))}>
        {speakingTurns.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
    </label>
    <div className="space-y-3 rounded-2xl bg-violet-50 p-4 text-violet-950">
      <p lang="en" className="text-lg font-medium">{turn.question}</p>
      <p className="text-sm">{turn.questionMeaning}</p>
      <button className={style} type="button" disabled={busy} onClick={() => listen(turn.question, 1)}><Volume2 size={16}/>Ouvir a pergunta</button>
    </div>
    <div className="space-y-2"><p className="text-sm text-muted-foreground">Sua vez</p>
      <p className="text-2xl font-bold" lang="en">{turn.line}</p><p>{turn.meaning}</p>
      <div className="flex flex-wrap gap-2"><button type="button" className={style} onClick={() => listen(turn.line, 1)} disabled={busy}><Volume2 size={16}/>Ouvir resposta</button>
        <button type="button" className={style} onClick={() => listen(turn.line, 0.72)} disabled={busy}>Mais devagar</button></div>
    </div>
    <p className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-950">{turn.tip}</p>
    <p className="text-sm text-muted-foreground">O microfone é opcional. Fale por até 12 segundos. O áudio fica neste dispositivo e é descartado ao trocar de frase ou sair. Quando disponível, o reconhecimento local confere as palavras, sem avaliar seu sotaque.</p>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground" type="button" onClick={() => {
        if (mode === "waiting") discard();
        else if (busy) stopListening.current?.();
        else void practice();
      }}>{busy ? <Square size={16}/> : <Mic size={16}/>}{mode === "waiting" ? "Cancelar" : busy ? "Parar" : "Praticar com microfone"}</button>
      {mode === "listening" && <button className={style} type="button" onClick={discard}>Descartar</button>}
      <button className={style} type="button" onClick={() => selectTurn((index + 1) % speakingTurns.length)}>
        {index === speakingTurns.length - 1 ? "Recomeçar" : "Próxima frase"}<ArrowRight size={16}/>
      </button>
    </div>
    <div role="status" aria-live="polite" className="space-y-2 text-sm font-semibold">
      {busy && <p>{mode === "waiting" ? "Preparando o microfone…" : "Gravando… Fale agora."}</p>}
      {result && <p>{result}</p>}
    </div>
    {focus && <button className={style} type="button" disabled={busy} onClick={() => listen(focus, 0.72)}>
      <Volume2 size={16}/>Ouvir só esse trecho
    </button>}
    {playback && <audio aria-label="Sua gravação local" controls controlsList="nodownload" className="w-full" src={playback}/>}
  </section>;
}
