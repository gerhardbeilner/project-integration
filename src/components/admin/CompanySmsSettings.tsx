import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { toSenderId } from "@/lib/portal-reminders";

interface TenantSms { id: string; name: string; sms_enabled: boolean | null; sms_sender_name: string | null }
interface Outbound { id: string; to_number: string; sender: string; body: string; kind: string; status: string; created_at: string }

const KIND_LABEL: Record<string, string> = {
  portal_access: "Zugangsdaten",
  application_received: "Eingangsbestätigung",
  activated: "Freischaltung",
};

/** SMS-Versand pro Firma (seven.io): an/aus, Absendername, letzte gesendete SMS. */
export function CompanySmsSettings() {
  const [tenants, setTenants] = useState<TenantSms[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [log, setLog] = useState<Outbound[]>([]);
  const [missing, setMissing] = useState(false);

  const load = async () => {
    const { data, error } = await (supabase as any)
      .from("tenants").select("id, name, sms_enabled, sms_sender_name").is("archived_at", null).order("name");
    if (error) { setMissing(true); return; }
    setTenants(data ?? []);
    setDrafts(Object.fromEntries((data ?? []).map((t: TenantSms) => [t.id, t.sms_sender_name ?? ""])));
    const { data: out } = await (supabase as any)
      .from("sms_outbound").select("id, to_number, sender, body, kind, status, created_at")
      .order("created_at", { ascending: false }).limit(30);
    setLog(out ?? []);
  };
  useEffect(() => { void load(); }, []);

  const save = async (t: TenantSms, patch: Partial<TenantSms>) => {
    const { error } = await (supabase as any).from("tenants").update(patch).eq("id", t.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Gespeichert");
    void load();
  };

  if (missing) {
    return <Card className="p-4 text-sm text-muted-foreground">SMS-Versand ist noch nicht eingerichtet (Datenbank-Update ausstehend).</Card>;
  }

  return (
    <Card className="p-4 space-y-4">
      <div>
        <h2 className="font-heading font-semibold text-foreground">SMS an Bewerber & Mitarbeiter</h2>
        <p className="text-xs text-muted-foreground">Versand über seven.io. Absender ist immer der Firmenname (max. 11 Zeichen, nur Buchstaben und Ziffern).</p>
      </div>
      <div className="space-y-2">
        {tenants.map((t) => (
          <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_14rem_auto_auto] items-center gap-2 rounded-md border border-border p-2">
            <span className="min-w-0 truncate text-sm font-medium">{t.name}</span>
            <Input
              className="h-8 col-span-2 sm:col-span-1"
              placeholder={toSenderId(t.name)}
              maxLength={11}
              value={drafts[t.id] ?? ""}
              onChange={(e) => setDrafts((d) => ({ ...d, [t.id]: e.target.value }))}
              aria-label={`Absendername ${t.name}`}
            />
            <Button size="sm" variant="outline" className="h-8" onClick={() => save(t, { sms_sender_name: (drafts[t.id] ?? "").trim() || null })}>Speichern</Button>
            <Switch checked={!!t.sms_enabled} onCheckedChange={(v) => save(t, { sms_enabled: v })} aria-label={`SMS für ${t.name}`} />
          </div>
        ))}
      </div>
      <div>
        <h3 className="text-sm font-semibold mb-2">Zuletzt gesendet</h3>
        {log.length === 0 ? (
          <p className="text-xs text-muted-foreground">Noch keine SMS.</p>
        ) : (
          <div className="space-y-1 text-xs">
            {log.map((m) => (
              <div key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-b border-border/60 py-1">
                <span className="min-w-0 truncate">
                  <strong>{KIND_LABEL[m.kind] ?? "Erinnerung"}</strong> · {m.sender} → {m.to_number} · {m.body}
                </span>
                <span className={m.status === "sent" ? "text-primary" : "text-muted-foreground"}>
                  {m.status === "sent" ? "gesendet" : m.status === "failed" ? "fehlgeschlagen" : "übersprungen"} · {new Date(m.created_at).toLocaleString("de-DE")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
