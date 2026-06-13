/**
 * Payment receipt PDF (Feature A.10). Co-branded header + QR verification.
 * Rendered server-side with @react-pdf/renderer.
 */
import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";

export interface ReceiptData {
  schoolName: string;
  county: string | null;
  receiptNo: string;
  date: string;
  payerName: string;
  phone: string;
  amountKes: number;
  description: string;
  mpesaRef: string | null;
  verifyCode: string;
  qrDataUrl: string;
}

const NAVY = "#1c2740";
const GREEN = "#1f9d5f";
const MUTED = "#677fab";

const s = StyleSheet.create({
  page: { padding: 40, fontSize: 11, color: NAVY, fontFamily: "Helvetica" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 2,
    borderBottomColor: NAVY,
    paddingBottom: 12,
    marginBottom: 20,
  },
  school: { fontSize: 16, fontFamily: "Helvetica-Bold" },
  sub: { fontSize: 9, color: MUTED, marginTop: 2 },
  badge: { fontSize: 9, color: GREEN, fontFamily: "Helvetica-Bold" },
  title: { fontSize: 13, fontFamily: "Helvetica-Bold", marginBottom: 14 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: "#e4e9f1",
  },
  label: { color: MUTED },
  value: { fontFamily: "Helvetica-Bold" },
  amountBox: {
    marginTop: 16,
    padding: 14,
    backgroundColor: "#eefbf3",
    borderRadius: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  amount: { fontSize: 18, fontFamily: "Helvetica-Bold", color: GREEN },
  footer: {
    marginTop: 26,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  qr: { width: 90, height: 90 },
  fineprint: { fontSize: 8, color: MUTED, maxWidth: 340 },
});

function ReceiptDoc({ d }: { d: ReceiptData }) {
  return (
    <Document>
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <View>
            <Text style={s.school}>{d.schoolName}</Text>
            {d.county ? <Text style={s.sub}>{d.county} County, Kenya</Text> : null}
            <Text style={s.sub}>Powered by NEYO</Text>
          </View>
          <Text style={s.badge}>OFFICIAL RECEIPT</Text>
        </View>

        <Text style={s.title}>Payment Receipt</Text>

        <View style={s.row}>
          <Text style={s.label}>Receipt No.</Text>
          <Text style={s.value}>{d.receiptNo}</Text>
        </View>
        <View style={s.row}>
          <Text style={s.label}>Date</Text>
          <Text style={s.value}>{d.date}</Text>
        </View>
        <View style={s.row}>
          <Text style={s.label}>Received from</Text>
          <Text style={s.value}>{d.payerName}</Text>
        </View>
        <View style={s.row}>
          <Text style={s.label}>Phone</Text>
          <Text style={s.value}>{d.phone}</Text>
        </View>
        <View style={s.row}>
          <Text style={s.label}>For</Text>
          <Text style={s.value}>{d.description}</Text>
        </View>
        {d.mpesaRef ? (
          <View style={s.row}>
            <Text style={s.label}>M-Pesa Ref</Text>
            <Text style={s.value}>{d.mpesaRef}</Text>
          </View>
        ) : null}

        <View style={s.amountBox}>
          <Text style={{ color: MUTED }}>Amount paid</Text>
          <Text style={s.amount}>
            KES {d.amountKes.toLocaleString("en-KE")}
          </Text>
        </View>

        <View style={s.footer}>
          <Text style={s.fineprint}>
            Scan the QR code to verify this receipt at neyo.co.ke/verify/
            {d.verifyCode}. This is a computer-generated receipt and is valid
            without a signature.
          </Text>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image style={s.qr} src={d.qrDataUrl} />
        </View>
      </Page>
    </Document>
  );
}

export async function renderReceiptPdf(d: ReceiptData): Promise<Buffer> {
  return renderToBuffer(<ReceiptDoc d={d} />);
}
