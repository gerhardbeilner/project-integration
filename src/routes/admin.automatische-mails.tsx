import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { AUTO_MAIL_KIND_LABELS, type AutoMailKind } from "@/lib/auto-mail-guard";
import {
  deleteQuizQuestion,
  getAutoMailDashboard,
  listQuizQuestions,
  saveAutoMailSettings,
  saveQuizQuestion,
} from "@/lib/quiz-and-auto-mails.functions";
import { Trash2, Plus, Pause, Play, Eye, Mail, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { reminderTexts, type PortalReminderKind } from "@/lib/portal-reminders";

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

const PORTAL_REMINDERS: { kind: PortalReminderKind; label: string; when: string }[] = [
  { kind: "not_logged_in_2h", label: "Noch nicht eingeloggt", when: "2 Std., 24 Std. und 3 Tage nach der Bewerbung" },
  { kind: "onboarding_open_24h", label: "Vertrag / Ausweis offen", when: "24 Std. und 3 Tage nach dem ersten Login" },
  { kind: "no_booking_after_activation_24h", label: "Freigeschaltet, aber noch kein Auftrag", when: "24 Std. und 3 Tage nach der Freischaltung" },
  { kind: "inactive_7d", label: "Länger nicht aktiv", when: "7 Tage ohne Auftrag" },
];

export function AdminAutoMailsPage({ initialTab = "mails" }: { initialTab?: "mails" | "quiz" } = {}) {
  const [preview, setPreview] = useState<PortalReminderKind | null>(null);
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
            <h1 className="text-2xl font-bold">{initialTab === "quiz" ? "Fragen-Strecke" : "Automatische Nachrichten"}</h1>
            <p className="text-sm text-muted-foreground">
              {initialTab === "quiz" ? "Fragen, die Bewerber in der Fragen-Strecke beantworten." : "Welche Mails und SMS automatisch rausgehen, wann, und wie sie aussehen."}
            </p>
          </div>
          {settings && initialTab === "mails" && (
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

          <TabsContent value="mails" className="space-y-6 pt-4">
            <div className="rounded-xl border border-border bg-card p-5 space-y-3">
              <h2 className="font-semibold text-sm">Portal-Erinnerungen (Mail + SMS)</h2>
              <p className="text-xs text-muted-foreground">Laufen automatisch, Erinnerungen nur zwischen 8 und 21 Uhr. Eingangsbestätigung und Freischaltungs-Nachricht gehen sofort raus.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {PORTAL_REMINDERS.map((r) => (
                  <div key={r.kind} className="rounded-lg border border-border p-3 space-y-2">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{r.label}</p>
                        <p className="text-xs text-muted-foreground">{r.when}</p>
                      </div>
                      <Badge className={settings?.paused ? "bg-muted text-muted-foreground" : "bg-emerald-600 text-white"}>{settings?.paused ? "Pausiert" : "Aktiv"}</Badge>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Mail className="h-3.5 w-3.5" /> Mail <MessageSquare className="h-3.5 w-3.5 ml-2" /> SMS
                      <Button size="sm" variant="outline" className="ml-auto h-7" onClick={() => setPreview(r.kind)}><Eye className="h-3.5 w-3.5 mr-1" />Vorlage ansehen</Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {settings && (
              <details className="rounded-xl border border-border bg-card p-5">
                <summary className="cursor-pointer font-semibold text-sm">Calendly-Erinnerungen (derzeit nicht genutzt)</summary>
                <div className="divide-y divide-border mt-3">
                  {kinds.map((k) => {
                    const on = !!settings.enabled_kinds?.[k];
                    return (
                      <div key={k} className="flex items-center justify-between gap-3 py-2.5">
                        <span className="text-sm">{AUTO_MAIL_KIND_LABELS[k]}</span>
                        <span className="flex items-center gap-2 shrink-0">
                          <Badge className={on ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground"}>{on ? "Aktiv" : "Aus"}</Badge>
                          <Switch
                            checked={on}
                            aria-label={AUTO_MAIL_KIND_LABELS[k]}
                            onCheckedChange={(checked) =>
                              handleSaveSettings({
                                ...settings,
                                enabled_kinds: { ...(settings.enabled_kinds ?? {}), [k]: checked },
                              })
                            }
                          />
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="pt-3 border-t border-border text-xs text-muted-foreground grid sm:grid-cols-3 gap-2">
                  <div>Versandfenster: {settings.window_start_hour}–{settings.window_end_hour} Uhr</div>
                  <div>Max. {settings.max_per_person_per_day}/Person/Tag, max. {settings.max_per_kind}/Art</div>
                  <div>Auto-Stopp ab {settings.max_bounce_rate_pct} % Bounce-Rate</div>
                </div>
              </details>
            )}

            <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>Vorlage</DialogTitle></DialogHeader>
                {preview && (() => {
                  const t = reminderTexts(preview, { company: "Ihre Firma", loginUrl: "https://portal…/login", firstName: "Max" });
                  return (
                    <div className="space-y-4 text-sm">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground">E-MAIL · Betreff: {t.subject}</p>
                        <p className="whitespace-pre-line rounded-lg bg-muted p-3">{t.mail}</p>
                        <p className="text-xs text-muted-foreground">Knopf: „{t.button}“</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground">SMS</p>
                        <p className="rounded-lg bg-muted p-3">{t.sms}</p>
                      </div>
                    </div>
                  );
                })()}
              </DialogContent>
            </Dialog>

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