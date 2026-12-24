"use client";

import { useState, useEffect, useCallback } from "react";
import { Check, Download, Plus, Search, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { Spinner } from "@/components/Spinner";
import { MemberDepositModal } from "@/components/MemberDepositModal";
import { formatDate, pickText } from "@/lib/utils";

interface MemberRow {
  id: number;
  user_id: number | null;
  role: string | null;
  user_status: string | null;
  membership_id: string;
  employee_id: string | null;
  full_name_bn: string;
  full_name_en: string;
  designation_bn: string | null;
  designation_en: string | null;
  department_name_bn: string | null;
  department_name_en: string | null;
  phone: string;
  email: string | null;
  joining_date: string;
  membership_category: string;
  status: string;
  photo_url: string | null;
}

interface JoinApp {
  id: number;
  app_code: string;
  full_name_bn: string;
  full_name_en: string;
  designation: string;
  phone: string;
  email: string;
  status: string;
  created_at: string;
}

interface Dept {
  id: number;
  name_bn: string;
  name_en: string;
}

export default function AdminMembersPage() {
  const { lang, dict } = useLanguage();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [depts, setDepts] = useState<Dept[]>([]);
  const [apps, setApps] = useState<JoinApp[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [tab, setTab] = useState<"members" | "applications">("members");
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selectedDepositMemberId, setSelectedDepositMemberId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullNameBn: "",
    fullNameEn: "",
    employeeId: "",
    designationBn: "",
    designationEn: "",
    departmentId: "",
    phone: "",
    email: "",
    joiningDate: new Date().toISOString().slice(0, 10),
    membershipCategory: "regular",
    status: "active",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ q, status });
      const [mRes, aRes] = await Promise.all([
        fetch(`/api/members?${qs.toString()}`),
        fetch("/api/membership-applications"),
      ]);
      const mData = await mRes.json();
      const aData = await aRes.json();
      setMembers(mData.items || []);
      setDepts(mData.departments || []);
      setApps(aData.items || []);
    } finally {
      setLoading(false);
    }
  }, [q, status]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          departmentId: form.departmentId ? Number(form.departmentId) : null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(`${dict.common.success}: ${data.membershipId}`);
        setShowAdd(false);
        setForm({
          fullNameBn: "",
          fullNameEn: "",
          employeeId: "",
          designationBn: "",
          designationEn: "",
          departmentId: "",
          phone: "",
          email: "",
          joiningDate: new Date().toISOString().slice(0, 10),
          membershipCategory: "regular",
          status: "active",
        });
        await loadData();
      } else {
        setFeedback(data.error || dict.common.error);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAppDecision = async (id: number, decision: "approved" | "rejected") => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/membership-applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: decision }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(
          decision === "approved"
            ? `${dict.common.success} (${data.createdMember?.membershipId || ""})`
            : dict.common.success
        );
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleRoleChange = async (memberId: number, newRole: string) => {
    setFeedback(null);
    const res = await fetch(`/api/members/${memberId}/role`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(
        lang === "bn"
          ? `ভূমিকা সফলভাবে পরিবর্তন করা হয়েছে: ${newRole}`
          : `Role updated successfully to ${newRole}`
      );
      await loadData();
    } else {
      setFeedback(data.error || dict.common.error);
    }
  };

  const handleApproval = async (memberId: number, decision: "approve" | "reject") => {
    setBusyId(memberId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/members/${memberId}/approval`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(
          decision === "approve"
            ? lang === "bn"
              ? "সদস্য অনুমোদিত হয়েছে! এখন তিনি লগইন করতে পারবেন।"
              : "Member approved! They can now sign in."
            : lang === "bn"
            ? "নিবন্ধন বাতিল করা হয়েছে।"
            : "Registration rejected."
        );
        await loadData();
      } else {
        setFeedback(data.error || dict.common.error);
      }
    } finally {
      setBusyId(null);
    }
  };

  const pendingAppsCount = apps.filter((a) => a.status === "submitted" || a.status === "under_review").length;
  const pendingUsersCount = members.filter((m) => m.user_status === "pending").length;

  return (
    <div className="space-y-5">
      {selectedDepositMemberId !== null && (
        <MemberDepositModal
          memberId={selectedDepositMemberId}
          lang={lang}
          onClose={() => setSelectedDepositMemberId(null)}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-[#dfe4de] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setTab("members")}
            className={`rounded px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === "members" ? "bg-[#14452f] text-white" : "text-[#37423c]"
            }`}
          >
            {dict.admin.members} ({members.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("applications")}
            className={`rounded px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === "applications" ? "bg-[#14452f] text-white" : "text-[#37423c]"
            }`}
          >
            {dict.admin.applications} ({pendingAppsCount})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/api/members/export"
            className="btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            {dict.common.exportCsv}
          </a>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {dict.admin.addMember}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {feedback}
        </div>
      )}

      {pendingUsersCount > 0 && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          {lang === "bn"
            ? `${pendingUsersCount} জন নতুন নিবন্ধিত সদস্য অ্যাডমিন অনুমোদনের অপেক্ষায় আছেন। নিচে "অনুমোদন" বাটনে ক্লিক করুন।`
            : `${pendingUsersCount} newly registered member(s) are waiting for admin approval below.`}
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleAddMember} className="card-surface p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#14271e]">
            {dict.admin.addMember}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input
              required
              placeholder={lang === "bn" ? "নাম (বাংলা) *" : "Full Name (Bangla) *"}
              value={form.fullNameBn}
              onChange={(e) => setForm({ ...form, fullNameBn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder={lang === "bn" ? "নাম (ইংরেজি) *" : "Full Name (English) *"}
              value={form.fullNameEn}
              onChange={(e) => setForm({ ...form, fullNameEn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder={dict.common.phone + " *"}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder={dict.common.email}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              placeholder={lang === "bn" ? "কর্মচারী আইডি" : "Employee ID"}
              value={form.employeeId}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <select
              value={form.departmentId}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              className="rounded-md border border-[#dfe4de] bg-white px-3 py-2 text-sm"
            >
              <option value="">{lang === "bn" ? "বিভাগ নির্বাচন করুন" : "Select Department"}</option>
              {depts.map((d) => (
                <option key={d.id} value={d.id}>
                  {pickText(lang, d.name_bn, d.name_en)}
                </option>
              ))}
            </select>
            <input
              placeholder={lang === "bn" ? "পদবি (বাংলা)" : "Designation (Bangla)"}
              value={form.designationBn}
              onChange={(e) => setForm({ ...form, designationBn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              placeholder={lang === "bn" ? "পদবি (ইংরেজি)" : "Designation (English)"}
              value={form.designationEn}
              onChange={(e) => setForm({ ...form, designationEn: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
            <input
              type="date"
              required
              value={form.joiningDate}
              onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
              className="rounded-md border border-[#dfe4de] px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving && <Spinner className="h-3.5 w-3.5" />}
              {saving ? dict.common.loading : dict.common.save}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowAdd(false)}
              className="btn-outline px-4 py-2 text-xs cursor-pointer"
            >
              {dict.common.cancel}
            </button>
          </div>
        </form>
      )}

      {tab === "members" ? (
        <div className="card-surface overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#dfe4de] p-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b766f]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={dict.common.search}
                className="w-full rounded-md border border-[#dfe4de] bg-[#f7f8f6] py-1.5 pl-9 pr-3 text-sm"
              />
            </div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-md border border-[#dfe4de] bg-white px-3 py-1.5 text-xs font-medium"
            >
              <option value="all">{dict.common.all}</option>
              <option value="active">{dict.status.active}</option>
              <option value="inactive">{dict.status.inactive}</option>
              <option value="suspended">{dict.status.suspended}</option>
              <option value="retired">{dict.status.retired}</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#f7f8f6] text-xs font-semibold text-[#5b665f]">
                <tr>
                  <th className="px-4 py-3">{dict.member.membershipId}</th>
                  <th className="px-4 py-3">{lang === "bn" ? "নাম ও পদবি" : "Name & Designation"}</th>
                  <th className="px-4 py-3">{dict.member.department}</th>
                  <th className="px-4 py-3">{dict.common.phone}</th>
                  <th className="px-4 py-3">{dict.member.joiningDate}</th>
                  <th className="px-4 py-3">{lang === "bn" ? "ভূমিকা (Role)" : "Role"}</th>
                  <th className="px-4 py-3">{dict.common.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1ed]">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#5b665f]">
                      {dict.common.loading}
                    </td>
                  </tr>
                ) : (
                  members.map((m) => (
                    <tr key={m.id} className="hover:bg-[#fafbf9]">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1b365d]">
                        {m.membership_id}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedDepositMemberId(m.id)}
                          className="flex items-center gap-3 text-left hover:text-[#14452f] cursor-pointer"
                        >
                          {m.photo_url ? (
                            <img
                              src={m.photo_url}
                              alt={pickText(lang, m.full_name_bn, m.full_name_en)}
                              className="h-9 w-9 rounded-full border border-[#dfe4de] object-cover shrink-0"
                            />
                          ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eaf2ed] text-xs font-bold text-[#14452f] shrink-0">
                              {(m.full_name_en || m.full_name_bn || "S").slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-semibold text-[#1b241f] underline-offset-2 hover:underline">
                              {pickText(lang, m.full_name_bn, m.full_name_en)}
                            </div>
                            <div className="text-xs text-[#5b665f]">
                              {pickText(lang, m.designation_bn, m.designation_en)}
                            </div>
                          </div>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4e5a53]">
                        {pickText(lang, m.department_name_bn, m.department_name_en, "—")}
                      </td>
                      <td className="px-4 py-3 text-xs">{m.phone}</td>
                      <td className="px-4 py-3 text-xs text-[#5b665f]">
                        {formatDate(m.joining_date, lang)}
                      </td>
                      <td className="px-4 py-3">
                        {m.user_id ? (
                          <select
                            value={m.role || "member"}
                            onChange={(e) => handleRoleChange(m.id, e.target.value)}
                            className="rounded border border-[#dfe4de] bg-white px-2 py-1 text-xs font-medium text-[#1b365d] focus:border-[#14452f]"
                          >
                            <option value="member">{lang === "bn" ? "সদস্য" : "Member"}</option>
                            <option value="committee_member">{lang === "bn" ? "কমিটি সদস্য" : "Committee"}</option>
                            <option value="accountant">{lang === "bn" ? "কোষাধ্যক্ষ" : "Accountant"}</option>
                            <option value="admin">{lang === "bn" ? "অ্যাডমিন" : "Admin"}</option>
                            <option value="super_admin">{lang === "bn" ? "সুপার অ্যাডমিন" : "Super Admin"}</option>
                          </select>
                        ) : (
                          <span className="text-[11px] text-[#78837c]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {m.user_status === "pending" ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              {lang === "bn" ? "অপেক্ষমাণ" : "Pending"}
                            </span>
                            <button
                              type="button"
                              disabled={busyId === m.id}
                              onClick={() => handleApproval(m.id, "approve")}
                              className="inline-flex items-center gap-1 rounded bg-[#14452f] px-2 py-1 text-[11px] font-semibold text-white disabled:opacity-50 cursor-pointer"
                            >
                              {busyId === m.id ? <Spinner className="h-3 w-3" /> : <Check className="h-3 w-3" />}
                              {lang === "bn" ? "অনুমোদন" : "Approve"}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === m.id}
                              onClick={() => handleApproval(m.id, "reject")}
                              className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 disabled:opacity-50 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                              {lang === "bn" ? "বাতিল" : "Reject"}
                            </button>
                          </div>
                        ) : (
                          <StatusBadge status={m.status} />
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#f7f8f6] text-xs font-semibold text-[#5b665f]">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">{lang === "bn" ? "আবেদনকারী" : "Applicant"}</th>
                  <th className="px-4 py-3">{dict.common.phone}</th>
                  <th className="px-4 py-3">{dict.common.status}</th>
                  <th className="px-4 py-3">{dict.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1ed]">
                {apps.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-mono text-xs text-[#1b365d]">
                      {a.app_code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">
                        {pickText(lang, a.full_name_bn, a.full_name_en)}
                      </div>
                      <div className="text-xs text-[#5b665f]">
                        {a.designation} • {a.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">{a.phone}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="px-4 py-3">
                      {(a.status === "submitted" || a.status === "under_review") && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === a.id}
                            onClick={() => handleAppDecision(a.id, "approved")}
                            className="inline-flex items-center gap-1 rounded bg-[#14452f] px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                          >
                            {busyId === a.id ? <Spinner className="h-3 w-3" /> : <Check className="h-3 w-3" />}
                            {dict.status.approved}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === a.id}
                            onClick={() => handleAppDecision(a.id, "rejected")}
                            className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 disabled:opacity-50 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                            {dict.status.rejected}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
