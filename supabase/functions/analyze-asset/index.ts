import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const model = Deno.env.get("GEMINI_MODEL") ?? "gemini-3.5-flash-lite";

type Finding = { finding_type: string; matched_text: string; confidence: number; is_redacted: boolean };

type GeminiAnalysis = { extractedText?: string; findings?: Array<{ type: string; text: string; confidence?: number }> };

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  let stage = "request";
  try {
    const { assetId } = await request.json();
    if (!assetId) throw new Error("assetId is required");

    stage = "create-admin-client";
    const adminKey = Deno.env.get("SAFELENS_ADMIN_KEY");
    if (!adminKey) throw new Error("SAFELENS_ADMIN_KEY secret is not configured");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, adminKey);
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) console.warn("GEMINI_API_KEY is not configured; only built-in text detection can run");

    stage = "read-asset-row";
    const { data: asset, error: assetError } = await supabase.from("assets").select("*").eq("id", assetId).single();
    if (assetError || !asset) throw assetError ?? new Error("Asset not found");

    stage = "download-storage-file";
    const { data: file, error: downloadError } = await supabase.storage.from("safelens-assets").download(asset.storage_path);
    if (downloadError || !file) throw downloadError ?? new Error("File could not be downloaded");

    let extractedText = "";
    let findings: Finding[] = [];
    if (asset.mime_type.startsWith("text/") && !geminiKey) {
      extractedText = await file.text();
      findings = detectFindings(extractedText);
    } else if (geminiKey) {
      stage = "gemini-analysis";
      const result = await analyzeWithGemini(file, asset.name, asset.mime_type, geminiKey);
      extractedText = result.extractedText ?? "";
      findings = (result.findings ?? []).map((finding) => ({ finding_type: finding.type, matched_text: finding.text, confidence: finding.confidence ?? 0.9, is_redacted: false }));
      if (!findings.length) findings = detectFindings(extractedText);
    } else {
      extractedText = asset.mime_type.startsWith("text/") ? await file.text() : "";
      findings = detectFindings(extractedText);
    }

    stage = "write-findings";
    await supabase.from("privacy_findings").delete().eq("asset_id", assetId);
    if (findings.length) await supabase.from("privacy_findings").insert(findings.map((finding) => ({ ...finding, asset_id: assetId, owner_id: asset.owner_id })));
    await supabase.from("assets").update({ extracted_text: extractedText || null, findings: findings.length, status: findings.length ? "Review" : "Ready", updated_at: new Date().toISOString() }).eq("id", assetId);
    await supabase.from("audit_events").insert({ owner_id: asset.owner_id, asset_id: assetId, action: "analysis_complete", metadata: { provider: geminiKey ? "gemini" : "built-in-text-detector", findings: findings.length } });

    return new Response(JSON.stringify({ ok: true, provider: geminiKey ? "gemini" : "built-in-text-detector", findings: findings.length }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[analyze-asset] stage=${stage}`, error);
    return new Response(JSON.stringify({ error: message, stage }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});

async function analyzeWithGemini(file: Blob, displayName: string, mimeType: string, apiKey: string): Promise<GeminiAnalysis> {
  const prompt = `Analyze this uploaded asset for a media intelligence workspace. Extract the visible or spoken text. Identify privacy-sensitive findings such as person names, phone numbers, email addresses, locations, account numbers, or other personal information. Return only valid JSON with this exact shape: {"extractedText":"string","findings":[{"type":"Phone number","text":"matched value","confidence":0.95}]}`;
  const parts: Record<string, unknown>[] = [{ text: prompt }];
  if (file.size > 10 * 1024 * 1024) {
    const uploaded = await uploadToGeminiFiles(file, displayName, mimeType, apiKey);
    parts.push({ fileData: { mimeType, fileUri: uploaded } });
  } else {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    parts.push({ inlineData: { mimeType, data: btoa(binary) } });
  }
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { temperature: 0.1, responseMimeType: "application/json" } }) });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Gemini analysis failed with HTTP ${response.status}: ${body.slice(0, 500)}`);
  }
  const payload = await response.json();
  const text = payload.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("") ?? "{}";
  return JSON.parse(text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim());
}

async function uploadToGeminiFiles(file: Blob, displayName: string, mimeType: string, apiKey: string): Promise<string> {
  const start = await fetch(`https://generativelanguage.googleapis.com/upload/v1beta/files?key=${encodeURIComponent(apiKey)}`, { method: "POST", headers: { "X-Goog-Upload-Protocol": "resumable", "X-Goog-Upload-Command": "start", "X-Goog-Upload-Header-Content-Length": String(file.size), "X-Goog-Upload-Header-Content-Type": mimeType, "Content-Type": "application/json" }, body: JSON.stringify({ file: { displayName } }) });
  if (!start.ok) {
    const body = await start.text();
    throw new Error(`Gemini file upload initialization failed with HTTP ${start.status}: ${body.slice(0, 500)}`);
  }
  const uploadUrl = start.headers.get("x-goog-upload-url");
  if (!uploadUrl) throw new Error("Gemini did not return an upload URL");
  const uploaded = await fetch(uploadUrl, { method: "POST", headers: { "Content-Length": String(file.size), "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" }, body: file });
  if (!uploaded.ok) {
    const body = await uploaded.text();
    throw new Error(`Gemini file upload failed with HTTP ${uploaded.status}: ${body.slice(0, 500)}`);
  }
  const payload = await uploaded.json();
  return payload.file?.uri;
}

function detectFindings(text: string): Finding[] {
  const patterns = [
    { finding_type: "Email address", regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi },
    { finding_type: "Phone number", regex: /(?:\+?\d[\d ()-]{7,}\d)/g },
    { finding_type: "Person name", regex: /\b(?:Mr|Mrs|Ms|Dr)\.\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g },
    { finding_type: "Location", regex: /\b(?:Street|St|Road|Rd|Avenue|Ave|Boulevard|Blvd)\b[^,.\n]{0,40}/gi },
  ];
  return patterns.flatMap(({ finding_type, regex }) => [...text.matchAll(regex)].slice(0, 10).map((match) => ({ finding_type, matched_text: match[0], confidence: 0.92, is_redacted: false })));
}
