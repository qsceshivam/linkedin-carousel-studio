import { NextRequest, NextResponse } from 'next/server';
import {
  PLAN_PRICING,
  ProRecord,
  fetchRazorpayPayment,
  findProByEmail,
  findProByLicenseKey,
  findProByPaymentId,
  findProByPhone,
  generateLicenseKey,
  isRedisConfigured,
  normalizeEmail,
  normalizePhone,
  saveProRecord,
} from '@/lib/pro-store';

function matchPromoCode(input: string): { valid: boolean; durationHours: number } {
  const upper = input.trim().toUpperCase();
  if (!upper) return { valid: false, durationHours: 0 };

  // Support optional env-configured promo codes: e.g. "CODE1:365,CODE2:24"
  const envCodes = process.env.PRO_PROMO_CODES;
  if (envCodes) {
    for (const entry of envCodes.split(',')) {
      const [code, daysStr] = entry.split(':').map((s) => s.trim());
      if (code && code.toUpperCase() === upper) {
        const days = Number(daysStr) || 365;
        return { valid: true, durationHours: days * 24 };
      }
    }
  }

  // Server-only partner promo codes (not exposed in client JS bundle)
  if (upper === 'CSPRO2026' || upper === 'CAROUSELPRO') {
    return { valid: true, durationHours: 24 * 365 };
  }
  if (upper === 'CSDAY99') {
    return { valid: true, durationHours: 24 };
  }

  return { valid: false, durationHours: 0 };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawQuery = typeof body?.query === 'string' ? body.query.trim() : '';

    if (!rawQuery) {
      return NextResponse.json(
        { error: 'Please enter your Email, Razorpay Payment ID, License Key, or Promo Code.' },
        { status: 400 }
      );
    }

    // 1. Check License Key (CS-XXXX-XXXX-XXXX)
    if (/^CS-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(rawQuery)) {
      const record = await findProByLicenseKey(rawQuery).catch(() => null);
      if (record) {
        return NextResponse.json({
          restored: true,
          email: record.email,
          paymentId: record.paymentId,
          licenseKey: record.licenseKey,
          plan: record.plan,
          expiresAt: record.expiresAt,
          durationHours: Math.max(1, Math.ceil((record.expiresAt - Date.now()) / (3600 * 1000))),
        });
      }
      return NextResponse.json(
        { error: 'License key not found or expired. Try your Email or Razorpay Payment ID (pay_...).' },
        { status: 404 }
      );
    }

    // 2. Check Razorpay Payment ID (pay_...)
    if (/^pay_[A-Za-z0-9]{8,24}$/.test(rawQuery)) {
      // First check Redis
      const cached = await findProByPaymentId(rawQuery).catch(() => null);
      if (cached) {
        return NextResponse.json({
          restored: true,
          email: cached.email,
          paymentId: cached.paymentId,
          licenseKey: cached.licenseKey,
          plan: cached.plan,
          expiresAt: cached.expiresAt,
          durationHours: Math.max(1, Math.ceil((cached.expiresAt - Date.now()) / (3600 * 1000))),
        });
      }

      // Fallback: verify directly with Razorpay API
      const payment = await fetchRazorpayPayment(rawQuery).catch(() => null);
      if (!payment) {
        return NextResponse.json(
          { error: 'Payment ID not found. Please double-check your Razorpay receipt (starts with pay_).' },
          { status: 404 }
        );
      }

      if (payment.status !== 'captured' && payment.status !== 'authorized') {
        return NextResponse.json(
          { error: `Payment status is "${payment.status}". Only completed payments can restore Pro.` },
          { status: 400 }
        );
      }

      const planKey: 'microPass' | 'annual' =
        payment.notes?.plan === 'annual' || payment.amount >= PLAN_PRICING.annual.amount
          ? 'annual'
          : 'microPass';
      const durationHours = PLAN_PRICING[planKey].durationHours;
      const createdAtMs = (payment.created_at || Math.floor(Date.now() / 1000)) * 1000;
      const expiresAt = createdAtMs + durationHours * 60 * 60 * 1000;

      if (expiresAt <= Date.now()) {
        return NextResponse.json(
          { error: 'This Pro Pass has expired. Please purchase a new pass to continue.' },
          { status: 410 }
        );
      }

      const record: ProRecord = {
        email:
          payment.email && !payment.email.endsWith('@razorpay.com')
            ? normalizeEmail(payment.email)
            : payment.notes?.email
              ? normalizeEmail(payment.notes.email)
              : undefined,
        phone: payment.contact ? normalizePhone(payment.contact) : undefined,
        paymentId: payment.id,
        orderId: payment.order_id,
        plan: planKey,
        durationHours,
        expiresAt,
        licenseKey: generateLicenseKey(),
        createdAt: createdAtMs,
      };

      await saveProRecord(record).catch(() => false);

      return NextResponse.json({
        restored: true,
        email: record.email,
        paymentId: record.paymentId,
        licenseKey: record.licenseKey,
        plan: record.plan,
        expiresAt: record.expiresAt,
        durationHours: Math.max(1, Math.ceil((expiresAt - Date.now()) / (3600 * 1000))),
      });
    }

    // 3. Check Email lookup in Upstash Redis
    if (rawQuery.includes('@')) {
      if (!isRedisConfigured()) {
        return NextResponse.json(
          {
            error:
              'Email lookup is not enabled on the server yet. Please restore using your Razorpay Payment ID (starts with pay_) from your payment receipt.',
          },
          { status: 503 }
        );
      }

      const record = await findProByEmail(rawQuery).catch(() => null);
      if (record) {
        return NextResponse.json({
          restored: true,
          email: record.email,
          paymentId: record.paymentId,
          licenseKey: record.licenseKey,
          plan: record.plan,
          expiresAt: record.expiresAt,
          durationHours: Math.max(1, Math.ceil((record.expiresAt - Date.now()) / (3600 * 1000))),
        });
      }

      return NextResponse.json(
        {
          error:
            'No active Pro pass found for this email. Try your Mobile Number, Razorpay Payment ID (pay_...), or License Key.',
        },
        { status: 404 }
      );
    }

    // 3b. Check Phone Number lookup in Upstash Redis (e.g. 9876543210 or +919876543210)
    const digitsOnly = rawQuery.replace(/\D/g, '');
    if (/^[\d\s+\-()]{8,16}$/.test(rawQuery) && digitsOnly.length >= 8) {
      if (isRedisConfigured()) {
        const record = await findProByPhone(rawQuery).catch(() => null);
        if (record) {
          return NextResponse.json({
            restored: true,
            email: record.email,
            paymentId: record.paymentId,
            licenseKey: record.licenseKey,
            plan: record.plan,
            expiresAt: record.expiresAt,
            durationHours: Math.max(1, Math.ceil((record.expiresAt - Date.now()) / (3600 * 1000))),
          });
        }
      }
      return NextResponse.json(
        {
          error:
            'No active Pro pass found for this mobile number. Try your Email or Razorpay Payment ID (pay_...).',
        },
        { status: 404 }
      );
    }

    // 4. Check Server-Side Partner Promo Code
    const promo = matchPromoCode(rawQuery);
    if (promo.valid) {
      const expiresAt = Date.now() + promo.durationHours * 60 * 60 * 1000;
      return NextResponse.json({
        restored: true,
        plan: 'promo',
        expiresAt,
        durationHours: promo.durationHours,
      });
    }

    return NextResponse.json(
      { error: 'Invalid Email, Payment ID (pay_...), License Key, or Promo Code.' },
      { status: 404 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Restore failed' },
      { status: 500 }
    );
  }
}
