import crypto from 'crypto';

export interface ProRecord {
  email?: string;
  phone?: string;
  paymentId: string;
  orderId?: string;
  plan: 'microPass' | 'annual' | 'promo';
  durationHours: number;
  expiresAt: number;
  licenseKey: string;
  createdAt: number;
}

export const PLAN_PRICING = {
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

export function isRedisConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function generateLicenseKey(): string {
  const bytes = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `CS-${bytes.slice(0, 4)}-${bytes.slice(4, 8)}-${bytes.slice(8, 12)}`;
}

async function redisCommand(command: unknown[]): Promise<any> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Upstash Redis error: ${res.status}`);
  }

  const data = await res.json();
  if (data.error) {
    throw new Error(data.error);
  }
  return data.result;
}

export async function saveProRecord(record: ProRecord): Promise<boolean> {
  if (!isRedisConfigured()) return false;

  const ttlSeconds = Math.max(
    60,
    Math.ceil((record.expiresAt - Date.now()) / 1000)
  );
  const payload = JSON.stringify(record);

  const ops: Promise<any>[] = [
    redisCommand(['SET', `pro:payment:${record.paymentId}`, payload, 'EX', ttlSeconds]),
    redisCommand(['SET', `pro:license:${record.licenseKey}`, payload, 'EX', ttlSeconds]),
  ];

  if (record.email) {
    const emailKey = `pro:email:${normalizeEmail(record.email)}`;
    ops.push(redisCommand(['SET', emailKey, payload, 'EX', ttlSeconds]));
  }

  if (record.phone) {
    const normPhone = normalizePhone(record.phone);
    if (normPhone.length >= 8) {
      ops.push(redisCommand(['SET', `pro:phone:${normPhone}`, payload, 'EX', ttlSeconds]));
    }
  }

  await Promise.all(ops);
  return true;
}

async function getRecordByKey(key: string): Promise<ProRecord | null> {
  if (!isRedisConfigured()) return null;
  const raw = await redisCommand(['GET', key]);
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as ProRecord;
    if (parsed.expiresAt && parsed.expiresAt > Date.now()) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function findProByEmail(email: string): Promise<ProRecord | null> {
  return getRecordByKey(`pro:email:${normalizeEmail(email)}`);
}

export async function findProByPhone(phone: string): Promise<ProRecord | null> {
  const norm = normalizePhone(phone);
  if (norm.length < 8) return null;
  return getRecordByKey(`pro:phone:${norm}`);
}

export async function findProByPaymentId(paymentId: string): Promise<ProRecord | null> {
  return getRecordByKey(`pro:payment:${paymentId.trim()}`);
}

export async function findProByLicenseKey(licenseKey: string): Promise<ProRecord | null> {
  return getRecordByKey(`pro:license:${licenseKey.trim().toUpperCase()}`);
}

export async function fetchRazorpayPayment(paymentId: string): Promise<{
  id: string;
  status: string;
  amount: number;
  email?: string;
  contact?: string;
  order_id?: string;
  created_at: number;
  notes?: Record<string, string>;
} | null> {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: {
      Authorization: `Basic ${authHeader}`,
    },
    cache: 'no-store',
  });

  if (!res.ok) return null;
  return res.json();
}
