"use client";

import { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { formatDate, pickText } from "@/lib/utils";

interface DocItem {
  id: number;
  title_bn: string;
  title_en: string;
  category: string;
  visibility: string;
  original_name: string;
  file_size: number;
  created_at: string;
}

export default function MemberDocumentsPage() {
  const { lang, dict } = useLanguage();
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/documents")
      .then((r) => r.json())
      .then((d) => setDocs(d.items || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#14271e]">
          {dict.member.myDocuments}
        </h2>
        <p className="text-xs text-[#5b665f]">
          {lang === "bn"
            ? "অনুমোদিত নীতিমালা, সভার কার্যবিবরণী এবং আপনার ব্যক্তিগত ডকুমেন্টসমূহ।"
            : "Authorized policies, meeting minutes, and personal documents."}
        </p>
      </div>

      <div className="card-surface overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#5b665f]">
            {dict.common.loading}
          </div>
        ) : docs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5b665f]">
            {dict.common.noData}
          </div>
        ) : (
          <div className="divide-y divide-[#eef1ed]">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-4 px-5 py-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="h-5 w-5 shrink-0 text-[#14452f]" />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#1b241f] truncate">
                      {pickText(lang, doc.title_bn, doc.title_en)}
                    </div>
                    <div className="text-xs text-[#5b665f]">
                      {doc.category} • {formatDate(doc.created_at, lang)} •{" "}
                      {(doc.file_size / 1024).toFixed(1)} KB
                    </div>
                  </div>
                </div>
                <a
                  href={`/api/files/document/${doc.id}`}
                  className="btn-outline inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  {dict.common.download}
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
