/**
 * Document service (Feature A.10).
 * - Issues verifiable document codes (QR -> /verify/<code>) with a payload hash.
 * - Verifies a code on the public verify page.
 * Rendering (PDF/XLSX/CSV) lives in src/lib/documents/* and the receipt doc.
 */
import crypto from "crypto";
import { db } from "@/lib/db";

export function hashPayload(payload: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
}

/** Create a verifiable document record; returns the public code. */
export async function issueVerification(
  tenantId: string,
  docType: string,
  summary: string,
  payload: unknown
): Promise<string> {
  const code = crypto.randomBytes(5).toString("hex").toUpperCase(); // 10 chars
  await db.documentVerification.create({
    data: {
      tenantId,
      code,
      docType,
      summary,
      payloadHash: hashPayload(payload),
    },
  });
  return code;
}

/** Build a co-branded, QR-verifiable PDF receipt for a Payment (A.6/A.10). */
export async function buildPaymentReceiptPdf(tenantId: string, paymentId: string) {
  const { renderReceiptPdf } = await import("@/lib/documents/receipt-pdf");
  const { qrDataUrl, verifyUrl } = await import("@/lib/documents/qr");
  const { formatPhoneKE } = await import("@/lib/utils");

  const [payment, tenant] = await Promise.all([
    db.payment.findFirst({ where: { id: paymentId, tenantId } }),
    db.tenant.findUnique({ where: { id: tenantId } }),
  ]);
  if (!payment || !tenant) throw new Error("Payment not found.");

  const receiptNo = `RCP-${payment.id.slice(-8).toUpperCase()}`;
  const payload = {
    receiptNo,
    amount: payment.amount,
    mpesaRef: payment.mpesaRef,
    paidAt: payment.paidAt,
  };
  const code = await issueVerification(
    tenantId,
    "payment_receipt",
    `${receiptNo} — KES ${payment.amount.toLocaleString("en-KE")} from ${payment.phone}`,
    payload
  );

  const qr = await qrDataUrl(verifyUrl(code));

  const pdf = await renderReceiptPdf({
    schoolName: tenant.name,
    county: tenant.county,
    receiptNo,
    date: (payment.paidAt ?? payment.createdAt).toLocaleDateString("en-KE", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
    payerName: payment.accountRef ?? "Customer",
    phone: formatPhoneKE(payment.phone),
    amountKes: payment.amount,
    description: payment.description ?? "Payment",
    mpesaRef: payment.mpesaRef,
    verifyCode: code,
    qrDataUrl: qr,
  });

  return { pdf, receiptNo, code };
}

/** Build the QR-verified school leaving/transfer letter (B.1 + G.10). */
export async function buildTransferLetterPdf(tenantId: string, studentId: string, issuedByName: string) {
  const { renderTransferLetterPdf } = await import("@/lib/documents/transfer-letter-pdf");
  const { qrDataUrl, verifyUrl } = await import("@/lib/documents/qr");

  const [student, tenant, transfer] = await Promise.all([
    db.student.findFirst({ where: { id: studentId, tenantId }, include: { schoolClass: true } }),
    db.tenant.findUnique({ where: { id: tenantId } }),
    db.studentTransfer.findFirst({
      where: { studentId, tenantId, reversedAt: null },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  if (!student || !tenant) throw new Error("Student not found.");
  if (!transfer) throw new Error("No transfer recorded for this student.");

  const studentName = [student.firstName, student.middleName, student.lastName].filter(Boolean).join(" ");
  const letterNo = `TRF-${transfer.id.slice(-8).toUpperCase()}`;
  const payload = {
    letterNo,
    student: studentName,
    admissionNo: student.admissionNo,
    destination: transfer.destinationSchool,
    transferDate: transfer.transferDate,
  };

  // Reuse the letter's verification code on re-download (idempotent).
  let code = transfer.letterCode;
  if (!code) {
    code = await issueVerification(
      tenantId,
      "transfer_letter",
      `${letterNo} — ${studentName} (${student.admissionNo}) to ${transfer.destinationSchool}`,
      payload
    );
    await db.studentTransfer.update({ where: { id: transfer.id }, data: { letterCode: code } });
  }

  // Previous class label: the seat was freed, so read previousClassId.
  let className: string | null = student.schoolClass
    ? [student.schoolClass.level, student.schoolClass.stream].filter(Boolean).join(" ")
    : null;
  if (!className && transfer.previousClassId) {
    const prev = await db.schoolClass.findUnique({ where: { id: transfer.previousClassId } });
    if (prev) className = [prev.level, prev.stream].filter(Boolean).join(" ");
  }

  const pdf = await renderTransferLetterPdf({
    schoolName: tenant.name,
    county: tenant.county,
    motto: tenant.motto,
    addressLine: tenant.addressLine,
    brandPrimary: tenant.brandPrimary || "#1c2740",
    studentName,
    admissionNo: student.admissionNo,
    gender: student.gender,
    dateOfBirth: student.dateOfBirth,
    className,
    upiNumber: student.upiNumber,
    admittedOn: student.admittedOn.toISOString().slice(0, 10),
    destinationSchool: transfer.destinationSchool,
    destinationCounty: transfer.destinationCounty,
    transferDate: transfer.transferDate,
    reason: transfer.reason ?? "—",
    letterNo,
    verifyCode: code,
    qrDataUrl: await qrDataUrl(verifyUrl(code)),
    issuedByName,
    issuedDate: new Date().toISOString().slice(0, 10),
  });
  return { pdf, fileName: `${letterNo}-${student.admissionNo}.pdf` };
}

/** Build the QR-verified report card PDF (B.5.7 + G.10). */
export async function buildReportCardPdf(
  user: { tenantId: string; id: string; fullName: string; role: string },
  examId: string,
  studentId: string
) {
  const { studentReport } = await import("@/lib/services/exam.service");
  const { renderReportCardPdf, buildComment } = await import("@/lib/documents/report-card-pdf");
  const { qrDataUrl, verifyUrl } = await import("@/lib/documents/qr");

  const r = await studentReport(user as never, examId, studentId);
  const letterNo = `RPT-${examId.slice(-4).toUpperCase()}${studentId.slice(-4).toUpperCase()}`;
  const code = await issueVerification(
    user.tenantId,
    "report_card",
    `${letterNo} — ${r.student.name} (${r.student.admissionNo}) ${r.exam.name} T${r.exam.term} ${r.exam.year}: avg ${r.avgPct}% ${r.overallGrade}`,
    { letterNo, student: r.student.admissionNo, exam: r.exam.name, avg: r.avgPct, grade: r.overallGrade }
  );

  const pdf = await renderReportCardPdf({
    schoolName: r.school.name,
    motto: r.school.motto,
    county: r.school.county,
    addressLine: r.school.addressLine,
    brandPrimary: r.school.brandPrimary,
    examName: r.exam.name,
    year: r.exam.year,
    term: r.exam.term,
    curriculum: r.curriculum,
    studentName: r.student.name,
    admissionNo: r.student.admissionNo,
    className: r.student.className,
    rows: r.rows,
    maxMarks: r.exam.maxMarks,
    total: r.total,
    avgPct: r.avgPct,
    overallGrade: r.overallGrade,
    position: r.position,
    classPosition: r.classPosition,
    cohortSize: r.cohortSize,
    comment: buildComment(r.avgPct, r.student.name, r.curriculum),
    letterNo,
    verifyCode: code,
    qrDataUrl: await qrDataUrl(verifyUrl(code)),
    issuedDate: new Date().toISOString().slice(0, 10),
  });
  return { pdf, fileName: `${letterNo}-${r.student.admissionNo}.pdf` };
}

/** Build the KICD-format CBC competency report PDF (B.6.3/6 + G.10). */
export async function buildCbcReportPdf(
  user: { tenantId: string },
  data: Awaited<ReturnType<typeof import("@/lib/services/cbc.service").studentCompetencies>>
) {
  const { renderCbcReportPdf } = await import("@/lib/documents/cbc-report-pdf");
  const { qrDataUrl, verifyUrl } = await import("@/lib/documents/qr");
  const tenant = await db.tenant.findUniqueOrThrow({ where: { id: user.tenantId } });

  const letterNo = `CBC-${data.student.id.slice(-8).toUpperCase()}`;
  const code = await issueVerification(
    user.tenantId,
    "cbc_report",
    `${letterNo} — ${data.student.name} (${data.student.admissionNo}) competency report, ${data.subjects.length} learning areas`,
    { letterNo, student: data.student.admissionNo, areas: data.subjects.length }
  );

  const pdf = await renderCbcReportPdf({
    schoolName: tenant.name,
    motto: tenant.motto,
    county: tenant.county,
    addressLine: tenant.addressLine,
    brandPrimary: tenant.brandPrimary || "#1c2740",
    studentName: data.student.name,
    admissionNo: data.student.admissionNo,
    className: data.student.className,
    subjects: data.subjects,
    letterNo,
    verifyCode: code,
    qrDataUrl: await qrDataUrl(verifyUrl(code)),
    issuedDate: new Date().toISOString().slice(0, 10),
  });
  return { pdf, fileName: `${letterNo}-${data.student.admissionNo}.pdf` };
}

/** Public verify lookup (no auth) — returns a safe summary or null. */
export async function verifyDocument(code: string) {
  const rec = await db.documentVerification.findUnique({
    where: { code: code.toUpperCase() },
    include: { tenant: { select: { name: true } } },
  });
  if (!rec) return null;
  return {
    valid: true,
    docType: rec.docType,
    summary: rec.summary,
    schoolName: rec.tenant.name,
    issuedAt: rec.createdAt,
  };
}
