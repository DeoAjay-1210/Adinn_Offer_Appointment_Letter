// ============================================================
// hrAdminApi.ts  -  link with the HR Admin app
//
// HR Admin opens a letter page as:
//   /adinn-offer-letter?source=admin&ref=<one-time code>
//   /adinn-appointment-letter?source=admin&ref=<one-time code>
//
// 1. The page sends the code to the HR Admin API (POST /onboarding/redeem)
//    and gets the employee details and an upload token. The code works once
//    and for 10 minutes, so ?source=admin alone does not open anything.
// 2. The details fill the letter (HR can still edit every field).
// 3. On Download PDF, the same PDF is also uploaded to HR Admin
//    (POST /documents), so HR sees "View ... Letter" in All Employees.
// 4. After the PDF is saved, the page goes back to HR Admin (the `return`
//    link the app adds, which opens All Employees).
//
// Without ?source=admin the site works exactly as before.
//
// Set NEXT_PUBLIC_HR_API_URL (for example https://api.example.com/api).
// ============================================================

export const HR_API_URL = (process.env.NEXT_PUBLIC_HR_API_URL || "").replace(/\/+$/, "");

export type LetterType = "OFFER_LETTER" | "APPOINTMENT_LETTER";

export type HrEmployee = {
  id: string;
  employeeName: string;
  address: string;
  gender: string;
  designation: string;
  department: string;
  branch: string;
  reportingTo: string;
  joiningDate: string; // YYYY-MM-DD
  probationMonths: number;
  employmentType: string;
  payrollCategory: string;
  monthlyCtc: number;
  basicPercentage: number;
};

export type HrAdminSession = {
  ref: string;
  letter: LetterType;
  employee: HrEmployee;
  uploadToken: string;
  /** Where to go after the PDF is saved (HR Admin, All Employees). */
  returnUrl?: string;
  uploaded?: boolean;
};

const SESSION_KEY = "adinn_hr_admin_session";

/** The one-time code from the URL, only when opened from HR Admin. */
export const getAdminRef = (): string | null => {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get("source") !== "admin") return null;
  return params.get("ref") || null;
};

export const isAdminMode = (): boolean => getAdminRef() !== null;

/** The app's return link from the URL: http(s) only. */
const getReturnUrl = (): string | undefined => {
  const value = new URLSearchParams(window.location.search).get("return");
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
};

const readSession = (): HrAdminSession | null => {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
};

const saveSession = (session: HrAdminSession) =>
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));

/** The session for the code in the current URL (after redeemAdminRef). */
export const getAdminSession = (): HrAdminSession | null => {
  const ref = getAdminRef();
  const session = readSession();
  return ref && session?.ref === ref ? session : null;
};

let pending: Promise<HrAdminSession> | null = null;

/**
 * Exchanges the one-time code for the employee details.
 * The code works once, so the result is kept for this tab (a page reload still works).
 */
export const redeemAdminRef = (ref: string): Promise<HrAdminSession> => {
  const saved = readSession();
  if (saved?.ref === ref) return Promise.resolve(saved);
  if (pending) return pending;

  pending = (async () => {
    if (!HR_API_URL) throw new Error("HR Admin API is not set up (NEXT_PUBLIC_HR_API_URL).");
    const res = await fetch(`${HR_API_URL}/onboarding/redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body?.success) {
      throw new Error(body?.message || "This link has expired. Generate the letter again from HR Admin.");
    }
    const session: HrAdminSession = {
      ref,
      letter: body.data.letter || "OFFER_LETTER",
      employee: body.data.employee,
      uploadToken: body.data.uploadToken,
      returnUrl: getReturnUrl(),
    };
    saveSession(session);
    return session;
  })().finally(() => {
    pending = null;
  });
  return pending;
};

/** Saves the downloaded PDF in HR Admin. Each link saves one PDF. */
export const uploadLetterToHrAdmin = async (pdf: Blob, fileName: string): Promise<void> => {
  const session = getAdminSession();
  if (!session) throw new Error("Open this letter again from HR Admin.");
  if (session.uploaded) return;

  const form = new FormData();
  form.append("employeeId", session.employee.id);
  form.append("type", session.letter);
  form.append("file", new File([pdf], fileName, { type: "application/pdf" }));

  const res = await fetch(`${HR_API_URL}/documents`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.uploadToken}` },
    body: form,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message || "Could not save the PDF in HR Admin.");
  saveSession({ ...session, uploaded: true });
};

/**
 * After the PDF is saved: goes back to HR Admin (All Employees), after a short
 * pause so HR sees the message. Returns false when there is nowhere to go.
 */
export const goBackToHrAdmin = (delayMs = 1500): boolean => {
  const returnUrl = getAdminSession()?.returnUrl;
  if (!returnUrl) return false;
  setTimeout(() => window.location.assign(returnUrl), delayMs);
  return true;
};

// ---------- employee details -> letter fields ----------

const pad = (n: number) => String(n).padStart(2, "0");

const parseIso = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

const ddmmyyyy = (date: Date, sep = "-") =>
  `${pad(date.getUTCDate())}${sep}${pad(date.getUTCMonth() + 1)}${sep}${date.getUTCFullYear()}`;

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const ordinal = (n: number) => {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] || "th"}`;
};

/** "1st July 2026" */
const longDate = (date: Date) =>
  `${ordinal(date.getUTCDate())} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;

