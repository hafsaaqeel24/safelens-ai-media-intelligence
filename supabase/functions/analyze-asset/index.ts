import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { assetId } = await request.json();
    if (!assetId) throw new Error("assetId is required");

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const openAiKey = Deno.env.get("OPENAI_API_KEY");
    const { data: asset, error: assetError } = await supabase.from("assets").select("*").eq("id", assetId).single();
    if (assetError || !asset) throw assetError ?? new Error("Asset not found");

    const { data: file, error: downloadError } = await supabase.storage.from("safelens-assets").download(asset.storage_path);
    if (downloadError || !file) throw downloadError ?? new Error("File could not be downloaded");

    let extractedText = "";
    if (asset.mime_type.startsWith("text/")) extractedText = await file.text();
    if (openAiKey && (asset.mime_type.startsWith("audio/") || asset.mime_type.startsWith("video/"))) {
      const form = new FormData();
      form.append("file", new File([file], asset.name, { type: asset.mime_type }));
      form.append("model", "whisper-1");
      const response = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${openAiKey}` }, body: form });
      if (response.ok) extractedText = (await response.json()).text ?? "";
    }
    if (openAiKey && asset.mime_type.startsWith("image/")) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      const dataUrl = `data:${asset.mime_type};base64,${btoa(binary)}`;
      const response = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${openAiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: "gpt-4o-mini", messages: [{ role: "user", content: [{ type: "text", text: "Extract all visible text and sensitive personal information from this image. Return only the extracted text." }, { type: "image_url", image_url: { url: dataUrl } }] }], max_tokens: 1200 }) });
      if (response.ok) extractedText = (await response.json()).choices?.[0]?.message?.content ?? "";
    }

    const findings = detectFindings(extractedText);
    await supabase.from("privacy_findings").delete().eq("asset_id", assetId);
    if (findings.length) await supabase.from("privacy_findings").insert(findings.map((finding) => ({ ...finding, asset_id: assetId, owner_id: asset.owner_id })));
    await supabase.from("assets").update({ extracted_text: extractedText || null, findings: findings.length, status: findings.length ? "Review" : "Ready", updated_at: new Date().toISOString() }).eq("id", assetId);
    await supabase.from("audit_events").insert({ owner_id: asset.owner_id, asset_id: assetId, action: "analysis_complete", metadata: { findings: findings.length } });

    return new Response(JSON.stringify({ ok: true, findings: findings.length }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Analysis failed" }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});

function detectFindings(text: string) {
  const patterns = [
    { finding_type: "Email address", regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi },
    { finding_type: "Phone number", regex: /(?:\+?\d[\d ()-]{7,}\d)/g },
    { finding_type: "Person name", regex: /\b(?:Mr|Mrs|Ms|Dr)\.\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g },
    { finding_type: "Location", regex: /\b(?:Street|St|Road|Rd|Avenue|Ave|Boulevard|Blvd)\b[^,.\n]{0,40}/gi },
  ];
  return patterns.flatMap(({ finding_type, regex }) => [...text.matchAll(regex)].slice(0, 10).map((match) => ({ finding_type, matched_text: match[0], confidence: 0.92, is_redacted: false })));
}
