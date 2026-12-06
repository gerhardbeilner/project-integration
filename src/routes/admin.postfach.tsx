import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AutoGrowTextarea } from "@/components/ui/auto-grow-textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Loader2, PenSquare, Search, RefreshCw, Reply, Send, CheckCheck, FileText } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { AttachmentPicker, AttachmentList, type PendingAttachment } from "@/components/mail/MailAttachments";
import { syncInbox, listMailThreads, getMailThread, setThreadHandled, sendPortalMail, getMailComposeContext } from "@/lib/lead-mailing.functions";
import { listMailFolders, createMailFolder, renameMailFolder, deleteMailFolder, assignThreadFolder } from "@/lib/postfach-tools.functions";
import { getMailAiSuggestion } from "@/lib/ai-chat-helper.functions";
import { PostfachFoldersBar, type MailFolder } from "@/components/mail/PostfachFoldersBar";
import { PostfachContractDialog } from "@/components/mail/PostfachContractDialog";
import { AiReplyTools, type RefineMode } from "@/components/ai/AiReplyTools";
import { ComposeMailDialog } from "@/components/mail/ComposeMailDialog";
import { MailTemplatePicker } from "@/components/mail/MailTemplatePicker";
import { CallAppointmentDialog } from "@/components/calls/CallDialogs";
import { useAuth } from "@/contexts/AuthContext";
import { CalendarPlus } from "lucide-react";
import { MAIL_BLOCK_PREFIX, normalizeMailAddress } from "@/lib/lead-mailing";
async function sendWithOverride(fn: (o: boolean) => Promise<unknown>) {
  try { return await fn(false); } catch (e: any) {
    const msg = String(e?.message ?? "");
    if (!msg.startsWith(MAIL_BLOCK_PREFIX)) throw e;
    const why = msg.slice(MAIL_BLOCK_PREFIX.length).trim();
    if (!window.confirm(`${why}\n\nSperre aufheben und trotzdem senden?`)) throw new Error("Nicht gesendet.");
    return await fn(true);
  }
}


