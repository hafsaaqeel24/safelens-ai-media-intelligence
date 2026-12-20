import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  CloudUpload,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Filter,
  FolderOpen,
  LayoutDashboard,
  LockKeyhole,
  Menu,
  MoreHorizontal,
  Play,
  Redo2,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

type Asset = {
  id: string | number;
  name: string;
  type: "Video" | "Audio" | "Document" | "Image";
  size: string;
  updated: string;
  status: "Ready" | "Processing" | "Review";
  findings: number;
  owner: string;
  description: string;
};

type Finding = {
  id?: string;
  finding_type: string;
  matched_text: string;
  confidence: number;
  is_redacted: boolean;
};

const demoAssets: Asset[] = [
  { id: 1, name: "Q4 public-safety briefing.mp4", type: "Video", size: "842 MB", updated: "12 min ago", status: "Ready", findings: 7, owner: "Maya Chen", description: "Recorded briefing with transcript, scene markers, and privacy scan." },
  { id: 2, name: "Dispatch call 0182.wav", type: "Audio", size: "18.4 MB", updated: "34 min ago", status: "Review", findings: 3, owner: "Omar Ali", description: "Inbound audio recording with speaker separation and sensitive entities." },
  { id: 3, name: "Incident response playbook.pdf", type: "Document", size: "3.8 MB", updated: "1 hr ago", status: "Ready", findings: 2, owner: "Maya Chen", description: "Internal operations document indexed for team search." },
  { id: 4, name: "Evidence board 07.jpg", type: "Image", size: "6.2 MB", updated: "2 hrs ago", status: "Processing", findings: 0, owner: "Jon Bell", description: "Image awaiting OCR and visual privacy analysis." },
  { id: 5, name: "Partner interview — Northstar.mp4", type: "Video", size: "1.2 GB", updated: "Yesterday", status: "Ready", findings: 11, owner: "Omar Ali", description: "Partner interview with searchable transcript and named entities." },
  { id: 6, name: "Vendor security questionnaire.docx", type: "Document", size: "1.1 MB", updated: "Yesterday", status: "Ready", findings: 1, owner: "Maya Chen", description: "Completed security questionnaire with redaction suggestions." },
];

const activity = [
  ["Maya Chen", "reviewed Q4 public-safety briefing", "12 min ago", "review"],
  ["Omar Ali", "uploaded Dispatch call 0182.wav", "34 min ago", "upload"],
  ["SafeLens", "completed privacy scan on playbook.pdf", "1 hr ago", "scan"],
  ["Jon Bell", "started processing Evidence board 07.jpg", "2 hrs ago", "process"],
];

const findingRows = [
  { label: "Phone number", count: 4, color: "bg-[#f2b84b]" },
  { label: "Person name", count: 3, color: "bg-[#14b8a6]" },
  { label: "Location", count: 2, color: "bg-[#64748b]" },
];

function FileIcon({ type, className = "", size }: { type: Asset["type"]; className?: string; size?: number }) {
  const Icon = type === "Video" ? FileVideo : type === "Audio" ? FileAudio : type === "Image" ? FileImage : FileText;
  return <Icon className={className} size={size} />;
}

