import type { AppState, PoolId, PoolState, Prize, WheelSlice } from "./types";

export const STORAGE_KEYS = {
  intl: "wonz-ces-raffle-intl-v1",
  cn: "wonz-ces-raffle-cn-v1",
} as const;
export const DEFAULT_PIN = "8888";
export const SHOP_ORIGIN = "https://shop.wonz.ai";

function coupon(
  partial: Omit<Prize, "type" | "image"> & { image?: Prize["image"] },
): Prize {
  return { type: "coupon", image: partial.image ?? null, ...partial };
}

export function defaultIntlPrizes(): Prize[] {
  return [
    coupon({
      id: "intl-40",
      name: "40% OFF Coupon",
      shortName: "40% OFF",
      weight: 70,
      unlimited: true,
      stockCap: null,
      remaining: null,
      baseline: true,
      discountCode: "WONZCES40",
      discountUrl: `${SHOP_ORIGIN}/discount/WONZCES40`,
      redirect: "",
    }),
    coupon({
      id: "intl-50",
      name: "50% OFF Coupon",
      shortName: "50% OFF",
      weight: 22,
      unlimited: true,
      stockCap: null,
      remaining: null,
      baseline: false,
      discountCode: "WONZCES50",
      discountUrl: `${SHOP_ORIGIN}/discount/WONZCES50`,
      redirect: "",
    }),
    coupon({
      id: "intl-70",
      name: "70% OFF Coupon",
      shortName: "70% OFF",
      weight: 7.5,
      unlimited: false,
      stockCap: 20,
      remaining: 20,
      baseline: false,
      discountCode: "WONZCES70",
      discountUrl: `${SHOP_ORIGIN}/discount/WONZCES70`,
      redirect: "",
    }),
    {
      id: "intl-free",
      name: "FREE WONZ® ta-VNS Device",
      shortName: "FREE",
      type: "grand_prize",
      weight: 0.5,
      unlimited: false,
      stockCap: 1,
      remaining: 1,
      baseline: false,
      discountCode: "",
      discountUrl: "",
      redirect: "",
      image: "massage",
    },
  ];
}

export function defaultCnPrizes(): Prize[] {
  return [
    coupon({
      id: "cn-60",
      name: "安睡仪 6折券",
      shortName: "安睡6折",
      weight: 35,
      unlimited: true,
      stockCap: null,
      remaining: null,
      baseline: true,
      discountCode: "WONZ60",
      discountUrl: "",
      redirect: "",
      image: "sleep",
    }),
    coupon({
      id: "cn-70",
      name: "解压仪 7折券",
      shortName: "解压7折",
      weight: 30,
      unlimited: true,
      stockCap: null,
      remaining: null,
      baseline: true,
      discountCode: "WONZ70",
      discountUrl: "",
      redirect: "",
      image: "massage",
    }),
    coupon({
      id: "cn-50a",
      name: "安睡仪 5折券",
      shortName: "安睡5折",
      weight: 10,
      unlimited: true,
      stockCap: null,
      remaining: null,
      baseline: false,
      discountCode: "WONZ50A",
      discountUrl: "",
      redirect: "",
      image: "sleep",
    }),
    coupon({
      id: "cn-50b",
      name: "解压仪 5折券",
      shortName: "解压5折",
      weight: 8,
      unlimited: true,
      stockCap: null,
      remaining: null,
      baseline: false,
      discountCode: "WONZ50B",
      discountUrl: "",
      redirect: "",
      image: "massage",
    }),
    {
      id: "cn-bag",
      name: "温致定制帆布袋",
      shortName: "帆布袋",
      type: "physical",
      weight: 7,
      unlimited: false,
      stockCap: 50,
      remaining: 50,
      baseline: false,
      discountCode: "",
      discountUrl: "",
      redirect: "",
      image: null,
    },
    {
      id: "cn-candle",
      name: "温致定制蜡烛",
      shortName: "蜡烛",
      type: "physical",
      weight: 4,
      unlimited: false,
      stockCap: 30,
      remaining: 30,
      baseline: false,
      discountCode: "",
      discountUrl: "",
      redirect: "",
      image: null,
    },
    {
      id: "cn-pillow",
      name: "温致定制枕头",
      shortName: "枕头",
      type: "physical",
      weight: 2,
      unlimited: false,
      stockCap: 15,
      remaining: 15,
      baseline: false,
      discountCode: "",
      discountUrl: "",
      redirect: "",
      image: null,
    },
    coupon({
      id: "cn-30a",
      name: "安睡仪 3折券",
      shortName: "安睡3折",
      weight: 3.4,
      unlimited: false,
      stockCap: 10,
      remaining: 10,
      baseline: false,
      discountCode: "WONZ30A",
      discountUrl: "",
      redirect: "",
      image: "sleep",
    }),
    {
      id: "cn-free-sleep",
      name: "免费安睡仪一台",
      shortName: "安睡仪",
      type: "grand_prize",
      weight: 0.3,
      unlimited: false,
      stockCap: 1,
      remaining: 1,
      baseline: false,
      discountCode: "",
      discountUrl: "",
      redirect: "",
      image: "sleep",
    },
    {
      id: "cn-free-relax",
      name: "免费解压仪一台",
      shortName: "解压仪",
      type: "grand_prize",
      weight: 0.3,
      unlimited: false,
      stockCap: 1,
      remaining: 1,
      baseline: false,
      discountCode: "",
      discountUrl: "",
      redirect: "",
      image: "massage",
    },
  ];
}

