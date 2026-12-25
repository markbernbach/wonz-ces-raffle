import type { DrawRecord, PoolState, Prize, WheelSlice } from "./types";

export function isAvailable(prize: Prize): boolean {
  if (prize.unlimited) return true;
  return (prize.remaining ?? 0) > 0;
}

export function isGrandPrizeLocked(pool: PoolState): boolean {
  if (pool.grandPrizeLock === "locked") return true;
  if (pool.grandPrizeLock === "unlocked") return false;
  return pool.totalSpins < pool.grandPrizeMinDraws;
}

export function grandPrizeStatus(
  pool: PoolState,
): "Locked" | "Ready" | "Won" {
  const grands = pool.prizes.filter((p) => p.type === "grand_prize");
  if (grands.length > 0 && grands.every((p) => !isAvailable(p))) return "Won";
  if (isGrandPrizeLocked(pool)) return "Locked";
  return "Ready";
}

export function effectiveWeights(pool: PoolState): number[] {
  const prizes = pool.prizes;
  const locked = isGrandPrizeLocked(pool);
  const raw = prizes.map((prize) => {
    if (!isAvailable(prize)) return 0;
    if (prize.type === "grand_prize" && locked) return 0;
    return Math.max(0, prize.weight);
  });

  let redistributed = 0;
  for (let i = 0; i < prizes.length; i += 1) {
    const configured = Math.max(0, prizes[i].weight);
    if (raw[i] === 0 && configured > 0) redistributed += configured;
  }
  if (redistributed <= 0) return raw;

  const pickReceivers = (predicate: (prize: Prize, index: number) => boolean) =>
    prizes
      .map((prize, index) => ({ prize, index }))
      .filter(({ prize, index }) => raw[index] > 0 && predicate(prize, index))
      .map(({ index }) => index);

  let receivers = pickReceivers((prize) => prize.baseline);
  if (receivers.length === 0) {
    receivers = pickReceivers((prize) => prize.type === "coupon");
  }
  if (receivers.length === 0) {
    receivers = raw.map((weight, index) => (weight > 0 ? index : -1)).filter((i) => i >= 0);
  }
  if (receivers.length === 0) return raw;

  const next = raw.slice();
  const receiverWeightSum = receivers.reduce(
    (sum, index) => sum + Math.max(0, prizes[index].weight),
    0,
  );
  if (receiverWeightSum <= 0) {
    const share = redistributed / receivers.length;
    for (const index of receivers) next[index] += share;
  } else {
    for (const index of receivers) {
      next[index] += redistributed * (Math.max(0, prizes[index].weight) / receiverWeightSum);
    }
  }
  return next;
}

export function effectivePercents(pool: PoolState): number[] {
  const weights = effectiveWeights(pool);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) return weights.map(() => 0);
  return weights.map((weight) => (weight / total) * 100);
}

function randomFloat(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
}

export function drawPrize(pool: PoolState): { prize: Prize; index: number } {
  const weights = effectiveWeights(pool);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) {
    throw new Error("No prizes available");
  }
  let ticket = randomFloat() * total;
  for (let i = 0; i < weights.length; i += 1) {
    ticket -= weights[i];
    if (ticket < 0) return { prize: pool.prizes[i], index: i };
  }
  for (let i = weights.length - 1; i >= 0; i -= 1) {
    if (weights[i] > 0) return { prize: pool.prizes[i], index: i };
  }
  throw new Error("No prizes available");
}

export function applyDraw(pool: PoolState, index: number): Prize {
  const prize = pool.prizes[index];
  if (!prize) throw new Error("Unknown prize");
  if (!isAvailable(prize)) throw new Error("Prize out of stock");
  if (prize.type === "grand_prize" && isGrandPrizeLocked(pool)) {
    throw new Error("Grand prize is locked");
  }
  if (!prize.unlimited) {
    const remaining = prize.remaining ?? 0;
    if (remaining <= 0) throw new Error("Prize out of stock");
    prize.remaining = remaining - 1;
  }
  pool.totalSpins += 1;
  return prize;
}

export function pickSliceIndex(slices: WheelSlice[], prizeId: string): number {
  const matches = slices
    .map((slice, index) => (slice.prizeId === prizeId ? index : -1))
    .filter((index) => index >= 0);
  if (matches.length === 0) return 0;
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return matches[buf[0] % matches.length];
}

export function remainingLabel(prize: Prize, unlimitedText: string): string {
  if (prize.unlimited) return unlimitedText;
  return String(prize.remaining ?? 0);
}

export function pendingCount(draws: DrawRecord[]): number {
  return draws.filter((draw) => draw.webhookStatus === "pending" || draw.webhookStatus === "failed")
    .length;
}

export function buildDiscountUrl(
  poolId: PoolState["id"],
  prize: Prize,
): string {
  const code = prize.discountCode.trim();
  if (poolId === "intl") {
    const base =
      prize.discountUrl.trim() ||
      (code ? `https://shop.wonz.ai/discount/${encodeURIComponent(code)}` : "");
    if (!base) return "";
    const redirect = prize.redirect.trim();
    if (!redirect) return base;
    try {
      const url = new URL(base);
      url.searchParams.set("redirect", redirect);
      return url.toString();
    } catch {
      const join = base.includes("?") ? "&" : "?";
      return `${base}${join}redirect=${encodeURIComponent(redirect)}`;
    }
  }
  return prize.discountUrl.trim() || code;
}

export function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

export function drawsToCsv(draws: DrawRecord[]): string {
  const header = [
    "id",
    "timestamp",
    "pool",
    "prizeId",
    "prizeName",
    "prizeType",
    "discountCode",
    "discountUrl",
    "contactName",
    "contactValue",
    "note",
    "claimed",
    "webhookStatus",
  ];
  const rows = draws.map((draw) =>
    [
      draw.id,
      draw.timestamp,
      draw.pool,
      draw.prizeId,
      draw.prizeName,
      draw.prizeType,
      draw.discountCode,
      draw.discountUrl,
      draw.contactName,
      draw.contactValue,
      draw.note,
      draw.claimed ? "yes" : "no",
      draw.webhookStatus,
    ]
      .map((cell) => csvEscape(String(cell)))
      .join(","),
  );
  return `\uFEFF${[header.join(","), ...rows].join("\n")}`;
}
