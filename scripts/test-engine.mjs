import assert from "node:assert/strict";

function isAvailable(prize) {
  if (prize.unlimited) return true;
  return (prize.remaining ?? 0) > 0;
}

function isGrandPrizeLocked(pool) {
  if (pool.grandPrizeLock === "locked") return true;
  if (pool.grandPrizeLock === "unlocked") return false;
  return pool.totalSpins < pool.grandPrizeMinDraws;
}

function effectiveWeights(pool) {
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
  const pick = (predicate) =>
    prizes
      .map((prize, index) => ({ prize, index }))
      .filter(({ prize, index }) => raw[index] > 0 && predicate(prize))
      .map(({ index }) => index);
  let receivers = pick((prize) => prize.baseline);
  if (receivers.length === 0) receivers = pick((prize) => prize.type === "coupon");
  if (receivers.length === 0) receivers = raw.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0);
  const next = raw.slice();
  const sum = receivers.reduce((acc, index) => acc + Math.max(0, prizes[index].weight), 0);
  for (const index of receivers) {
    next[index] += sum <= 0 ? redistributed / receivers.length : redistributed * (prizes[index].weight / sum);
  }
  return next;
}

const intl = {
  totalSpins: 0,
  grandPrizeMinDraws: 30,
  grandPrizeLock: "auto",
  prizes: [
    { id: "40", type: "coupon", weight: 70, unlimited: true, remaining: null, baseline: true },
    { id: "50", type: "coupon", weight: 22, unlimited: true, remaining: null, baseline: false },
    { id: "70", type: "coupon", weight: 7.5, unlimited: false, remaining: 20, baseline: false },
    { id: "free", type: "grand_prize", weight: 0.5, unlimited: false, remaining: 1, baseline: false },
  ],
};

let weights = effectiveWeights(intl);
assert.equal(weights[3], 0);
assert.ok(Math.abs(weights[0] - 70.5) < 1e-9);
assert.equal(weights[1], 22);
assert.equal(weights[2], 7.5);

intl.totalSpins = 30;
weights = effectiveWeights(intl);
assert.equal(weights[3], 0.5);
assert.equal(weights[0], 70);

intl.prizes[2].remaining = 0;
weights = effectiveWeights(intl);
assert.equal(weights[2], 0);
assert.ok(Math.abs(weights[0] - 77.5) < 1e-9);

intl.prizes[3].remaining = 0;
weights = effectiveWeights(intl);
assert.equal(weights[3], 0);
assert.ok(Math.abs(weights[0] - 78) < 1e-9);

const csv = "\uFEFF" + "id,name\n1,安睡仪";
assert.equal(csv.charCodeAt(0), 0xfeff);

console.log("engine tests passed");
