"use client";

import { useState, useEffect, useCallback } from "react";
import { Download, FileText, Upload } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { formatDate, pickText } from "@/lib/utils";

interface DocRow {
  id: number;
  title_bn: string;
  title_en: string;
  category: string;
  visibility: string;
  original_name: string;
  file_size: number;
  created_at: string;
}

export default function AdminDocumentsPage() {
  const { lang, dict } = useLanguage();
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [titleBn, setTitleBn] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [category, setCategory] = useState("policy");
  const [visibility, setVisibility] = useState("members");
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/documents");
    const data = await res.json();
    setDocs(data.items || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("titleBn", titleBn || file.name);
    fd.append("titleEn", titleEn || file.name);
    fd.append("category", category);
    fd.append("visibility", visibility);

    const res = await fetch("/api/documents", { method: "POST", body: fd });
    const data = await res.json();
    setUploading(false);
    if (res.ok) {
      setMsg(dict.common.success);
      setTitleBn("");
      setTitleEn("");
      setFile(null);
      await load();
    } else {
      setMsg(data.error || dict.common.error);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#14271e]">{dict.admin.documents}</h2>

      <form onSubmit={handleUpload} className="card-surface p-5 space-y-4">
        <h3 className="text-sm font-bold text-[#14271e]">{dict.admin.uploadDoc}</h3>
        {msg && (
          <div className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {msg}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            required
            placeholder="শিরোনাম (বাংলা) *"
            value={titleBn}
            onChange={(e) => setTitleBn(e.target.value)}
            className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Title (English) *"
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
          >
            <option value="policy">Policy</option>
            <option value="notice">Notice</option>
            <option value="minutes">Meeting Minutes</option>
            <option value="financial">Financial Statement</option>
            <option value="report">Report</option>
            <option value="certificate">Certificate</option>
            <option value="other">Other</option>
          </select>
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
            className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
          >
            <option value="public">Public</option>
            <option value="members">Members Only</option>
            <option value="committee">Committee Only</option>
            <option value="admin">Admin Only</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            required
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="text-xs"
          />
          <button
            type="submit"
            disabled={uploading || !file}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? dict.common.loading : dict.admin.uploadDoc}
          </button>
        </div>
      </form>

      <div className="card-surface divide-y divide-[#eef1ed]">
        {docs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5b665f]">{dict.common.noData}</div>
        ) : (
          docs.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="h-5 w-5 shrink-0 text-[#14452f]" />
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">
                    {pickText(lang, d.title_bn, d.title_en)}
                  </div>
                  <div className="text-xs text-[#5b665f]">
                    {d.category} • <span className="uppercase">{d.visibility}</span> •{" "}
                    {formatDate(d.created_at, lang)} • {(d.file_size / 1024).toFixed(1)} KB
                  </div>
                </div>
              </div>
              <a
                href={`/api/files/document/${d.id}`}
                className="btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                {dict.common.download}
              </a>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
