import type { DrawRecord } from "./types";

export function webhookPayload(draw: DrawRecord) {
  return {
    id: draw.id,
    timestamp: draw.timestamp,
    pool: draw.pool,
    prizeId: draw.prizeId,
    prizeName: draw.prizeName,
    prizeType: draw.prizeType,
    discountCode: draw.discountCode,
    discountUrl: draw.discountUrl,
    contactName: draw.contactName,
    contactValue: draw.contactValue,
    note: draw.note,
    claimed: draw.claimed,
  };
}

export async function postWebhook(url: string, draw: DrawRecord): Promise<boolean> {
  const target = url.trim();
  if (!target) return true;
  if (!/^https?:\/\//i.test(target)) return false;
  try {
    const response = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(webhookPayload(draw)),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function testWebhook(url: string): Promise<boolean> {
  const sample: DrawRecord = {
    id: "test-webhook",
    timestamp: new Date().toISOString(),
    pool: "intl",
    prizeId: "intl-40",
    prizeName: "40% OFF Coupon",
    prizeType: "coupon",
    discountCode: "WONZCES40",
    discountUrl: "https://shop.wonz.ai/discount/WONZCES40",
    contactName: "CES Staff",
    contactValue: "staff@example.com",
    note: "WONZ CES webhook test",
    claimed: false,
    webhookStatus: "idle",
  };
  return postWebhook(url, sample);
}
