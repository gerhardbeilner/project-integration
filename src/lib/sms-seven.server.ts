/**
 * SMS-Versand über seven.io mit dem Firmennamen als Absender.
 * Schlüssel: SEVEN_API_KEY (Server-Umgebung). Jede SMS landet in sms_outbound.
 */
import { normalizePhone, toSenderId } from "./portal-reminders";

export interface CompanySmsInput {
  tenantId: string | null;
  userId?: string | null;
  applicationId?: string | null;
  phone: string | null | undefined;
  text: string;
  kind: string;
}

export type CompanySmsResult = { status: "sent" | "failed" | "skipped"; reason?: string };

export async function sendCompanySms(sb: any, input: CompanySmsInput): Promise<CompanySmsResult> {
  const to = normalizePhone(input.phone);
  if (!to) return { status: "skipped", reason: "no_valid_phone" };
  if (!input.tenantId) return { status: "skipped", reason: "no_tenant" };

  const { data: tenant } = await sb
    .from("tenants")
    .select("name, sms_enabled, sms_sender_name")
    .eq("id", input.tenantId)
    .maybeSingle();
  if (!tenant?.sms_enabled) return { status: "skipped", reason: "sms_disabled" };

  const { data: optout } = await sb.from("sms_optout").select("phone").eq("phone", to).maybeSingle();
  const sender = toSenderId(tenant.sms_sender_name || tenant.name);
  const log = async (status: CompanySmsResult["status"], provider_response: string | null) => {
    try {
      await sb.from("sms_outbound").insert({
        tenant_id: input.tenantId, user_id: input.userId ?? null, application_id: input.applicationId ?? null,
        to_number: to, sender, body: input.text, kind: input.kind, status, provider_response,
      });
    } catch (e) { console.warn("[sms] log failed", e); }
  };
  if (optout) { await log("skipped", "opted_out"); return { status: "skipped", reason: "opted_out" }; }

  const apiKey = (process.env["SEVEN_API_KEY"] ?? "").trim();
  if (!apiKey) { await log("skipped", "SEVEN_API_KEY missing"); return { status: "skipped", reason: "api_key_missing" }; }

  try {
    const res = await fetch("https://gateway.seven.io/api/sms", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "X-Api-Key": apiKey },
      body: JSON.stringify({ to, from: sender, text: input.text }),
    });
    const body = await res.text();
    // seven.io antwortet mit success "100" bei Erfolg.
    let ok = res.ok;
    try { const j = JSON.parse(body); ok = ok && String(j?.success) === "100"; } catch { ok = ok && body.trim() === "100"; }
    await log(ok ? "sent" : "failed", `${res.status} ${body.slice(0, 400)}`);
    return ok ? { status: "sent" } : { status: "failed", reason: `seven_${res.status}` };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await log("failed", msg.slice(0, 400));
    return { status: "failed", reason: "network" };
  }
}
