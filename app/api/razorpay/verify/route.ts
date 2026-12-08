import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  PLAN_PRICING,
  fetchRazorpayPayment,
  findProByPaymentId,
  generateLicenseKey,
  normalizeEmail,
  normalizePhone,
  saveProRecord,
  ProRecord,
} from '@/lib/pro-store';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      plan,
      email: clientEmail,
    } = body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { error: 'Missing payment verification parameters' },
        { status: 400 }
      );
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return NextResponse.json(
        { error: 'Razorpay secret not configured on server' },
        { status: 500 }
      );
    }

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    const receivedBuf = Buffer.from(String(razorpay_signature), 'utf8');

    const isValid =
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid payment signature' },
        { status: 400 }
      );
    }

    // Check if already recorded (idempotent verification)
    const existing = await findProByPaymentId(razorpay_payment_id).catch(() => null);
    if (existing) {
      return NextResponse.json({
        verified: true,
        paymentId: existing.paymentId,
        email: existing.email,
        licenseKey: existing.licenseKey,
        plan: existing.plan,
        durationHours: existing.durationHours,
        expiresAt: existing.expiresAt,
        persistedToCloud: true,
      });
    }

    // Fetch Razorpay payment details to capture payer email reliably
    const rzpPayment = await fetchRazorpayPayment(razorpay_payment_id).catch(() => null);
    const resolvedEmail =
      (typeof clientEmail === 'string' && clientEmail.includes('@')
        ? normalizeEmail(clientEmail)
        : undefined) ||
      (rzpPayment?.email && !rzpPayment.email.endsWith('@razorpay.com')
        ? normalizeEmail(rzpPayment.email)
        : undefined) ||
      (rzpPayment?.notes?.email ? normalizeEmail(rzpPayment.notes.email) : undefined);

    const resolvedPhone = rzpPayment?.contact
      ? normalizePhone(rzpPayment.contact)
      : undefined;

    const planKey: 'microPass' | 'annual' =
      plan === 'annual' ? 'annual' : 'microPass';
    const durationHours = PLAN_PRICING[planKey].durationHours;
    const createdAt = Date.now();
    const expiresAt = createdAt + durationHours * 60 * 60 * 1000;

    const record: ProRecord = {
      email: resolvedEmail,
      phone: resolvedPhone,
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
      plan: planKey,
      durationHours,
      expiresAt,
      licenseKey: generateLicenseKey(),
      createdAt,
    };

    const persistedToCloud = await saveProRecord(record).catch((err) => {
      console.error('Failed to persist Pro record to Upstash Redis:', err);
      return false;
    });

    return NextResponse.json({
      verified: true,
      paymentId: record.paymentId,
      email: record.email,
      licenseKey: record.licenseKey,
      plan: record.plan,
      durationHours: record.durationHours,
      expiresAt: record.expiresAt,
      persistedToCloud,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Verification failed' },
      { status: 500 }
    );
  }
}
