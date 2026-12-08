import { createFileRoute } from "@tanstack/react-router";
import { AdminAutoMailsPage } from "@/routes/admin.automatische-mails";

export const Route = createFileRoute("/admin/fragen-strecke")({
  head: () => ({ meta: [{ title: "Fragen-Strecke | Admin" }, { name: "description", content: "Fragen der Fragen-Strecke bearbeiten." }] }),
  component: FragenStreckePage,
});

function FragenStreckePage() {
  return <AdminAutoMailsPage initialTab="quiz" />;
}
