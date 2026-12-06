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

  const pct = Math.round(((step + 1) / total) * 100);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{data.team_leader.companyName}</span>
            <span>Frage {step + 1} von {total}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <h1 className="text-xl sm:text-2xl font-semibold leading-snug">{current?.question}</h1>

        <div className="grid gap-3">
          {(current?.options ?? []).map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={saving}
              onClick={() => pickOption(opt)}
              className="w-full text-left rounded-xl border border-border bg-background hover:border-primary hover:bg-primary/5 px-4 py-3.5 text-sm font-medium transition-colors"
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}