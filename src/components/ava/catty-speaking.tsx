"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Mic, Square, Volume2 } from "lucide-react";
import { speakingFeedback, speakingTurns } from "@/lib/catty-speaking";

type LocalRecognizer = {
  processLocally: boolean; lang: string;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void; onerror: () => void;
  start(): void; stop(): void; abort(): void;
};
type Engine = { new(): LocalRecognizer; available?: (options: { langs: string[]; processLocally: true }) => Promise<string> };
const style = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-white px-3 py-2 text-sm font-semibold text-primary shadow-sm disabled:opacity-50";

export function CattySpeaking() {
  const [index, setIndex] = useState(0);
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

  useEffect(() => {
    function release() {
      sequence.current++;
      cancel.current?.();
      if (url.current) URL.revokeObjectURL(url.current);
      if (ownsSpeech.current) window.speechSynthesis?.cancel();
    }
    function hide() {
      if (!document.hidden) return;
      release();
      setPlayback("");
      setMode("idle");
    }
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); release(); };
  }, []);

  function listen(text: string, rate: number) {
    const synth = window.speechSynthesis;
    const voice = synth?.getVoices().find(item => item.localService && /^en[-_]/i.test(item.lang));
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
    phrase.onend = phrase.onerror = () => { ownsSpeech.current = false; };
    synth.speak(phrase);
  }

  async function practice() {
    if (busy) return;
    const token = ++sequence.current;
    if (ownsSpeech.current) window.speechSynthesis?.cancel();
    if (url.current) URL.revokeObjectURL(url.current);
    setPlayback("");
    setMode("waiting");
    setResult("");
    const current = () => token === sequence.current;
    const finish = () => {
      if (!current()) return;
      cancel.current = null;
      stopListening.current = null;
      setMode("idle");
    };
    const denied = () => setResult("Não consegui usar o microfone. Confira a permissão ou pratique lendo a dica.");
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
        const timer = window.setTimeout(() => recognition.stop(), 12_000);
        cancel.current = () => { clearTimeout(timer); recognition.abort(); };
        stopListening.current = () => recognition.stop();
        recognition.onresult = event => {
          if (!current()) return;
          answered = true;
          setResult(speakingFeedback(turn.line, event.results[0]?.[0]?.transcript ?? ""));
        };
        recognition.onerror = () => { if (current()) { answered = true; denied(); } };
        recognition.onend = () => {
          clearTimeout(timer);
          if (current() && !answered) setResult("Não ouvi a frase. Tente de novo.");
          finish();
        };
        recognition.start();
        setMode("listening");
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
      recorder.onstop = () => { clearTimeout(timer); release(); finish(); };
      recorder.onerror = () => { if (current()) denied(); stop(); };
      recorder.start();
      setResult("Este navegador não tem reconhecimento local em inglês. Ouça sua gravação e compare com o exemplo.");
      setMode("listening");
    } catch {
      cancel.current?.();
      if (current()) { denied(); finish(); }
    }
  }

  return <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border bg-card p-4 shadow-sm sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      <span>Conversa com a Catty</span><span>{index + 1} de {speakingTurns.length}</span>
    </div>
    <h1 className="text-2xl font-bold text-primary">Pratique sua pronúncia</h1>
    <div className="space-y-3 rounded-2xl bg-violet-50 p-4 text-violet-950">
      <p lang="en" className="text-lg font-medium">{turn.question}</p>
      <button className={style} type="button" disabled={busy} onClick={() => listen(turn.question, 1)}><Volume2 size={16}/>Ouvir a pergunta</button>
    </div>
    <div className="space-y-2"><p className="text-sm text-muted-foreground">Sua vez</p>
      <p className="text-2xl font-bold" lang="en">{turn.line}</p><p>{turn.meaning}</p>
      <div className="flex flex-wrap gap-2"><button type="button" className={style} onClick={() => listen(turn.line, 1)} disabled={busy}><Volume2 size={16}/>Ouvir resposta</button>
        <button type="button" className={style} onClick={() => listen(turn.line, 0.72)} disabled={busy}>Mais devagar</button></div>
    </div>
    <p className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-950">{turn.tip}</p>
    <p className="text-sm text-muted-foreground">O microfone é opcional. Fale por até 12 segundos. O áudio fica neste dispositivo e é descartado ao trocar de frase ou sair. Quando disponível, o reconhecimento local confere as palavras, sem avaliar seu sotaque.</p>
    <div className="flex flex-wrap justify-between gap-2">
      <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground" type="button" disabled={mode === "waiting"} onClick={() => {
        if (busy) stopListening.current?.(); else void practice();
      }}>{busy ? <Square size={16}/> : <Mic size={16}/>}{mode === "waiting" ? "Preparando…" : busy ? "Parar" : "Praticar com microfone"}</button>
      <button className={style} disabled={busy} type="button" onClick={() => {
        sequence.current++; if (url.current) URL.revokeObjectURL(url.current); setPlayback(""); setResult("");
        if (ownsSpeech.current) window.speechSynthesis?.cancel();
        setIndex((index + 1) % speakingTurns.length);
      }}>{index === speakingTurns.length - 1 ? "Recomeçar" : "Próxima frase"}<ArrowRight size={16}/></button>
    </div>
    <p aria-live="polite" className="text-sm font-semibold">{result}</p>
    {playback && <audio aria-label="Sua gravação local" controls controlsList="nodownload" className="w-full" src={playback}/>}
  </section>;
}
