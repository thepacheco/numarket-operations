import { createServerFn } from "@tanstack/react-start";
import { dispatchBrief, egressFilter, getTenant, packetText, retrieve, tenants } from "@/data/keel";

function messageText(content: unknown): string {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && "text" in part && typeof part.text === "string") return part.text;
      return "";
    })
    .join("")
    .trim();
}

export const askKeel = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const data = input as { tenantId?: unknown; question?: unknown };
    const tenantId = typeof data?.tenantId === "string" ? data.tenantId : "";
    const question = typeof data?.question === "string" ? data.question.trim().slice(0, 400) : "";
    if (!tenants.some((tenant) => tenant.id === tenantId)) throw new Error("Unknown company");
    if (!question) throw new Error("Ask about this company");
    return { tenantId, question };
  })
  .handler(async ({ data }) => {
    const tenant = getTenant(data.tenantId);
    const packet = retrieve(tenant, data.question);
    const packed = packetText(tenant, packet, data.question);
    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) {
      const brief = egressFilter(tenant, dispatchBrief(packet));
      return {
        ok: false as const,
        error: "The rented model is not connected. This note was packed from the ontology only.",
        text: brief.text,
        filtered: brief.filtered,
        source: "packet" as const,
        packet,
      };
    }

    try {
      const res = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          model: "grok-4.5",
          max_tokens: 380,
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content:
                "You are the operator inside numarket Operations, a private operating map for one company. Answer ONLY from the retrieval packet. If it is not in the packet, say it was not retrieved. Never invent counts, names, or rules. Never mention any other company. Do not claim you were trained on this company — you were handed a packet. Write like a dispatcher: 2 to 5 sentences, then one concrete next action. No preamble.",
            },
            {
              role: "user",
              content: `The packet is the entire context.\n\n${packed}`,
            },
          ],
        }),
      });
      if (!res.ok) {
        const brief = egressFilter(tenant, dispatchBrief(packet));
        return {
          ok: false as const,
          error: `The model did not answer (${res.status}). The packet note is below.`,
          text: brief.text,
          filtered: brief.filtered,
          source: "packet" as const,
          packet,
        };
      }
      const body = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
      const raw = messageText(body.choices?.[0]?.message?.content);
      if (!raw) {
        return {
          ok: false as const,
          error: "The model returned an empty note.",
          text: egressFilter(tenant, dispatchBrief(packet)).text,
          filtered: false,
          source: "packet" as const,
          packet,
        };
      }
      const clean = egressFilter(tenant, raw);
      return {
        ok: true as const,
        text: clean.text,
        filtered: clean.filtered,
        source: "model" as const,
        packet,
      };
    } catch {
      const brief = egressFilter(tenant, dispatchBrief(packet));
      return {
        ok: false as const,
        error: "The model call did not complete. The packet note is below.",
        text: brief.text,
        filtered: brief.filtered,
        source: "packet" as const,
        packet,
      };
    }
  });