const todaySlash = () => {
  const t = new Date();
  return `${pad(t.getDate())}/${pad(t.getMonth() + 1)}/${t.getFullYear()}`;
};

const nameWithTitle = (e: HrEmployee) => {
  const name = e.employeeName.trim();
  if (/^(mr|ms|mrs)\.?\s/i.test(name)) return name;
  return `${e.gender === "Female" ? "Ms." : "Mr."} ${name}`;
};

/** Splits the address into the letter's 3 lines, at the commas. */
const addressLines = (address: string): [string, string, string] => {
  const lines = address.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 3) return [lines[0], lines[1], lines.slice(2).join(", ")];

  // A short part such as a door number ("5", "3/232A") stays with the next part.
  const parts = address
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .reduce<string[]>((acc, part) => {
      const last = acc[acc.length - 1];
      if (last !== undefined && last.length <= 6 && !last.includes(" ")) acc[acc.length - 1] = `${last}, ${part}`;
      else acc.push(part);
      return acc;
    }, []);
  if (parts.length <= 1) return [parts[0] || address.trim(), "", ""];
  // Spread the parts over the 3 lines; earlier lines take the extra ones.
  const base = Math.floor(parts.length / 3);
  const extra = parts.length % 3;
  const sizes = [0, 1, 2].map((i) => base + (i < extra ? 1 : 0));
  const groups = [
    parts.slice(0, sizes[0]),
    parts.slice(sizes[0], sizes[0] + sizes[1]),
    parts.slice(sizes[0] + sizes[1]),
  ];
  const out = groups.map((g, i) => {
    const text = g.join(", ");
    const last = i === 2 || groups.slice(i + 1).every((n) => n.length === 0);
    return text && !last ? `${text},` : text;
  });
  return [out[0], out[1], out[2]];
};

const commonFields = (e: HrEmployee) => {
  const [addressLine1, addressLine2, addressLine3] = addressLines(e.address);
  return {
    employeeName: nameWithTitle(e),
    addressLine1,
    addressLine2,
    addressLine3,
    designation: e.designation,
    department: e.department,
    branch: e.branch,
    reportingTo: e.reportingTo,
    dateOfJoining: ddmmyyyy(parseIso(e.joiningDate)),
    employmentType: e.employmentType,
    salaryType: e.payrollCategory,
    monthlyCTC: String(e.monthlyCtc),
  };
};

/** Fields of the offer letter (pages/PagesMain.tsx). */
export const toOfferLetterData = (e: HrEmployee) => ({
  ...commonFields(e),
  offerDate: todaySlash(),
  probationPeriod: `${e.probationMonths} Months`,
  basicPercentage: String(e.basicPercentage),
});

/** Fields of the appointment letter (AppointmentLetterMain.tsx). */
export const toAppointmentLetterData = (e: HrEmployee) => {
  const confirmation = parseIso(e.joiningDate);
  confirmation.setUTCMonth(confirmation.getUTCMonth() + e.probationMonths);
  return {
    ...commonFields(e),
    letterDate: todaySlash(),
    // HR Admin has no Emp ID for new joiners yet: HR types it on the letter.
    employeeId: "",
    confirmationDate: ddmmyyyy(confirmation),
    effectiveDateText: longDate(confirmation),
  };
};