export function defaultPool(id: PoolId): PoolState {
  return {
    id,
    prizes: id === "intl" ? defaultIntlPrizes() : defaultCnPrizes(),
    draws: [],
    totalSpins: 0,
    grandPrizeMinDraws: 30,
    grandPrizeLock: "auto",
  };
}

export function defaultState(edition: PoolId): AppState {
  return {
    version: 2,
    edition,
    settings: {
      pin: DEFAULT_PIN,
      webhookUrl: "",
      mute: false,
      requireContact: false,
      showContact: edition === "cn",
    },
    pool: defaultPool(edition),
  };
}

export const INTL_SLICES: WheelSlice[] = [
  { prizeId: "intl-40", label: "40% OFF", tone: "tide" },
  { prizeId: "intl-50", label: "50% OFF", tone: "lift" },
  { prizeId: "intl-70", label: "70% OFF", tone: "horizon" },
  { prizeId: "intl-40", label: "40% OFF", tone: "night" },
  { prizeId: "intl-free", label: "FREE", tone: "grand" },
  { prizeId: "intl-50", label: "50% OFF", tone: "lift" },
  { prizeId: "intl-40", label: "40% OFF", tone: "tide" },
  { prizeId: "intl-70", label: "70% OFF", tone: "horizon" },
];

export const CN_SLICES: WheelSlice[] = [
  { prizeId: "cn-60", label: "安睡6折", tone: "tide" },
  { prizeId: "cn-70", label: "解压7折", tone: "lift" },
  { prizeId: "cn-50a", label: "安睡5折", tone: "horizon" },
  { prizeId: "cn-50b", label: "解压5折", tone: "night" },
  { prizeId: "cn-bag", label: "帆布袋", tone: "lift" },
  { prizeId: "cn-candle", label: "蜡烛", tone: "horizon" },
  { prizeId: "cn-pillow", label: "枕头", tone: "tide" },
  { prizeId: "cn-30a", label: "安睡3折", tone: "night" },
  { prizeId: "cn-free-sleep", label: "安睡仪", tone: "grand" },
  { prizeId: "cn-free-relax", label: "解压仪", tone: "grand" },
];

export function slicesFor(poolId: PoolId): WheelSlice[] {
  return poolId === "intl" ? INTL_SLICES : CN_SLICES;
}