export const Route = createFileRoute("/admin/postfach")({
  head: () => ({ meta: [
    { title: "Postfach – Admin-Portal" },
    { name: "description", content: "Alle E-Mails mit Leads, Bewerbern und Mitarbeitern lesen, beantworten und neu schreiben." },
    { property: "og:title", content: "Postfach – Admin-Portal" },
    { property: "og:description", content: "Gemeinsames Postfach für Leads, Bewerber und Mitarbeiter." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: PostfachPage,
});

type Filter = "all" | "sent" | "mail" | "contact" | "lead" | "employee" | "unread";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Alle" }, { id: "sent", label: "Gesendet" }, { id: "mail", label: "E-Mails" }, { id: "contact", label: "Kontaktanfragen" },
  { id: "lead", label: "Leads" }, { id: "employee", label: "Mitarbeiter" }, { id: "unread", label: "Ungelesen" },
];
function ago(iso: string) {
  const d = (Date.now() - new Date(iso).getTime()) / 60000;
  if (d < 1) return "gerade eben";
  if (d < 60) return `vor ${Math.round(d)} Min.`;
  if (d < 1440) return `vor ${Math.round(d / 60)} Std.`;
  if (d < 10080) return `vor ${Math.round(d / 1440)} Tg.`;
  return new Date(iso).toLocaleDateString("de-DE");
}
const KIND_LABEL: Record<string, string> = { lead: "Lead", employee: "Mitarbeiter", other: "Extern" };

function PostfachPage() {
  const listFn = useServerFn(listMailThreads);
  const threadFn = useServerFn(getMailThread);
  const handledFn = useServerFn(setThreadHandled);
  const sendFn = useServerFn(sendPortalMail);
  const [files, setFiles] = useState<PendingAttachment[]>([]);
  const { isAdmin } = useAuth();
  const [apptOpen, setApptOpen] = useState(false);
  const ctxFn = useServerFn(getMailComposeContext);
  const [senders, setSenders] = useState<{ tenant_id: string; name: string }[]>([]);
  const [pickTenant, setPickTenant] = useState("");
  useEffect(() => { ctxFn({ data: {} }).then((r: any) => setSenders(r.senders ?? [])).catch(() => {}); }, [ctxFn]);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [threads, setThreads] = useState<any[] | null>(null);
  const [selected, setSelected] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [contractOpen, setContractOpen] = useState(false);
  const [autoMoveContractFolder, setAutoMoveContractFolder] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [folders, setFolders] = useState<MailFolder[]>([]);
  const [folderByPeer, setFolderByPeer] = useState<Record<string, string>>({});
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const listFoldersFn = useServerFn(listMailFolders);
  const createFolderFn = useServerFn(createMailFolder);
  const renameFolderFn = useServerFn(renameMailFolder);
  const deleteFolderFn = useServerFn(deleteMailFolder);
  const assignFolderFn = useServerFn(assignThreadFolder);
  const mailAiFn = useServerFn(getMailAiSuggestion);

  const loadFolders = useCallback(async () => {
    try {
      const r = await listFoldersFn();
      setFolders(r.folders);
      setFolderByPeer(r.byPeer);
    } catch { /* Migration evtl. noch nicht eingespielt */ }
  }, [listFoldersFn]);
  useEffect(() => { void loadFolders(); }, [loadFolders]);
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{ error: boolean; text: string } | null>(null);
  const syncInFlight = useRef(false);
  const loadVersion = useRef(0);
  const syncFn = useServerFn(syncInbox);

  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    try {
      const r = await listFn({ data: { filter, q } });
      if (version !== loadVersion.current) return;
      setThreads(r.threads);
      setUnreadTotal(r.unreadTotal ?? 0);
    } catch (e: any) { toast.error(e?.message ?? "Laden fehlgeschlagen"); }
  }, [listFn, filter, q]);
  const latestLoad = useRef(load);
  latestLoad.current = load;
  const refreshSelected = useRef(async () => {});
  refreshSelected.current = async () => {
    if (!selected) return;
    const r = await threadFn({ data: { peer: selected.peer } });
    setMessages(r.messages);
  };
  useEffect(() => { const h = setTimeout(load, 200); return () => clearTimeout(h); }, [load]);

  const sync = useCallback(async (manual: boolean) => {
    if (syncInFlight.current) return;
    syncInFlight.current = true;
    setSyncing(true);
    try {
      const r = await syncFn();
      const notice = r.error ?? (r.stored > 0 ? `${r.stored} neue Mail${r.stored === 1 ? "" : "s"} abgerufen` : "Abruf abgeschlossen – keine neuen eingegangenen Mails.");
      setSyncNotice({ error: !!r.error, text: notice });
      if (r.error && manual) toast.error(notice);
      await latestLoad.current();
      await refreshSelected.current();
    } catch (e: any) {
      const notice = e?.message ?? "Abruf fehlgeschlagen";
      setSyncNotice({ error: true, text: notice });
      if (manual) toast.error(notice);
    } finally { syncInFlight.current = false; setSyncing(false); }
  }, [syncFn]);
  useEffect(() => {
    if (!isAdmin) return; // Abruf beim Anbieter nur für Admins; Caller sehen die abgerufenen Mails.
    sync(false);
    const h = setInterval(() => sync(false), 3 * 60 * 1000);
    return () => clearInterval(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = async (t: any) => {
    setSelected(t);
    setSubject(t.subject?.startsWith("Re:") ? t.subject : `Re: ${t.subject ?? "Ihre Nachricht"}`);
    setText("");
    setPickTenant("");
    setAutoMoveContractFolder(false);
    const r = await threadFn({ data: { peer: t.peer } });
    setMessages(r.messages);
  };

  const draftWithAi = async (opts?: { instruction?: string; snippetBody?: string; refine?: RefineMode }) => {
    if (!selected || generatingAi) return;
    setGeneratingAi(true);
    try {
      const res = await mailAiFn({
        data: {
          peer: selected.peer,
          tenantId: selected.tenant_id ?? (pickTenant || null),
          applicationId: selected.application_id ?? null,
          profileId: selected.profile_id ?? null,
          instruction: opts?.instruction,
          snippetBody: opts?.snippetBody,
          currentDraft: opts?.refine ? text : undefined,
          refine: opts?.refine,
        },
      });
      if (res.suggestion) setText(res.suggestion);
      else toast.error((res as any).error ?? "Entwurf konnte nicht erstellt werden.");
    } catch (e: any) { toast.error(e?.message ?? "Entwurf fehlgeschlagen"); }
    finally { setGeneratingAi(false); }
  };

  const send = async () => {
    if (!selected) return;
    const tenantId = selected.tenant_id ?? pickTenant;
    if (!tenantId) { toast.error("Bitte zuerst die Firma wählen, über die geantwortet wird."); return; }
    setSending(true);
    try {
      await sendWithOverride((override) => sendFn({ data: { to: selected.peer, tenantId, subject, text, profileId: selected.profile_id, applicationId: selected.application_id, override, attachments: files.map(({ name, type, data }) => ({ name, type, data })) } }));
      if (autoMoveContractFolder) {
        const contractFolder = folders.find((f) => /arbeitsvertrag/i.test(f.name));
        if (contractFolder) {
          await assignFolderFn({ data: { peer: selected.peer, folderId: contractFolder.id } }).catch(() => {});
          setFolderByPeer((m) => ({ ...m, [normalizeMailAddress(selected.peer)]: contractFolder.id }));
        }
      }
      toast.success("Antwort gesendet");
      setText("");
      setFiles([]);
      setAutoMoveContractFolder(false);
      await open(selected);
      await load();
    } catch (e: any) { toast.error(e?.message ?? "Senden fehlgeschlagen"); }
    finally { setSending(false); }
  };

  const markHandled = async (handled: boolean) => {
    if (!selected) return;
    await handledFn({ data: { peer: selected.peer, handled } });
    await load();
  };

  return (
    <div className="p-4 md:p-8 space-y-5">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-heading font-semibold tracking-tight">Postfach</h1>
          <p className="text-sm text-muted-foreground">E-Mails mit Leads, Bewerbern und Mitarbeitern an einem Ort.</p>
        </div>
        {isAdmin && <div className="flex gap-2">
          <Button variant="outline" onClick={() => sync(true)} disabled={syncing} className="rounded-full gap-2">
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} /><span>Neue Mails abrufen</span>
          </Button>
          <Button onClick={() => setComposeOpen(true)} className="rounded-full gap-2"><PenSquare className="h-4 w-4" />Neue Nachricht</Button>
        </div>}
      </div>

      {syncNotice && <p role={syncNotice.error ? "alert" : "status"} className={`text-sm break-words ${syncNotice.error ? "text-destructive" : "text-muted-foreground"}`}>{syncNotice.text}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1 rounded-full bg-muted p-1">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" onClick={() => setFilter(f.id)} className={`${filter === f.id ? "glass-tab glass-tab-active" : "glass-tab"} min-h-8 px-3 gap-1.5 inline-flex items-center`}>
              <span>{f.label}</span>{f.id === "unread" && unreadTotal > 0 && <Badge className="h-5 px-1.5">{unreadTotal}</Badge>}
            </button>
          ))}
        </div>
        <div className="relative ml-auto w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9 rounded-full" placeholder="Name oder E-Mail suchen" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <PostfachFoldersBar
        folders={folders}
        activeFolderId={activeFolderId}
        canEdit={isAdmin}
        counts={(threads ?? []).reduce<Record<string, number>>((acc, t) => {
          const fid = folderByPeer[normalizeMailAddress(t.peer)];
          if (fid) acc[fid] = (acc[fid] ?? 0) + 1;
          return acc;
        }, {})}
        onSelect={setActiveFolderId}
        onCreate={async (name) => { await createFolderFn({ data: { name } }); await loadFolders(); }}
        onRename={async (id, name) => { await renameFolderFn({ data: { id, name } }); await loadFolders(); }}
        onDelete={async (id) => { await deleteFolderFn({ data: { id } }); if (activeFolderId === id) setActiveFolderId(null); await loadFolders(); }}
      />

      <div className="grid md:grid-cols-[minmax(280px,400px)_minmax(0,1fr)] gap-4">
        <div className={`${selected ? "hidden md:block" : ""} min-w-0 rounded-3xl border border-border bg-card overflow-hidden`}>
          <div className="divide-y divide-border h-[70vh] overflow-auto">
            {threads === null && <div className="p-4"><Loader2 className="h-4 w-4 animate-spin" /></div>}
            {threads?.filter((t) => !activeFolderId || folderByPeer[normalizeMailAddress(t.peer)] === activeFolderId).length === 0 && <div className="p-4 text-sm text-muted-foreground">Keine Nachrichten.</div>}
            {threads?.filter((t) => !activeFolderId || folderByPeer[normalizeMailAddress(t.peer)] === activeFolderId).map((t) => {
              const tf = folders.find((f) => f.id === folderByPeer[normalizeMailAddress(t.peer)]);
              return (
              <button type="button" key={t.message_id ?? t.peer} onClick={() => open(t)}
                className={`block w-full min-w-0 text-left p-3.5 hover:bg-accent ${selected?.peer === t.peer ? "bg-accent" : ""}`}>
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${t.unread ? "bg-primary" : "bg-transparent"}`} />
                  <span className={`text-sm min-w-0 truncate ${t.unread ? "font-bold" : "font-medium"}`}>{t.name}</span>
                  <span className="text-[11px] text-muted-foreground whitespace-nowrap">{ago(t.last_at)}</span>
                </div>
                <div className="pl-4 space-y-0.5">
                  <div className={`text-xs truncate ${t.unread ? "font-semibold" : ""}`}>{t.subject}</div>
                  <div className="text-xs text-muted-foreground truncate flex items-center gap-1">
                    {t.last_direction === "in" ? <Reply className="h-3 w-3 shrink-0 text-primary" /> : <Send className="h-3 w-3 shrink-0" />}
                    <span className="truncate">{t.last_direction === "out" ? "Sie: " : ""}{t.preview}</span>
                  </div>
                  <div className="flex gap-1.5 pt-0.5">
                    {t.contact
                      ? <Badge variant="secondary" className="h-5 text-[10px] px-1.5 max-w-[14rem] truncate">Kontaktanfrage{t.site ? ` · ${t.site}` : ""}</Badge>
                      : <Badge variant="outline" className="h-5 text-[10px] px-1.5">E-Mail · {KIND_LABEL[t.kind] ?? ""}</Badge>}
                    {tf && (
                      <Badge variant="outline" className="h-5 text-[10px] px-1.5 gap-1">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tf.color }} />{tf.name}
                      </Badge>
                    )}
                    {t.unread > 0 && <Badge className="h-5 text-[10px] px-1.5">{t.unread} neu</Badge>}
                    {t.last_direction === "out" && t.last_opened && <Badge variant="secondary" className="h-5 text-[10px] px-1.5 gap-1"><CheckCheck className="h-3 w-3" />geöffnet</Badge>}
                  </div>
                </div>
              </button>
              );
            })}
          </div>
        </div>

        <div className={`${selected ? "" : "hidden md:block"} min-w-0 rounded-3xl border border-border bg-card p-4 md:p-5 space-y-4`}>
          {!selected && <p className="text-sm text-muted-foreground">Verlauf links auswählen oder eine neue Nachricht schreiben.</p>}
          {selected && (
            <>
              <Button variant="ghost" className="md:hidden gap-2" onClick={() => setSelected(null)}><ArrowLeft />Zurück zum Postfach</Button>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0 break-words">
                  <div className="font-semibold">{selected.name}</div>
                  <div className="text-xs text-muted-foreground break-all">{selected.peer} · {selected.contact ? `Kontaktanfrage${selected.site ? ` über ${selected.site}` : ""}` : `E-Mail · ${KIND_LABEL[selected.kind] ?? ""}`}</div>
                  {isAdmin && (selected.profile_id || selected.application_id) && (
                    <Link to="/admin/personen/$id" params={{ id: selected.profile_id ?? selected.application_id }} className="text-xs text-primary underline">Profil öffnen</Link>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {isAdmin && folders.length > 0 && (
                    <select
                      aria-label="Fach zuordnen"
                      value={folderByPeer[normalizeMailAddress(selected.peer)] ?? ""}
                      onChange={async (e) => {
                        const fid = e.target.value || null;
                        await assignFolderFn({ data: { peer: selected.peer, folderId: fid } });
                        setFolderByPeer((m) => {
                          const next = { ...m };
                          const k = normalizeMailAddress(selected.peer);
                          if (fid) next[k] = fid; else delete next[k];
                          return next;
                        });
                      }}
                      className="h-8 rounded-full border border-input bg-background px-3 text-xs"
                    >
                      <option value="">Kein Fach</option>
                      {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  )}
                  {isAdmin && (
                    <Button size="sm" variant="outline" className="rounded-full gap-1.5" onClick={() => setContractOpen(true)}>
                      <FileText className="h-4 w-4" /><span>Arbeitsvertrag erstellen</span>
                    </Button>
                  )}
                  {(selected.profile_id || selected.application_id) && (
                    <Button size="sm" className="rounded-full gap-1.5" onClick={() => setApptOpen(true)}><CalendarPlus className="h-4 w-4" /><span>Termin anlegen</span></Button>
                  )}
                  <Button size="sm" variant="outline" className="rounded-full" onClick={() => markHandled(true)}>Als erledigt markieren</Button>
                  <Button size="sm" variant="ghost" className="rounded-full" onClick={() => markHandled(false)}>Wieder offen</Button>
                </div>
              </div>
              <div className="space-y-3 max-h-[46vh] overflow-auto pr-1">
                {messages.map((m) => (
                  <div key={m.id} className={`rounded-2xl p-3 text-sm ${m.direction === "in" ? "bg-muted mr-10 rounded-tl-sm" : "bg-primary text-primary-foreground ml-10 rounded-tr-sm"}`}>
                    <div className="text-xs opacity-70 mb-1">
                      {m.direction === "in" ? (m.kind === "contact" || /^Kontaktanfrage über /.test(String(m.subject ?? "")) ? "Kontaktanfrage" : "Eingang") : "Gesendet"} · {new Date(m.created_at).toLocaleString("de-DE")} · {m.subject}
                    </div>
                    <div className="whitespace-pre-wrap break-words">{m.body_text}</div>
                    <AttachmentList items={m.attachments} />
                    {m.direction === "out" && (
                      <div className="mt-1 text-xs opacity-80" title="Geöffnet ist ein Anhaltspunkt, kein sicherer Lesebeweis.">
                        {m.bounced_at ? "Unzustellbar" : m.opened_at ? `Geöffnet ${new Date(m.opened_at).toLocaleString("de-DE")}${m.open_count > 1 ? ` (${m.open_count}×)` : ""}` : m.delivered_at ? "Zugestellt" : "Gesendet"}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="space-y-2 border-t border-border pt-3">
                <AiReplyTools
                  peerKey={normalizeMailAddress(selected.peer)}
                  canEdit={isAdmin}
                  generating={generatingAi}
                  hasDraft={Boolean(text.trim())}
                  onGenerate={(opts) => void draftWithAi(opts)}
                />
                <MailTemplatePicker tenantId={selected.tenant_id ?? (pickTenant || null)} keepSubject
                  vars={{ Vorname: String(selected.name ?? "").split(" ")[0] ?? "", Nachname: String(selected.name ?? "").split(" ").slice(1).join(" "), Firma: senders.find((x) => x.tenant_id === (selected.tenant_id ?? pickTenant))?.name ?? "" }}
                  onApply={(_s, body) => setText(body)} />
                <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
                <AutoGrowTextarea minRows={6} maxHeight="50vh" placeholder="Antwort schreiben … (Signatur wird automatisch angehängt)" value={text} onChange={(e) => setText(e.target.value)} />
                {!selected.tenant_id && (
                  <select aria-label="Firma wählen" value={pickTenant} onChange={(e) => setPickTenant(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="">Firma wählen …</option>
                    {senders.map((s) => <option key={s.tenant_id} value={s.tenant_id}>{s.name}</option>)}
                  </select>
                )}
                <AttachmentPicker value={files} onChange={setFiles} />
                <Button onClick={send} disabled={sending || !text.trim()} className="rounded-full">
                  <span>{sending ? "Wird gesendet …" : "Antwort senden"}</span>
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      <CallAppointmentDialog open={apptOpen} onOpenChange={setApptOpen} applicationId={selected?.application_id ?? null} profileId={selected?.profile_id ?? null} name={selected?.name ?? ""} />
      <ComposeMailDialog open={composeOpen} onOpenChange={setComposeOpen} onSent={load} />
      <PostfachContractDialog
        open={contractOpen}
        onOpenChange={setContractOpen}
        peer={selected?.peer ?? ""}
        tenantId={selected?.tenant_id ?? (pickTenant || null)}
        applicationId={selected?.application_id ?? null}
        profileId={selected?.profile_id ?? null}
        onAttach={(file, autoMove) => { setFiles((prev) => [...prev, file]); setAutoMoveContractFolder(autoMove); }}
      />
    </div>
  );
}
