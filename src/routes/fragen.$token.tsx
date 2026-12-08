import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ArrowRight, MessageSquare, Calendar } from "lucide-react";

export const Route = createFileRoute("/fragen/$token")({
  head: () => ({
    meta: [
      { title: "Kurze Fragen zu Ihrer Bewerbung" },
      { name: "description", content: "Beantworten Sie ein paar kurze Fragen zu Ihrer Bewerbung." },
      { property: "og:title", content: "Kurze Fragen zu Ihrer Bewerbung" },
      { property: "og:description", content: "Beantworten Sie ein paar kurze Fragen zu Ihrer Bewerbung." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QuizFlowPage,
});

type QuizQuestion = { id: string; question: string; options: string[] };
type QuizData = {
  full_name: string;
  questions: QuizQuestion[];
  register_url: string;
  quiz_end_mode: "register_only" | "register_with_chat" | "register_and_calendly";
  calendly_url: string | null;
  team_leader: { name: string; avatarUrl: string | null; companyName: string };
};

function QuizFlowPage() {
  const { token } = Route.useParams();
  const [data, setData] = useState<QuizData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Array<{ question_id: string; question_text: string; answer_text: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`/api/public/quiz?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((j) => {
        if (!j?.ok) setError(j?.error || "Link ungültig oder abgelaufen.");
        else setData(j);
      })
      .catch(() => setError("Verbindung fehlgeschlagen."));
  }, [token]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="max-w-md text-center space-y-2">
          <h1 className="text-xl font-semibold">Link nicht gültig</h1>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6 text-sm text-muted-foreground">
        Wird geladen …
      </div>
    );
  }

  const total = data.questions.length;
  const current = data.questions[step];

  const pickOption = async (option: string) => {
    if (!current || saving) return;
    const nextAnswers = [
      ...answers.filter((a) => a.question_id !== current.id),
      { question_id: current.id, question_text: current.question, answer_text: option },
    ];
    setAnswers(nextAnswers);
    const isLast = step + 1 >= total;
    setSaving(true);
    try {
      await fetch("/api/public/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, answers: nextAnswers, complete: isLast }),
      });
      if (isLast) setDone(true);
      else setStep((s) => s + 1);
    } finally {
      setSaving(false);
    }
  };

  if (done || total === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-6 text-center">
          <div className="flex flex-col items-center gap-3">
            {data.team_leader.avatarUrl ? (
              <img
                src={data.team_leader.avatarUrl}
                alt={data.team_leader.name}
                className="h-16 w-16 rounded-full object-cover border border-border"
              />
            ) : (
              <CheckCircle2 className="h-12 w-12 text-primary" />
            )}
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{data.team_leader.companyName}</p>
            <h1 className="text-2xl font-bold">Herzlichen Glückwunsch – das passt zu uns!</h1>
            <p className="text-sm text-muted-foreground">
              Vielen Dank für Ihre Antworten, {data.full_name}. Wir haben Ihnen Ihren persönlichen Zugangslink auch per E-Mail geschickt.
            </p>
          </div>

          <div className="space-y-3">
            <Button asChild size="lg" className="w-full">
              <a href={data.register_url}>
                Jetzt im Mitarbeiter-Portal registrieren <ArrowRight className="ml-2 h-4 w-4" />
              </a>
            </Button>

            {data.quiz_end_mode === "register_with_chat" && (
              <p className="text-xs text-muted-foreground flex items-center justify-center gap-1.5">
                <MessageSquare className="h-3.5 w-3.5" />
                Für Fragen schreiben Sie {data.team_leader.name} jederzeit direkt im Portal-Chat.
              </p>
            )}

            {data.quiz_end_mode === "register_and_calendly" && data.calendly_url && (
              <Button asChild variant="outline" size="lg" className="w-full">
                <a href={data.calendly_url} target="_blank" rel="noreferrer">
                  <Calendar className="mr-2 h-4 w-4" />
                  Optional: Kennenlerncall buchen
                </a>
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const pct = Math.round((step / total) * 100);
  const firstName = (data.full_name || "").split(/\s+/)[0];
  const cheers = ["Los geht's!", "Super, weiter so!", "Fast geschafft!", "Prima!", "Gleich fertig!"];
  const cheer = step === 0 ? `Hallo ${firstName} 👋` : step + 1 === total ? "Letzte Frage!" : cheers[step % cheers.length];
  const letters = "ABCDEFGH";

  return (
    <div className="relative min-h-screen overflow-hidden bg-background p-4 sm:p-6 flex flex-col items-center justify-center">
      <div aria-hidden className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-primary/15 blur-3xl animate-pulse" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-primary/10 blur-3xl" />

      <div className="relative w-full max-w-xl space-y-5">
        <div className="flex items-center gap-3">
          {data.team_leader.avatarUrl ? (
            <img src={data.team_leader.avatarUrl} alt={data.team_leader.name} className="h-11 w-11 rounded-full object-cover ring-2 ring-primary/30" />
          ) : (
            <div className="h-11 w-11 rounded-full bg-primary text-primary-foreground grid place-items-center font-bold">
              {data.team_leader.companyName.slice(0, 1)}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{data.team_leader.companyName}</p>
            <p className="text-xs text-muted-foreground">Kurzer Eignungs-Check · ca. 1 Minute</p>
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-card/90 backdrop-blur p-6 sm:p-8 shadow-xl space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-primary">{cheer}</span>
              <span className="text-muted-foreground">Frage {step + 1} von {total}</span>
            </div>
            <div className="flex gap-1.5">
              {data.questions.map((q, i) => (
                <div key={q.id} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i < step ? "bg-primary" : i === step ? "bg-primary/50" : "bg-muted"}`} />
              ))}
            </div>
          </div>

          <div key={current?.id} className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
            <h1 className="text-xl sm:text-2xl font-bold leading-snug">{current?.question}</h1>
            <div className="grid gap-3">
              {(current?.options ?? []).map((opt, i) => {
                const picked = answers.find((a) => a.question_id === current?.id)?.answer_text === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={saving}
                    onClick={() => pickOption(opt)}
                    className={`group w-full flex items-center gap-3 text-left rounded-2xl border-2 px-4 py-3.5 text-sm font-medium transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md active:scale-[0.99] disabled:opacity-60 ${picked ? "border-primary bg-primary/10" : "border-border bg-background"}`}
                  >
                    <span className={`h-8 w-8 shrink-0 rounded-lg grid place-items-center text-xs font-bold transition-colors ${picked ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground"}`}>
                      {letters[i] ?? i + 1}
                    </span>
                    <span className="min-w-0 flex-1">{opt}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 opacity-0 -translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0 text-primary" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            {step > 0 ? (
              <button type="button" onClick={() => setStep((s) => s - 1)} className="text-xs text-muted-foreground hover:text-foreground">
                ← Zurück
              </button>
            ) : <span />}
            <span className="text-xs text-muted-foreground">{pct}% erledigt</span>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          Keine falschen Antworten – danach geht es direkt ins Mitarbeiter-Portal.
        </p>
      </div>
    </div>
  );
}
