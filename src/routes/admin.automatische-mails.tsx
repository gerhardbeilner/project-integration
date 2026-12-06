import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { AUTO_MAIL_KIND_LABELS, type AutoMailKind } from "@/lib/auto-mail-guard";
import {
  deleteQuizQuestion,
  getAutoMailDashboard,
  listQuizQuestions,
  saveAutoMailSettings,
  saveQuizQuestion,
} from "@/lib/quiz-and-auto-mails.functions";
import { Trash2, Plus, Pause, Play } from "lucide-react";

export const Route = createFileRoute("/admin/automatische-mails")({
  head: () => ({
    meta: [
      { title: "Automatische Mails & Fragen-Strecke | Admin" },
      { name: "description", content: "Übersicht über automatische Erinnerungen, Spam-Schutz und Fragen-Strecke." },
      { property: "og:title", content: "Automatische Mails & Fragen-Strecke | Admin" },
      { property: "og:description", content: "Übersicht über automatische Erinnerungen, Spam-Schutz und Fragen-Strecke." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminAutoMailsPage,
});

export function AdminAutoMailsPage({ initialTab = "mails" }: { initialTab?: "mails" | "quiz" } = {}) {
  const loadDashboard = useServerFn(getAutoMailDashboard);
  const saveSettings = useServerFn(saveAutoMailSettings);
  const loadQuestions = useServerFn(listQuizQuestions);
  const saveQuestion = useServerFn(saveQuizQuestion);
  const removeQuestion = useServerFn(deleteQuizQuestion);

  const [settings, setSettings] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  const [newQ, setNewQ] = useState("");
  const [newOpts, setNewOpts] = useState("");
  const [saving, setSaving] = useState(false);

  const refresh = async () => {
    const [dash, qs] = await Promise.all([loadDashboard(), loadQuestions({ data: { tenantId: null } })]);
    setSettings(dash.settings);
    setLogs(dash.logs);
    setQuestions(qs.rows);
  };

  useEffect(() => {
    refresh().catch((e) => toast.error(String(e?.message ?? e)));
  }, []);

  const handleSaveSettings = async (next: any) => {
    setSaving(true);
    try {
      await saveSettings({
        data: {
          paused: !!next.paused,
          enabled_kinds: next.enabled_kinds ?? {},
          window_start_hour: Number(next.window_start_hour ?? 8),
          window_end_hour: Number(next.window_end_hour ?? 20),
          max_per_person_per_day: Number(next.max_per_person_per_day ?? 1),
          max_per_kind: Number(next.max_per_kind ?? 2),
          max_bounce_rate_pct: Number(next.max_bounce_rate_pct ?? 5),
        },
      });
      setSettings(next);
      toast.success("Einstellungen gespeichert");
    } catch (e: any) {
      toast.error(String(e?.message ?? e));
    } finally {
      setSaving(false);
    }
  };

  const handleAddQuestion = async () => {
    const opts = newOpts.split(",").map((s) => s.trim()).filter(Boolean);
    if (newQ.trim().length < 2 || opts.length < 2) {
      toast.error("Bitte Frage und mindestens 2 Antwort-Optionen (mit Komma getrennt) eingeben.");
      return;
    }
    await saveQuestion({
      data: {
        tenant_id: null,
        question: newQ.trim(),
        options: opts,
        sort_order: questions.length + 1,
        active: true,
      },
    });
    setNewQ("");
    setNewOpts("");
    toast.success("Frage gespeichert");
    await refresh();
  };

  const kinds = Object.keys(AUTO_MAIL_KIND_LABELS) as AutoMailKind[];

  return (
    <div className="space-y-6 max-w-5xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Automatische Mails & Fragen-Strecke</h1>
            <p className="text-sm text-muted-foreground">
              Jede Erinnerungsart einzeln steuern, Spam-Schutz prüfen und Fragen der Fragen-Strecke bearbeiten.
            </p>
          </div>
          {settings && (
            <Button
              variant={settings.paused ? "default" : "destructive"}
              disabled={saving}
              onClick={() => handleSaveSettings({ ...settings, paused: !settings.paused })}
            >
              {settings.paused ? <Play className="mr-2 h-4 w-4" /> : <Pause className="mr-2 h-4 w-4" />}
              {settings.paused ? "Versand fortsetzen" : "Alles jetzt pausieren"}
            </Button>
          )}
        </div>

        <Tabs defaultValue={initialTab}>
          <TabsList>
            <TabsTrigger value="mails">Automatische Mails</TabsTrigger>
            <TabsTrigger value="quiz">Fragen-Strecke ({questions.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="mails" className="space-y-6 pt-4">
            {settings && (
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <h2 className="font-semibold text-sm">Erinnerungsarten (einzeln an/aus)</h2>
                <div className="divide-y divide-border">
                  {kinds.map((k) => {
                    const on = !!settings.enabled_kinds?.[k];
                    return (
                      <div key={k} className="flex items-center justify-between py-2.5">
                        <span className="text-sm">{AUTO_MAIL_KIND_LABELS[k]}</span>
                        <Switch
                          checked={on}
                          onCheckedChange={(checked) =>
                            handleSaveSettings({
                              ...settings,
                              enabled_kinds: { ...(settings.enabled_kinds ?? {}), [k]: checked },
                            })
                          }
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="pt-3 border-t border-border text-xs text-muted-foreground grid sm:grid-cols-3 gap-2">
                  <div>Versandfenster: {settings.window_start_hour}–{settings.window_end_hour} Uhr</div>
                  <div>Max. {settings.max_per_person_per_day}/Person/Tag, max. {settings.max_per_kind}/Art</div>
                  <div>Auto-Stopp ab {settings.max_bounce_rate_pct} % Bounce-Rate</div>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-border bg-card p-5 space-y-3">
              <h2 className="font-semibold text-sm">Verlauf (geplant, gesendet, übersprungen)</h2>
              {logs.length === 0 ? (
                <p className="text-sm text-muted-foreground">Noch keine automatischen Mails protokolliert.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border text-left text-muted-foreground">
                        <th className="py-2 pr-3">Zeit</th>
                        <th className="py-2 pr-3">Empfänger</th>
                        <th className="py-2 pr-3">Art</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Grund</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {logs.map((l) => (
                        <tr key={l.id}>
                          <td className="py-2 pr-3 whitespace-nowrap">{new Date(l.created_at).toLocaleString("de-DE")}</td>
                          <td className="py-2 pr-3">{l.recipient_email}</td>
                          <td className="py-2 pr-3">{AUTO_MAIL_KIND_LABELS[l.kind as AutoMailKind] ?? l.kind}</td>
                          <td className="py-2 pr-3 font-medium">{l.status}</td>
                          <td className="py-2 text-muted-foreground">{l.reason || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="quiz" className="space-y-4 pt-4">
            <div className="rounded-xl border border-border bg-card p-5 space-y-3">
              <h2 className="font-semibold text-sm">Standard-Fragen der Fragen-Strecke</h2>
              <div className="space-y-2">
                {questions.map((q, idx) => (
                  <div key={q.id} className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
                    <div className="space-y-1">
                      <div className="text-sm font-medium">{idx + 1}. {q.question}</div>
                      <div className="text-xs text-muted-foreground">
                        Optionen: {Array.isArray(q.options) ? q.options.join(" · ") : ""}
                      </div>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await removeQuestion({ data: { id: q.id } });
                        toast.success("Frage gelöscht");
                        await refresh();
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-border space-y-2">
                <Label className="text-xs font-medium">Neue Frage hinzufügen</Label>
                <Input value={newQ} onChange={(e) => setNewQ(e.target.value)} placeholder="z. B. Wie viele Stunden pro Woche möchten Sie arbeiten?" />
                <Input value={newOpts} onChange={(e) => setNewOpts(e.target.value)} placeholder="Optionen mit Komma trennen, z. B. Bis 10 Std., 10–20 Std., Vollzeit" />
                <Button size="sm" onClick={handleAddQuestion}>
                  <Plus className="mr-1.5 h-4 w-4" /> Frage hinzufügen
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
  );
}