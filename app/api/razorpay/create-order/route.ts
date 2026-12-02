import { NextRequest, NextResponse } from 'next/server';

const PLAN_PRICING = {
  microPass: {
    amount: 9900, // ₹99 in paise
    name: 'CarouselStudio 24-Hour Pro Pass',
    durationHours: 24,
  },
  annual: {
    amount: 49900, // ₹499 in paise
    name: 'CarouselStudio 1-Year Pro Pass',
    durationHours: 24 * 365,
  },
} as const;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const planKey = body?.plan as keyof typeof PLAN_PRICING;

    if (!planKey || !PLAN_PRICING[planKey]) {
      return NextResponse.json({ error: 'Invalid plan selected' }, { status: 400 });
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: 'Razorpay API keys not configured on server', fallback: true },
        { status: 503 }
      );
    }

    const plan = PLAN_PRICING[planKey];
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: plan.amount,
        currency: 'INR',
        receipt: `cs_${planKey}_${Date.now()}`,
        notes: {
          plan: planKey,
          product: 'CarouselStudio',
        },
      }),
    });

    if (!rzpRes.ok) {
      const errData = await rzpRes.json().catch(() => ({}));
      return NextResponse.json(
        { error: errData?.error?.description || 'Failed to create Razorpay order' },
        { status: 502 }
      );
    }

    const order = await rzpRes.json();

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      planName: plan.name,
      durationHours: plan.durationHours,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
