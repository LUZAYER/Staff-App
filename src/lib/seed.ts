import { getDb } from "./db";

export function runSeed(force = false): { seeded: boolean; message: string } {
  const db = getDb();

  const existingRole = db
    .prepare(`SELECT COUNT(*) AS cnt FROM roles`)
    .get() as { cnt: number };

  if (existingRole.cnt > 0 && !force) {
    return { seeded: false, message: "Database already initialized." };
  }

  // 1. Roles
  const roles = [
    ["super_admin", "সুপার অ্যাডমিন", "Super Administrator", "Full system access and settings control"],
    ["admin", "প্রশাসক", "Administrator", "Manage members, news, applications, and operations"],
    ["committee_member", "কমিটি সদস্য", "Committee Member", "Review welfare applications and view committee records"],
    ["accountant", "হিসাবরক্ষক / কোষাধ্যক্ষ", "Accountant / Treasurer", "Manage double-entry accounting, transactions, and reports"],
    ["member", "সাধারণ সদস্য", "General Member", "Access personal profile, finances, welfare requests, and documents"],
  ];
  const insertRole = db.prepare(
    `INSERT OR IGNORE INTO roles (name, display_name_bn, display_name_en, description) VALUES (?, ?, ?, ?)`
  );
  for (const r of roles) insertRole.run(...r);

  const getRoleId = (name: string) =>
    (db.prepare(`SELECT id FROM roles WHERE name = ?`).get(name) as { id: number }).id;

  // 2. Permissions
  const perms = [
    ["members.manage", "Create, edit, approve, and manage members"],
    ["news.manage", "Create, edit, schedule, pin, and publish news"],
    ["finance.manage", "Record and reverse financial transactions"],
    ["welfare.review", "Review and update welfare application status"],
    ["events.manage", "Manage meetings, events, and attendance"],
    ["documents.manage", "Upload and manage restricted documents"],
    ["settings.manage", "Manage system settings and users"],
    ["audit.view", "View audit logs"],
  ];
  const insertPerm = db.prepare(
    `INSERT OR IGNORE INTO permissions (code, description) VALUES (?, ?)`
  );
  for (const p of perms) insertPerm.run(...p);

  // 3. System Settings
  const settings: Array<[string, string]> = [
    ["org_name_bn", "স্টাফ কল্যাণ সমিতি"],
    ["org_name_en", "Staff Kollan Shomiti"],
    ["org_tagline_bn", "ঐক্য, স্বচ্ছতা ও সদস্য কল্যাণে অঙ্গীকারবদ্ধ"],
    ["org_tagline_en", "Committed to Unity, Transparency & Member Welfare"],
    ["org_phone", "+8801517949503"],
    ["default_monthly_fee", "500"],
    ["currency", "BDT"],
    ["fiscal_year", "2026-2027"],
    ["established_year", "2014"],
  ];
  const upsertSetting = db.prepare(
    `INSERT INTO system_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO NOTHING`
  );
  for (const [k, v] of settings) upsertSetting.run(k, v);

  // 4. Departments
  const departments = [
    ["ADMIN", "প্রশাসন বিভাগ", "Administration"],
    ["FIN", "হিসাব ও অর্থ বিভাগ", "Finance & Accounts"],
    ["OPS", "অপারেশনস বিভাগ", "Operations"],
    ["IT", "তথ্য প্রযুক্তি বিভাগ", "IT & Systems"],
    ["LOG", "সরবরাহ ও লজিস্টিকস", "Logistics & Supply"],
    ["HRW", "মানবসম্পদ ও কল্যাণ", "HR & Welfare"],
  ];
  const insertDept = db.prepare(
    `INSERT OR IGNORE INTO departments (code, name_bn, name_en) VALUES (?, ?, ?)`
  );
  for (const d of departments) insertDept.run(...d);

  // 5. News Categories
  const newsCats: Array<[string, string, string, string, number]> = [
    ["general", "সাধারণ ঘোষণা", "General Announcements", "navy", 1],
    ["notices", "অফিশিয়াল নোটিশ", "Official Notices", "green", 2],
    ["meetings", "সভা ও মিটিং", "Meetings", "slate", 3],
    ["events", "অনুষ্ঠান", "Events", "emerald", 4],
    ["welfare", "কল্যাণ কার্যক্রম", "Welfare Activities", "teal", 5],
    ["finance", "আর্থিক আপডেট", "Financial Updates", "amber", 6],
    ["emergency", "জরুরি বিজ্ঞপ্তি", "Emergency Notifications", "red", 7],
    ["organization", "সংগঠন সংবাদ", "Organizational News", "navy", 8],
  ];
  const insertNewsCat = db.prepare(
    `INSERT OR IGNORE INTO news_categories (slug, name_bn, name_en, badge_color, sort_order) VALUES (?, ?, ?, ?, ?)`
  );
  for (const c of newsCats) insertNewsCat.run(...c);

  // 6. Chart of Accounts (Double Entry)
  const accounts: Array<[string, string, string, string, number]> = [
    ["1010", "নগদ তহবিল (ক্যাশ)", "Cash in Hand", "asset", 0],
    ["1020", "ব্যাংক হিসাব", "Bank Current A/C", "asset", 0],
    ["1030", "বিকাশ ওয়ালেট", "bKash Wallet", "asset", 0],
    ["3010", "কল্যাণ সংরক্ষিত তহবিল", "Welfare Reserve Fund", "equity", 0],
    ["4010", "মাসিক চাঁদা আয়", "Monthly Contribution Income", "income", 0],
    ["4020", "ভর্তি ও সদস্য ফি", "Membership Admission Fee", "income", 0],
    ["4030", "অনুদান ও ডোনেশন", "Donations & Grants", "income", 0],
    ["4040", "অন্যান্য আয়", "Miscellaneous Income", "income", 0],
    ["5010", "চিকিৎসা সহায়তা ব্যয়", "Medical Assistance Expense", "expense", 0],
    ["5020", "জরুরি কল্যাণ অনুদান", "Emergency Welfare Relief", "expense", 0],
    ["5030", "সভা ও আপ্যায়ন ব্যয়", "Meeting & Hospitality Expense", "expense", 0],
    ["5040", "অফিস ও স্টেশনারি ব্যয়", "Office & Stationery Expense", "expense", 0],
    ["5050", "সামাজিক অনুষ্ঠান ব্যয়", "Social & Cultural Events", "expense", 0],
  ];
  const insertAcc = db.prepare(
    `INSERT OR IGNORE INTO financial_accounts (code, name_bn, name_en, account_type, opening_balance) VALUES (?, ?, ?, ?, ?)`
  );
  for (const a of accounts) insertAcc.run(...a);

  const accId = (code: string) =>
    (db.prepare(`SELECT id FROM financial_accounts WHERE code = ?`).get(code) as { id: number }).id;

  const txCats: Array<[string, string, string, string, string]> = [
    ["INC-CONTRIB", "মাসিক চাঁদা", "Monthly Contribution", "income", "4010"],
    ["INC-FEE", "সদস্য ভর্তি ফি", "Membership Fee", "income", "4020"],
    ["INC-DON", "স্বেচ্ছায় অনুদান", "Voluntary Donation", "income", "4030"],
    ["INC-OTH", "অন্যান্য আয়", "Other Income", "income", "4040"],
    ["EXP-MED", "চিকিৎসা সহায়তা", "Medical Assistance", "expense", "5010"],
    ["EXP-EMG", "জরুরি কল্যাণ অনুদান", "Emergency Relief", "expense", "5020"],
    ["EXP-MTG", "সভা ও আপ্যায়ন", "Meeting Expense", "expense", "5030"],
    ["EXP-OFC", "অফিস ও প্রিন্টিং", "Office & Printing", "expense", "5040"],
    ["EXP-EVT", "বার্ষিক অনুষ্ঠান", "Social Event", "expense", "5050"],
  ];
  const insertTxCat = db.prepare(
    `INSERT OR IGNORE INTO transaction_categories (code, name_bn, name_en, tx_type, account_id) VALUES (?, ?, ?, ?, ?)`
  );
  for (const c of txCats) insertTxCat.run(c[0], c[1], c[2], c[3], accId(c[4]));

  // 7. Single Super Admin (+8801517949503) — NO demo accounts
  const adminPhone = "+8801517949503";
  const adminHash =
    "7871994092eeed554f8ea8d3513bd6a1:9c47b9a5245c82525eab993be88c037a53ce99e1621726528f62e98efbd6677b39e36a529122f665b45c2e3b690491ea6b95ff9618413b4e982b99f63c48d10c";

  const existingAdmin = db
    .prepare(`SELECT id FROM users WHERE phone = ?`)
    .get(adminPhone) as { id: number } | undefined;

  let adminId: number;
  if (existingAdmin) {
    adminId = existingAdmin.id;
  } else {
    const res = db
      .prepare(
        `INSERT INTO users (email, phone, full_name_bn, full_name_en, password_hash, status, language)
         VALUES (?, ?, ?, ?, ?, 'active', 'bn')`
      )
      .run(
        "8801517949503@phone.sks.local",
        adminPhone,
        "প্রধান প্রশাসক",
        "Super Admin",
        adminHash
      );
    adminId = Number(res.lastInsertRowid);
  }

  db.prepare(`INSERT OR IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)`).run(
    adminId,
    getRoleId("super_admin")
  );

  return { seeded: true, message: "Initialized with phone-first Super Admin (+8801517949503)." };
}
