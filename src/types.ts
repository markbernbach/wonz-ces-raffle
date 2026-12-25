export type PoolId = "intl" | "cn";
export type PrizeType = "coupon" | "physical" | "grand_prize";
export type ProductImage = "sleep" | "massage" | null;
export type GrandPrizeLock = "auto" | "locked" | "unlocked";
export type WebhookStatus = "idle" | "pending" | "sent" | "failed";

export interface Prize {
  id: string;
  name: string;
  shortName: string;
  type: PrizeType;
  weight: number;
  unlimited: boolean;
  stockCap: number | null;
  remaining: number | null;
  baseline: boolean;
  discountCode: string;
  discountUrl: string;
  redirect: string;
  image: ProductImage;
}

export interface DrawRecord {
  id: string;
  timestamp: string;
  pool: PoolId;
  prizeId: string;
  prizeName: string;
  prizeType: PrizeType;
  discountCode: string;
  discountUrl: string;
  contactName: string;
  contactValue: string;
  note: string;
  claimed: boolean;
  webhookStatus: WebhookStatus;
}

export interface PoolState {
  id: PoolId;
  prizes: Prize[];
  draws: DrawRecord[];
  totalSpins: number;
  grandPrizeMinDraws: number;
  grandPrizeLock: GrandPrizeLock;
}

export interface AppSettings {
  pin: string;
  webhookUrl: string;
  mute: boolean;
  requireContact: boolean;
  showContact: boolean;
}

export interface AppState {
  version: 2;
  edition: PoolId;
  settings: AppSettings;
  pool: PoolState;
}

export interface WheelSlice {
  prizeId: string;
  label: string;
  tone: "tide" | "night" | "lift" | "horizon" | "grand";
}
