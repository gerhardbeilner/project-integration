import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getAdminTodos, regenerateUnsignedContract, type AdminTodoItem } from "@/lib/admin-todo.functions";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, Building2, CheckCircle2, ExternalLink, RefreshCw, UserCheck } from "lucide-react";

export const Route = createFileRoute("/admin/todo")({
  head: () => ({
    meta: [
      { title: "To-Do & Vollständigkeit · Admin" },
      { name: "description", content: "Fehlende Firmendaten, blockierte Verträge und Abweichungen auf einen Blick." },
      { property: "og:title", content: "To-Do & Vollständigkeit · Admin" },
      { property: "og:description", content: "Fehlende Firmendaten, blockierte Verträge und Abweichungen auf einen Blick." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminTodoPage,
});

function AdminTodoPage() {
  const fetchTodos = useServerFn(getAdminTodos);
  const regenContract = useServerFn(regenerateUnsignedContract);
  const { toast } = useToast();
  const [items, setItems] = useState<AdminTodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchTodos();
      setItems(res.items ?? []);
    } catch (e: any) {
      toast({ title: "Laden fehlgeschlagen", description: e?.message ?? "Unbekannter Fehler", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [fetchTodos, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRegenerate = async (item: AdminTodoItem) => {
    if (!item.userId) return;
    setBusyId(item.id);
    try {
      await regenContract({ data: { userId: item.userId } });
      toast({ title: "Vertrag erneuert", description: "Die aktuelle Vorlage wird jetzt verwendet." });
      await load();
    } catch (e: any) {
      toast({ title: "Fehler", description: e?.message ?? "Konnte nicht erneuert werden.", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const tenantItems = items.filter((i) => i.scope === "tenant");
  const employeeItems = items.filter((i) => i.scope === "employee");

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold">To-Do & Vollständigkeit</h1>
          <p className="text-sm text-muted-foreground">
            Prüft fehlende Firmendaten, Arbeitgeber-Unterschriften, Handelsregister und blockierte Verträge.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Aktualisieren
        </Button>
      </div>

      {!loading && items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
            <p className="font-semibold text-foreground">Alles vollständig</p>
            <p className="text-sm text-muted-foreground">
              Keine fehlenden Firmendaten und keine blockierten Mitarbeiter-Verträge.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">
                Firmen ({tenantItems.length})
              </h2>
            </div>
            {tenantItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">Alle Firmen sind vollständig gepflegt.</p>
            ) : (
              <div className="space-y-2">
                {tenantItems.map((item) => (
                  <Card key={item.id}>
                    <CardContent className="py-3.5 px-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant={item.severity === "block" ? "destructive" : "secondary"}>
                            {item.severity === "block" ? "Blockiert Vertrag" : "Hinweis"}
                          </Badge>
                          <span className="font-medium text-sm text-foreground">{item.title}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{item.detail}</p>
                      </div>
                      <Button asChild size="sm" variant="outline">
                        <Link to={item.href as any}>
                          Beheben <ExternalLink className="h-3.5 w-3.5 ml-1.5" />
                        </Link>
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-muted-foreground" />
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">
                Mitarbeiter-Verträge ({employeeItems.length})
              </h2>
            </div>
            {employeeItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">Kein Mitarbeiter-Vertrag ist blockiert.</p>
            ) : (
              <div className="space-y-2">
                {employeeItems.map((item) => (
                  <Card key={item.id}>
                    <CardContent className="py-3.5 px-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                          <span className="font-medium text-sm text-foreground">{item.title}</span>
                          {item.tenantName && <Badge variant="outline">{item.tenantName}</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground">{item.detail}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.canRegenerateContract && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busyId === item.id}
                            onClick={() => handleRegenerate(item)}
                          >
                            Vertrag neu erzeugen
                          </Button>
                        )}
                        <Button asChild size="sm" variant="outline">
                          <Link to={item.href as any}>
                            Profil <ExternalLink className="h-3.5 w-3.5 ml-1.5" />
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}