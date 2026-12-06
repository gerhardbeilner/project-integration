import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { renderMail } from "@/lib/mail-template";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

function portalBaseFromDomain(domain: unknown): string {
  const clean = String(domain ?? "").trim().replace(/^https?:\/\//, "").replace(/\/+$/, "").replace(/^portal\./, "");
  return clean ? `https://portal.${clean}` : "https://mb-portal.de";
}

async function loadQuizContext(token: string) {
  const { data: app } = await supabaseAdmin
    .from("applications")
    .select("id, full_name, email, tenant_id, source_landing_id, target_landing_id")
    .eq("magic_token", token)
    .maybeSingle();
  if (!app) return null;
  const a = app as any;

  const landingId = a.target_landing_id || a.source_landing_id;
  let lp: any = null;
  if (landingId) {
    const { data } = await supabaseAdmin
      .from("landing_pages")
      .select("id, domain, calendly_url, quiz_end_mode, recruiter_name, recruiter_avatar_url, branding")
      .eq("id", landingId)
      .maybeSingle();
    lp = data;
  }
  let tenant: any = null;
  if (a.tenant_id) {
    const { data } = await supabaseAdmin
      .from("tenants")
      .select("id, name, domain, primary_domain, team_leader_name, team_leader_avatar_url")
      .eq("id", a.tenant_id)
      .maybeSingle();
    tenant = data;
  }

  const portalBase = portalBaseFromDomain(lp?.domain || tenant?.primary_domain || tenant?.domain);
  const qs = new URLSearchParams();
  if (a.email) qs.set("email", a.email);
  if (a.full_name) qs.set("name", a.full_name);
  const registerUrl = `${portalBase}/register${qs.toString() ? `?${qs.toString()}` : ""}`;

  return {
    app: a,
    lp,
    tenant,
    registerUrl,
    quizEndMode: (lp?.quiz_end_mode as string) || "register_only",
    calendlyUrl: (lp?.calendly_url as string) || null,
    teamLeader: {
      name: tenant?.team_leader_name || lp?.recruiter_name || "Ihr Team",
      avatarUrl: tenant?.team_leader_avatar_url || lp?.recruiter_avatar_url || null,
      companyName: tenant?.name || lp?.branding?.firmenname || "Unser Team",
    },
  };
}

const PostSchema = z.object({
  token: z.string().min(8).max(200),
  answers: z
    .array(
      z.object({
        question_id: z.string().uuid().nullable().optional(),
        question_text: z.string().min(1).max(400),
        answer_text: z.string().min(1).max(400),
      }),
    )
    .max(20),
  complete: z.boolean().optional(),
});

export const Route = createFileRoute("/api/public/quiz")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const token = (url.searchParams.get("token") ?? "").trim();
        if (!token) return json({ ok: false, error: "Token fehlt" }, 400);

        const ctx = await loadQuizContext(token);
        if (!ctx) return json({ ok: false, error: "Link ungültig" }, 404);

        let questions: any[] = [];
        if (ctx.app.tenant_id) {
          const { data } = await (supabaseAdmin as any)
            .from("quiz_questions")
            .select("id, question, options, sort_order")
            .eq("tenant_id", ctx.app.tenant_id)
            .eq("active", true)
            .order("sort_order", { ascending: true });
          questions = data ?? [];
        }
        if (questions.length === 0) {
          const { data } = await (supabaseAdmin as any)
            .from("quiz_questions")
            .select("id, question, options, sort_order")
            .is("tenant_id", null)
            .eq("active", true)
            .order("sort_order", { ascending: true });
          questions = data ?? [];
        }

        const { data: existingAnswers } = await (supabaseAdmin as any)
          .from("application_quiz_answers")
          .select("question_id, question_text, answer_text")
          .eq("application_id", ctx.app.id);

        return json({
          ok: true,
          full_name: ctx.app.full_name,
          questions,
          answers: existingAnswers ?? [],
          register_url: ctx.registerUrl,
          quiz_end_mode: ctx.quizEndMode,
          calendly_url: ctx.calendlyUrl,
          team_leader: ctx.teamLeader,
        });
      },

      POST: async ({ request }) => {
        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return json({ ok: false, error: "Ungültige Anfrage" }, 400);
        }
        const parsed = PostSchema.safeParse(raw);
        if (!parsed.success) return json({ ok: false, error: "Ungültige Antworten" }, 400);

        const ctx = await loadQuizContext(parsed.data.token);
        if (!ctx) return json({ ok: false, error: "Link ungültig" }, 404);

        if (parsed.data.answers.length > 0) {
          const rows = parsed.data.answers.map((a) => ({
            application_id: ctx.app.id,
            question_id: a.question_id ?? null,
            question_text: a.question_text,
            answer_text: a.answer_text,
          }));
          await (supabaseAdmin as any)
            .from("application_quiz_answers")
            .upsert(rows, { onConflict: "application_id,question_text" });
        }

        if (parsed.data.complete && ctx.app.email) {
          const dedupeKey = `quiz_congrats:${ctx.app.id}`;
          const { data: already } = await (supabaseAdmin as any)
            .from("auto_mail_logs")
            .select("id")
            .eq("dedupe_key", dedupeKey)
            .maybeSingle();

          if (!already && ctx.app.tenant_id) {
            const { data: ms } = await (supabaseAdmin as any)
              .from("lead_mail_settings")
              .select("resend_api_key, from_email, from_name")
              .eq("tenant_id", ctx.app.tenant_id)
              .maybeSingle();
            const apiKey = ms?.resend_api_key || process.env["RESEND_API_KEY"];
            const fromEmail = ms?.from_email;
            if (apiKey && fromEmail) {
              const subject = `Herzlichen Glückwunsch – Ihr Zugang bei ${ctx.teamLeader.companyName}`;
              const bodyText = [
                `Hallo ${ctx.app.full_name || ""},`,
                "",
                `vielen Dank für Ihre Antworten – das passt sehr gut zu uns!`,
                `Sie können sich jetzt direkt im Mitarbeiter-Portal registrieren und loslegen:`,
                ctx.registerUrl,
                "",
                `Bei Fragen schreiben Sie mir jederzeit direkt im Portal-Chat.`,
                "",
                `Viele Grüße`,
                ctx.teamLeader.name,
              ].join("\n");
              const rendered = renderMail({
                subject,
                text: bodyText,
                kind: "other",
                signature: {
                  name: ctx.teamLeader.name,
                  company: ctx.teamLeader.companyName,
                },
              });
              const res = await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${apiKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  from: ms?.from_name ? `${ms.from_name} <${fromEmail}>` : fromEmail,
                  to: [ctx.app.email],
                  subject,
                  html: rendered.html,
                  text: rendered.text,
                }),
              });
              await (supabaseAdmin as any).from("auto_mail_logs").insert({
                dedupe_key: dedupeKey,
                application_id: ctx.app.id,
                tenant_id: ctx.app.tenant_id,
                recipient_email: ctx.app.email,
                kind: "quiz_congrats",
                attempt_no: 1,
                status: res.ok ? "sent" : "failed",
                reason: res.ok ? null : `Resend HTTP ${res.status}`,
                subject,
                sent_at: res.ok ? new Date().toISOString() : null,
              });
            }
          }
        }

        return json({
          ok: true,
          register_url: ctx.registerUrl,
          quiz_end_mode: ctx.quizEndMode,
          calendly_url: ctx.calendlyUrl,
          team_leader: ctx.teamLeader,
        });
      },
    },
  },
});