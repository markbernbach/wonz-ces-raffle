import { defaultPool, defaultState, STORAGE_KEYS } from "./defaults";
import type { AppState, DrawRecord, PoolId, PoolState, Prize } from "./types";

const PRIZE_ID_ALIASES: Record<string, string> = {
  "cn-free-a5200": "cn-free-sleep",
  "cn-free-a5230": "cn-free-relax",
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function canonicalPrizeId(id: string | undefined): string {
  if (!id) return "";
  return PRIZE_ID_ALIASES[id] ?? id;
}

function canonicalImage(image: unknown): Prize["image"] {
  if (image === "sleep" || image === "a5200") return "sleep";
  if (image === "massage" || image === "a5231") return "massage";
  return null;
}

function mergePrize(base: Prize, saved: Partial<Prize> | undefined): Prize {
  if (!saved) return clone(base);
  return {
    ...clone(base),
    ...saved,
    id: base.id,
    type: saved.type ?? base.type,
    name: base.name,
    shortName: base.shortName,
    image: canonicalImage(saved.image ?? base.image),
  };
}

function migrateDraw(draw: DrawRecord, prizes: Prize[]): DrawRecord {
  const prizeId = canonicalPrizeId(draw.prizeId);
  const prize = prizes.find((item) => item.id === prizeId);
  return {
    ...draw,
    prizeId,
    prizeName: prize?.name ?? draw.prizeName.replace(/\s*\(A5\d{3}\)/g, ""),
  };
}

function mergePool(id: PoolId, saved: Partial<PoolState> | undefined): PoolState {
  const base = defaultPool(id);
  if (!saved) return base;
  const savedPrizes = Array.isArray(saved.prizes) ? saved.prizes : [];
  const byId = new Map(savedPrizes.map((prize) => [canonicalPrizeId(prize.id), prize]));
  const prizes = base.prizes.map((prize) => mergePrize(prize, byId.get(prize.id)));
  return {
    ...base,
    ...saved,
    id,
    prizes,
    draws: Array.isArray(saved.draws) ? saved.draws.map((draw) => migrateDraw(draw, prizes)) : [],
    totalSpins: Number.isFinite(saved.totalSpins) ? Number(saved.totalSpins) : 0,
    grandPrizeMinDraws: Number.isFinite(saved.grandPrizeMinDraws)
      ? Number(saved.grandPrizeMinDraws)
      : 30,
    grandPrizeLock:
      saved.grandPrizeLock === "locked" || saved.grandPrizeLock === "unlocked"
        ? saved.grandPrizeLock
        : "auto",
  };
}

export function loadState(edition: PoolId): AppState {
  const fallback = defaultState(edition);
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[edition]);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AppState> & {
      pools?: Partial<Record<PoolId, PoolState>>;
      settings?: Partial<AppState["settings"]> & { activePool?: PoolId };
    };
    const legacyPool = parsed.pools?.[edition];
    return {
      version: 2,
      edition,
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
        pin:
          typeof parsed.settings?.pin === "string" && /^\d{4}$/.test(parsed.settings.pin)
            ? parsed.settings.pin
            : fallback.settings.pin,
        mute: Boolean(parsed.settings?.mute),
        requireContact: edition === "cn" ? Boolean(parsed.settings?.requireContact) : false,
        showContact:
          edition === "cn"
            ? parsed.settings?.showContact !== false
            : false,
        webhookUrl:
          edition === "cn" && typeof parsed.settings?.webhookUrl === "string"
            ? parsed.settings.webhookUrl
            : "",
      },
      pool: mergePool(edition, parsed.pool ?? legacyPool),
    };
  } catch {
    return fallback;
  }
}

export function saveState(state: AppState): void {
  localStorage.setItem(STORAGE_KEYS[state.edition], JSON.stringify(state));
}

export function resetPool(state: AppState): void {
  const current = state.pool;
  const fresh = defaultPool(state.edition);
  fresh.grandPrizeMinDraws = current.grandPrizeMinDraws;
  fresh.grandPrizeLock = current.grandPrizeLock;
  fresh.prizes = current.prizes.map((prize) => ({
    ...prize,
    remaining: prize.unlimited ? null : prize.stockCap,
  }));
  fresh.draws = [];
  fresh.totalSpins = 0;
  state.pool = fresh;
}