function StatusPill({ status }: { status: Asset["status"] }) {
  const styles = { Ready: "bg-[#e8f7f3] text-[#087f70]", Review: "bg-[#fff4dc] text-[#9b6412]", Processing: "bg-[#edf2ff] text-[#4f62b6]" };
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${styles[status]}`}><span className={`h-1.5 w-1.5 rounded-full ${status === "Ready" ? "bg-[#14b8a6]" : status === "Review" ? "bg-[#e8a326]" : "bg-[#697ee0]"}`} />{status}</span>;
}

export default function Home() {
  const initialView = window.location.pathname === "/assets" ? "Assets" : window.location.pathname === "/activity" ? "Activity" : "Overview";
  const [active, setActive] = useState(initialView);
  const [liveAssets, setLiveAssets] = useState<Asset[]>([]);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selected, setSelected] = useState<Asset | null>(null);
  const [selectedFindings, setSelectedFindings] = useState<Finding[]>([]);
  const [query, setQuery] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [redacted, setRedacted] = useState(false);
  const visibleAssets = liveAssets.length ? liveAssets : demoAssets;

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user.email ?? null);
      if (data.session?.user) void loadLiveAssets(data.session.user.id);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user.email ?? null);
      if (session?.user) void loadLiveAssets(session.user.id);
      else setLiveAssets([]);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function loadLiveAssets(ownerId: string) {
    if (!supabase) return;
    const { data, error } = await supabase.from("assets").select("*").eq("owner_id", ownerId).order("updated_at", { ascending: false });
    if (error) { toast.error(error.message); return; }
    setLiveAssets((data ?? []).map((row) => ({ id: row.id, name: row.name, type: row.file_type, size: formatBytes(row.byte_size), updated: formatRelative(row.updated_at), status: row.status, findings: row.findings, owner: "You", description: row.description ?? "Indexed SafeLens asset." })));
  }

  async function submitAuth() {
    if (!supabase) { toast.error("Add Supabase environment variables first"); return; }
    setAuthBusy(true);
    const result = authMode === "signin" ? await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword }) : await supabase.auth.signUp({ email: authEmail, password: authPassword });
    setAuthBusy(false);
    if (result.error) { toast.error(result.error.message); return; }
    setAuthOpen(false);
    toast.success(authMode === "signin" ? "Signed in to SafeLens" : "Account created — check your email if confirmation is enabled");
  }

  async function signOut() { if (supabase) await supabase.auth.signOut(); toast.success("Signed out"); }


  const filteredAssets = useMemo(() => visibleAssets.filter((asset) => asset.name.toLowerCase().includes(query.toLowerCase()) || asset.type.toLowerCase().includes(query.toLowerCase())), [visibleAssets, query]);

  useEffect(() => {
    if (!selected || !supabase) { setSelectedFindings([]); return; }
    supabase.from("privacy_findings").select("id, finding_type, matched_text, confidence, is_redacted").eq("asset_id", selected.id).order("confidence", { ascending: false }).then(({ data, error }) => {
      if (error) { toast.error(error.message); setSelectedFindings([]); return; }
      setSelectedFindings((data ?? []) as Finding[]);
    });
  }, [selected]);

  const goToAssets = () => { setActive("Assets"); setSelected(null); };
  const handleUpload = async () => {
    if (!selectedFile || !supabase) { setUploaded(true); toast.success("Sample asset added to your workspace"); setTimeout(() => setShowUpload(false), 700); return; }
    const { data: sessionData } = await supabase.auth.getSession();
    const ownerId = sessionData.session?.user.id;
    if (!ownerId) { setShowUpload(false); setAuthOpen(true); toast.info("Sign in before uploading a real asset"); return; }
    const storagePath = `${ownerId}/${crypto.randomUUID()}-${selectedFile.name}`;
    const upload = await supabase.storage.from("safelens-assets").upload(storagePath, selectedFile, { upsert: false });
    if (upload.error) { toast.error(upload.error.message); return; }
    const type = selectedFile.type.startsWith("video") ? "Video" : selectedFile.type.startsWith("audio") ? "Audio" : selectedFile.type.startsWith("image") ? "Image" : "Document";
    const insert = await supabase.from("assets").insert({ owner_id: ownerId, name: selectedFile.name, file_type: type, mime_type: selectedFile.type || "application/octet-stream", byte_size: selectedFile.size, storage_path: storagePath, status: "Processing", description: "Uploaded to SafeLens for analysis." }).select().single();
    if (insert.error) { toast.error(insert.error.message); return; }
    const audit = await supabase.from("audit_events").insert({ owner_id: ownerId, asset_id: insert.data.id, action: "upload", metadata: { name: selectedFile.name } });
    if (audit.error) toast.warning(`Asset uploaded, but audit logging failed: ${audit.error.message}`);
    const analysis = await supabase.functions.invoke("analyze-asset", { body: { assetId: insert.data.id } });
    if (analysis.error) {
      toast.error(`Analysis failed: ${analysis.error.message}`);
    } else {
      toast.success("Asset analyzed successfully");
    }
    setUploaded(true); await loadLiveAssets(ownerId); setTimeout(() => setShowUpload(false), 900);
  };

  return (
    <div className="relative min-h-screen bg-[#f7f8f7] text-[#142322]">
      <aside className={`safe-sidebar absolute left-0 top-0 z-40 flex min-h-screen w-[242px] flex-col border-r border-[#e3e8e4] bg-[#fbfcfb] px-4 py-5 transition-transform ${mobileNav ? "safe-open" : ""}`}>
        <div className="flex items-center gap-3 px-2">
          <div className="grid h-9 w-9 grid-cols-2 gap-1 rounded-[10px] bg-[#142322] p-1.5"><span className="rounded-[3px] bg-[#14b8a6]" /><span className="rounded-[3px] bg-[#dff8f3]" /><span className="rounded-[3px] bg-[#dff8f3]" /><span className="rounded-[3px] border border-[#14b8a6]" /></div>
          <div><div className="text-[17px] font-bold tracking-[-0.04em]">SafeLens</div><div className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#7a8a87]">Intelligence workspace</div></div>
        </div>
        <div className="mt-10 px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#9aa8a4]">Workspace</div>
        <nav className="mt-3 space-y-1">
          {([["Overview", LayoutDashboard], ["Assets", FolderOpen], ["Activity", Activity]] as const).map(([label, Icon]) => <button key={label as string} onClick={() => { setActive(label as string); setMobileNav(false); }} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold transition ${active === label ? "bg-[#e6f6f2] text-[#087f70]" : "text-[#61716d] hover:bg-[#f0f4f1]"}`}><Icon size={17} strokeWidth={1.8} />{label}</button>)}
        </nav>
        <div className="mt-9 px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#9aa8a4]">Controls</div>
        <nav className="mt-3 space-y-1"><button onClick={() => { setActive("Privacy"); setSelected(null); setMobileNav(false); }} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold transition ${active === "Privacy" ? "bg-[#e6f6f2] text-[#087f70]" : "text-[#61716d] hover:bg-[#f0f4f1]"}`}><LockKeyhole size={17} strokeWidth={1.8} />Privacy center</button><button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold text-[#61716d] hover:bg-[#f0f4f1]"><UserRound size={17} strokeWidth={1.8} />Team settings</button></nav>
        <div className="mt-auto rounded-xl border border-[#dce9e5] bg-[#f0faf7] p-3.5"><div className="flex items-start gap-2"><ShieldCheck className="mt-0.5 text-[#0f9b89]" size={16} /><div><div className="text-[12px] font-bold text-[#176a60]">Workspace protected</div><div className="mt-1 text-[11px] leading-4 text-[#5d827c]">Your data is encrypted at rest and in transit.</div></div></div></div>
        <div className="mt-4 flex items-center gap-3 border-t border-[#e7ece9] px-2 pt-4"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#d7e4de] text-[11px] font-bold text-[#315b52]">HA</div><div className="min-w-0"><div className="truncate text-[12px] font-bold">Hafsa Aqeel</div><div className="text-[10px] text-[#83908d]">Admin workspace</div></div><MoreHorizontal size={16} className="ml-auto text-[#98a7a2]" /></div>
      </aside>
      {mobileNav && <button aria-label="Close navigation" onClick={() => setMobileNav(false)} className="fixed inset-0 z-30 bg-[#10211f]/20 lg:hidden" />}

      <main className="lg:ml-[242px]">
        <header className="flex h-[72px] items-center justify-between border-b border-[#e5eae7] bg-[#fbfcfb] px-5 sm:px-8"><div className="flex items-center gap-3"><button className="lg:hidden" onClick={() => setMobileNav(true)}><Menu size={20} /></button><div><div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#91a09c]">Tuesday, 19 December 2026</div><h1 className="mt-1 text-[18px] font-bold tracking-[-0.03em]">{active === "Overview" ? "Good morning, Hafsa" : active === "Assets" ? "Asset library" : active === "Privacy" ? "Privacy center" : "Audit activity"}</h1></div></div><div className="flex items-center gap-2">{isSupabaseConfigured && !userEmail && <button onClick={() => setAuthOpen(true)} className="hidden rounded-lg px-3 py-2 text-[11px] font-bold text-[#087f70] sm:block">Sign in</button>}{userEmail && <button onClick={signOut} className="hidden text-[10px] font-semibold text-[#71807b] sm:block">Sign out</button>}<button className="relative rounded-lg p-2 text-[#75837f] hover:bg-[#f0f4f1]"><Bell size={18} strokeWidth={1.8} /><span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#ef8d61]" /></button><Button onClick={() => setShowUpload(true)} className="h-9 gap-2 rounded-lg bg-[#142322] px-3.5 text-[12px] font-bold text-white hover:bg-[#263c39]"><Upload size={15} />Upload asset</Button></div></header>

        <div className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 lg:px-10">
          {active === "Overview" && <>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0f9b89]"><span className="h-1.5 w-1.5 rounded-full bg-[#14b8a6]" />Workspace overview</div><p className="mt-2 max-w-xl text-[13px] leading-5 text-[#74817d]">Review your media intelligence workspace and keep sensitive information accountable.</p></div><button onClick={goToAssets} className="flex items-center gap-1 text-[12px] font-bold text-[#087f70]">View all assets <ArrowUpRight size={14} /></button></div>
            <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Total assets" value="128" trend="+12.4%" note="from last month" icon={<FolderOpen size={17} />} /><Metric label="Ready to review" value="24" trend="8 new" note="since yesterday" icon={<Clock3 size={17} />} tone="amber" /><Metric label="Privacy findings" value="47" trend="-18.2%" note="after redaction" icon={<AlertTriangle size={17} />} tone="coral" /><Metric label="Team members" value="08" trend="+2" note="this month" icon={<UserRound size={17} />} /></div>
            <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
              <section className="overflow-hidden rounded-xl border border-[#e1e8e4] bg-white"><div className="flex items-center justify-between border-b border-[#e9eeeb] px-5 py-4"><div><div className="text-[13px] font-bold">Recent assets</div><div className="mt-1 text-[11px] text-[#8a9893]">Latest files across your workspace</div></div><button onClick={goToAssets} className="text-[11px] font-bold text-[#087f70]">See library</button></div><div className="divide-y divide-[#edf0ee]">{visibleAssets.slice(0, 4).map((asset) => <AssetRow key={asset.id} asset={asset} onClick={() => setSelected(asset)} />)}</div><div className="flex items-center gap-2 border-t border-[#e9eeeb] bg-[#fcfdfc] px-5 py-3 text-[10px] text-[#86938f]"><Sparkles size={13} className="text-[#14b8a6]" /> AI processing is active across 3 assets <span className="ml-auto font-semibold text-[#5b6c67]">2 min avg. processing time</span></div></section>
              <section className="rounded-xl border border-[#e1e8e4] bg-white p-5"><div className="flex items-start justify-between"><div><div className="text-[13px] font-bold">Privacy findings</div><div className="mt-1 text-[11px] text-[#8a9893]">Across all indexed assets</div></div><button className="rounded-md p-1 text-[#9aa7a2] hover:bg-[#f1f4f2]"><MoreHorizontal size={17} /></button></div><div className="mt-7 flex items-center gap-5"><div className="relative flex h-[118px] w-[118px] items-center justify-center rounded-full" style={{ background: "conic-gradient(#14b8a6 0 42%, #f2b84b 42% 76%, #64748b 76% 100%)" }}><div className="flex h-[82px] w-[82px] flex-col items-center justify-center rounded-full bg-white"><span className="text-[25px] font-bold tracking-[-0.06em]">47</span><span className="text-[9px] font-bold uppercase tracking-wider text-[#8a9893]">findings</span></div></div><div className="space-y-3">{findingRows.map((row) => <div key={row.label} className="flex items-center gap-2 text-[11px]"><span className={`h-2 w-2 rounded-full ${row.color}`} /><span className="w-[75px] text-[#687873]">{row.label}</span><span className="font-bold">{row.count}</span></div>)}</div></div><button onClick={() => toast.info("Privacy center is ready for review") } className="mt-7 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#dfe8e4] py-2.5 text-[11px] font-bold text-[#315b52] hover:bg-[#f5faf8]">Review findings <ChevronRight size={14} /></button></section>
            </div>
            <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]"><section className="rounded-xl border border-[#e1e8e4] bg-white p-5"><div className="flex items-center justify-between"><div><div className="text-[13px] font-bold">Processing activity</div><div className="mt-1 text-[11px] text-[#8a9893]">System throughput over the last 7 days</div></div><div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#0f9b89]"><span className="h-1.5 w-1.5 rounded-full bg-[#14b8a6]" />Live</div></div><div className="mt-6 flex h-[125px] items-end gap-3 px-2">{[42, 63, 48, 81, 65, 92, 74, 88, 57, 76, 95, 69, 83, 100, 78, 90, 72, 82, 68, 94, 76, 84, 61, 88].map((height, index) => <div key={index} className="group relative flex h-full flex-1 items-end"><div className={`w-full rounded-t-[3px] transition-all group-hover:bg-[#14b8a6] ${index > 20 ? "bg-[#c7ebe4]" : "bg-[#e2f2ee]"}`} style={{ height: `${height}%` }} /></div>)}</div><div className="mt-2 flex justify-between px-2 text-[9px] font-medium text-[#a3afab]"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div></section><ActivityPanel /></div>
          </>}

          {active === "Assets" && <section className="rounded-xl border border-[#e1e8e4] bg-white"><div className="flex flex-col gap-4 border-b border-[#e9eeeb] px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div><div className="text-[14px] font-bold">All assets <span className="ml-1 rounded-full bg-[#eef3f0] px-2 py-0.5 text-[10px] text-[#71807b]">128</span></div><div className="mt-1 text-[11px] text-[#8a9893]">Search, filter, and review indexed content.</div></div><div className="flex gap-2"><div className="relative"><Search size={14} className="absolute left-3 top-2.5 text-[#94a19d]" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search assets" className="h-9 w-[190px] rounded-lg border-[#dfe7e3] pl-9 text-[12px]" /></div><Button variant="outline" className="h-9 gap-2 rounded-lg text-[11px] font-bold"><Filter size={14} />Filter</Button></div></div><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left"><thead><tr className="border-b border-[#edf0ee] text-[10px] font-bold uppercase tracking-[0.12em] text-[#98a6a1]"><th className="px-5 py-3 font-bold">Asset</th><th className="px-3 py-3 font-bold">Status</th><th className="px-3 py-3 font-bold">Privacy</th><th className="px-3 py-3 font-bold">Owner</th><th className="px-3 py-3 font-bold">Updated</th><th /></tr></thead><tbody>{filteredAssets.map((asset) => <tr key={asset.id} onClick={() => setSelected(asset)} className="cursor-pointer border-b border-[#f0f2f1] transition hover:bg-[#f7fbf9]"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#edf7f4] text-[#0f9b89]"><FileIcon type={asset.type} size={17} /></div><div><div className="text-[12px] font-bold text-[#263936]">{asset.name}</div><div className="mt-0.5 text-[10px] text-[#95a19d]">{asset.type} · {asset.size}</div></div></div></td><td className="px-3 py-4"><StatusPill status={asset.status} /></td><td className="px-3 py-4"><span className={`text-[12px] font-bold ${asset.findings ? "text-[#bd7a1c]" : "text-[#8f9d98]"}`}>{asset.findings || "—"}</span><span className="ml-1 text-[10px] text-[#a1aca8]">{asset.findings ? "findings" : "clear"}</span></td><td className="px-3 py-4 text-[11px] text-[#62726d]">{asset.owner}</td><td className="px-3 py-4 text-[11px] text-[#87948f]">{asset.updated}</td><td className="px-3 py-4"><ChevronRight size={15} className="text-[#a7b2ae]" /></td></tr>)}</tbody></table></div></section>}

          {active === "Privacy" && <section className="max-w-5xl rounded-xl border border-[#e1e8e4] bg-white"><div className="border-b border-[#e9eeeb] px-5 py-4"><div className="text-[14px] font-bold">Privacy center</div><div className="mt-1 text-[11px] text-[#8a9893]">Review privacy findings across your analyzed assets.</div></div>{liveAssets.length ? <div className="divide-y divide-[#edf0ee]">{liveAssets.filter((asset) => asset.findings > 0).map((asset) => <button key={asset.id} onClick={() => setSelected(asset)} className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-[#f7fbf9]"><div><div className="text-[12px] font-bold text-[#263936]">{asset.name}</div><div className="mt-1 text-[10px] text-[#8a9893]">{asset.findings} finding{asset.findings === 1 ? "" : "s"} · {asset.updated}</div></div><span className="rounded-full bg-[#fff4dc] px-2.5 py-1 text-[10px] font-bold text-[#9b6412]">Review</span></button>)}</div> : <div className="px-5 py-10 text-center text-[12px] text-[#82908b]">Sign in and analyze an asset to see privacy findings here.</div>}</section>}
          {active === "Activity" && <section className="max-w-4xl rounded-xl border border-[#e1e8e4] bg-white"><div className="border-b border-[#e9eeeb] px-5 py-4"><div className="text-[14px] font-bold">Audit activity</div><div className="mt-1 text-[11px] text-[#8a9893]">A transparent record of workspace actions.</div></div><div className="divide-y divide-[#edf0ee]">{activity.concat([["Hafsa Aqeel", "opened workspace overview", "Yesterday", "view"]]).map(([person, action, time, kind], index) => <div key={index} className="flex items-center gap-4 px-5 py-5"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#edf7f4] text-[#0f9b89]">{kind === "upload" ? <CloudUpload size={16} /> : kind === "scan" ? <Sparkles size={16} /> : kind === "process" ? <Clock3 size={16} /> : <Activity size={16} />}</div><div className="flex-1"><div className="text-[12px] text-[#50615b]"><span className="font-bold text-[#263936]">{person}</span> {action}</div><div className="mt-1 text-[10px] text-[#9aa6a2]">Workspace event · {kind}</div></div><div className="text-[11px] text-[#91a09b]">{time}</div></div>)}</div></section>}
        </div>
      </main>

      {selected && <div className="fixed inset-0 z-50 flex justify-end bg-[#12221f]/25" onClick={() => setSelected(null)}><div onClick={(event) => event.stopPropagation()} className="h-full w-full max-w-[520px] overflow-y-auto bg-[#fbfcfb] p-6 shadow-2xl sm:p-8"><div className="flex items-center justify-between"><div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#0f9b89]"><span className="h-1.5 w-1.5 rounded-full bg-[#14b8a6]" />Asset detail</div><button onClick={() => setSelected(null)} className="rounded-lg p-2 text-[#879590] hover:bg-[#eef3f0]"><X size={18} /></button></div><div className="mt-8 flex items-start gap-4"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#e5f6f1] text-[#0f9b89]"><FileIcon type={selected.type} size={23} /></div><div><h2 className="max-w-[350px] text-[20px] font-bold leading-6 tracking-[-0.04em]">{selected.name}</h2><div className="mt-2 flex items-center gap-2"><StatusPill status={selected.status} /><span className="text-[11px] text-[#8a9893]">{selected.size}</span></div></div></div><div className="mt-8 overflow-hidden rounded-xl border border-[#dfe8e4] bg-[#142322] p-5 text-white"><div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.15em] text-[#9db6b0]"><span>Content preview</span><span>00:42:18</span></div><div className="mt-10 flex h-20 items-end gap-1.5">{[24, 48, 31, 63, 78, 46, 83, 57, 35, 68, 88, 45, 74, 56, 92, 60, 42, 77, 51, 72, 39, 84, 64, 47].map((height, i) => <div key={i} className="flex-1 rounded-sm bg-[#2e5e57]" style={{ height: `${height}%` }} />)}</div><button className="mt-5 flex items-center gap-2 text-[11px] font-bold text-[#8ce1d4]"><Play size={14} fill="currentColor" />Play preview</button></div><div className="mt-7 grid grid-cols-3 gap-2"><InfoCell label="Owner" value={selected.owner} /><InfoCell label="Indexed" value={selected.updated} /><InfoCell label="Findings" value={`${selected.findings} detected`} /></div><div className="mt-8"><div className="flex items-center justify-between"><div><div className="text-[13px] font-bold">Privacy findings</div><div className="mt-1 text-[11px] text-[#8a9893]">Review before sharing this asset.</div></div><Badge className="bg-[#fff4dc] text-[#9b6412] hover:bg-[#fff4dc]">{redacted ? "2 remaining" : selected.findings + " detected"}</Badge></div><div className="mt-4 space-y-2">{selectedFindings.length ? selectedFindings.map((finding, i) => <div key={finding.id ?? `${finding.finding_type}-${finding.matched_text}-${i}`} className={`flex items-center justify-between rounded-lg border px-3 py-3 ${finding.is_redacted || (redacted && i === 0) ? "border-[#dff0eb] bg-[#f2faf7]" : "border-[#e9e3d6] bg-[#fffaf0]"}`}><div className="flex min-w-0 items-center gap-2 text-[11px] text-[#5c625c]"><AlertTriangle size={14} className={finding.is_redacted || (redacted && i === 0) ? "text-[#14b8a6]" : "text-[#d3942b]"} /><span className="truncate">{finding.is_redacted || (redacted && i === 0) ? `${finding.finding_type} · redacted` : `${finding.finding_type} · ${finding.matched_text}`}</span></div>{finding.is_redacted || (redacted && i === 0) ? <Check size={15} className="text-[#14b8a6]" /> : <span className="text-[10px] font-bold text-[#b17b27]">{Math.round(finding.confidence * 100)}%</span>}</div>) : <div className="rounded-lg border border-[#e5ece9] bg-[#f7fbf9] px-3 py-4 text-[11px] text-[#71807b]">Loading findings from Supabase…</div>}</div></div><div className="mt-8 flex gap-2"><Button onClick={() => { setRedacted(true); toast.success("Sensitive finding redacted"); }} className="flex-1 gap-2 bg-[#142322] text-[11px] font-bold text-white hover:bg-[#263c39]"><ShieldCheck size={14} />Redact findings</Button><Button variant="outline" onClick={() => toast.success("Secure share link copied")} className="gap-2 text-[11px] font-bold"><ArrowUpRight size={14} />Share</Button></div><div className="mt-8 rounded-lg bg-[#f1f5f3] p-3 text-[11px] leading-5 text-[#6b7d77]"><div className="flex gap-2"><CircleHelp size={14} className="mt-0.5 shrink-0 text-[#0f9b89]" />SafeLens records every review and redaction in the audit history for accountable sharing.</div></div></div></div>}
      {authOpen && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#12221f]/30 p-4"><div className="w-full max-w-[410px] rounded-2xl bg-[#fbfcfb] p-6 shadow-2xl"><div className="flex items-start justify-between"><div><div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0f9b89]">Secure workspace access</div><h2 className="mt-2 text-[21px] font-bold tracking-[-0.04em]">{authMode === "signin" ? "Sign in to SafeLens" : "Create your workspace account"}</h2></div><button onClick={() => setAuthOpen(false)} className="rounded-lg p-2 text-[#879590] hover:bg-[#eef3f0]"><X size={18} /></button></div><div className="mt-6 space-y-3"><Input type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="you@example.com" className="h-10 rounded-lg text-[12px]" /><Input type="password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder="Password" className="h-10 rounded-lg text-[12px]" /><Button disabled={authBusy} onClick={submitAuth} className="h-10 w-full rounded-lg bg-[#142322] text-[12px] font-bold text-white hover:bg-[#263c39]">{authBusy ? "Working…" : authMode === "signin" ? "Sign in" : "Create account"}</Button></div><button onClick={() => setAuthMode(authMode === "signin" ? "signup" : "signin")} className="mt-4 w-full text-center text-[11px] font-semibold text-[#087f70]">{authMode === "signin" ? "Need an account? Create one" : "Already have an account? Sign in"}</button></div></div>}
      {showUpload && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#12221f]/30 p-4"><div className="w-full max-w-[480px] rounded-2xl bg-[#fbfcfb] p-6 shadow-2xl sm:p-8"><div className="flex items-center justify-between"><div><div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0f9b89]">New asset</div><h2 className="mt-2 text-[21px] font-bold tracking-[-0.04em]">Add content to SafeLens</h2></div><button onClick={() => setShowUpload(false)} className="rounded-lg p-2 text-[#879590] hover:bg-[#eef3f0]"><X size={18} /></button></div>{uploaded ? <div className="mt-8 rounded-xl border border-[#ccebe3] bg-[#f0faf7] p-6 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#d8f5ee] text-[#0f9b89]"><Check size={22} /></div><div className="mt-4 text-[14px] font-bold text-[#176a60]">Upload queued for analysis</div><div className="mt-1 text-[11px] text-[#6b8982]">Your new asset will appear in the library when processing completes.</div></div> : <><div className="mt-7 rounded-xl border-2 border-dashed border-[#cfe1dc] bg-[#f7fbf9] px-5 py-10 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#e1f5f0] text-[#0f9b89]"><CloudUpload size={22} /></div><div className="mt-4 text-[13px] font-bold">Drop a file here or browse</div><div className="mt-1 text-[11px] text-[#8b9995]">Video, audio, image, PDF, DOCX, or TXT up to 2 GB</div><input id="asset-file" type="file" className="hidden" onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} /><label htmlFor="asset-file" className="mt-5 inline-flex h-9 cursor-pointer items-center rounded-lg border border-[#dfe7e3] px-3 text-[11px] font-bold text-[#40534d] hover:bg-white">{selectedFile ? selectedFile.name : "Choose a file"}</label><Button variant="outline" onClick={handleUpload} className="ml-2 mt-5 h-9 rounded-lg text-[11px] font-bold">{selectedFile ? "Upload asset" : "Use sample file"}</Button></div><div className="mt-4 flex items-start gap-2 text-[10px] leading-4 text-[#8a9893]"><LockKeyhole size={13} className="mt-0.5 text-[#14b8a6]" />Files are encrypted during upload. SafeLens automatically extracts content and scans for privacy findings.</div></>}</div></div>}
    </div>
  );
}

function formatBytes(bytes: number) { if (!bytes) return "0 B"; const units = ["B", "KB", "MB", "GB"]; const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1); return `${(bytes / Math.pow(1024, index)).toFixed(index ? 1 : 0)} ${units[index]}`; }
function formatRelative(date: string) { const minutes = Math.max(1, Math.round((Date.now() - new Date(date).getTime()) / 60000)); return minutes < 60 ? `${minutes} min ago` : `${Math.round(minutes / 60)} hr ago`; }
function Metric({ label, value, trend, note, icon, tone = "teal" }: { label: string; value: string; trend: string; note: string; icon: React.ReactNode; tone?: string }) { const color = tone === "amber" ? "#d3942b" : tone === "coral" ? "#df8063" : "#0f9b89"; return <div className="rounded-xl border border-[#e1e8e4] bg-white p-4"><div className="flex items-center justify-between"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#edf7f4]" style={{ color }}>{icon}</div><span className="text-[10px] font-bold" style={{ color }}>{trend}</span></div><div className="mt-4 text-[27px] font-bold tracking-[-0.06em]">{value}</div><div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#788781]"><span className="font-semibold text-[#50615b]">{label}</span><span>·</span><span>{note}</span></div></div> }
function AssetRow({ asset, onClick }: { asset: Asset; onClick: () => void }) { return <button onClick={onClick} className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-[#f7fbf9]"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#edf7f4] text-[#0f9b89]"><FileIcon type={asset.type} size={17} /></div><div className="min-w-0 flex-1"><div className="truncate text-[12px] font-bold text-[#263936]">{asset.name}</div><div className="mt-0.5 text-[10px] text-[#95a19d]">{asset.type} · {asset.size} · {asset.updated}</div></div><StatusPill status={asset.status} /><div className="hidden w-16 text-right text-[11px] font-semibold text-[#b17b27] sm:block">{asset.findings} findings</div><ChevronRight size={15} className="text-[#b0bbb7]" /></button> }
function ActivityPanel() { return <section className="rounded-xl border border-[#e1e8e4] bg-white p-5"><div className="flex items-center justify-between"><div><div className="text-[13px] font-bold">Recent activity</div><div className="mt-1 text-[11px] text-[#8a9893]">Your workspace timeline</div></div><button className="text-[11px] font-bold text-[#087f70]">View all</button></div><div className="mt-5 space-y-5">{activity.slice(0, 3).map(([person, action, time, kind], i) => <div key={i} className="flex gap-3"><div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#edf7f4] text-[#0f9b89]">{kind === "upload" ? <CloudUpload size={13} /> : kind === "scan" ? <Sparkles size={13} /> : <Activity size={13} />}{i < 2 && <span className="absolute left-1/2 top-7 h-5 w-px bg-[#e5ece9]" />}</div><div className="min-w-0"><div className="text-[11px] leading-4 text-[#63716d]"><span className="font-bold text-[#344640]">{person}</span> {action}</div><div className="mt-1 text-[10px] text-[#9ba7a3]">{time}</div></div></div>)}</div></section> }
function InfoCell({ label, value }: { label: string; value: string }) { return <div className="rounded-lg bg-[#f1f5f3] px-3 py-2.5"><div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#96a39e]">{label}</div><div className="mt-1 truncate text-[11px] font-semibold text-[#53645e]">{value}</div></div> }
