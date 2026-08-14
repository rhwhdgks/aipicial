import {
  GENERATED_PROTOTYPE_LIAR_CARDS,
  GENERATED_PROTOTYPE_SAL_CARDS,
} from "./cards.generated";
import { HELL_BALANCE_CARDS } from "./hell-balance-cards";
import {
  SELFIE_ACTING_CARDS,
  type PrototypeActCardCategory,
} from "./selfie-acting-cards";

export interface PrototypeCard {
  readonly id: string;
  readonly version: number;
  readonly prompt: string;
}

export interface PrototypeActCard extends PrototypeCard {
  readonly primaryCategory: PrototypeActCardCategory;
}

export type { PrototypeActCardCategory };

export interface PrototypeBalanceCard {
  readonly id: string;
  readonly version: number;
  readonly primaryCategory: PrototypeBalanceCardCategory;
  readonly optionA: string;
  readonly optionB: string;
}

export type PrototypeBalanceCardCategory =
  | "ROMANCE_PAST"
  | "ROMANCE_DYNAMICS"
  | "PRIVACY_REPUTATION"
  | "MONEY_LOYALTY"
  | "WORK_RELATIONSHIPS"
  | "ABSURD_SOCIAL";

export interface PrototypeLiarCard {
  readonly id: string;
  readonly version: number;
  readonly location: string;
  readonly jobA: string;
  readonly jobB: string;
}

export const PROTOTYPE_RECENT_CARD_LIMIT = 20;

/** Frozen-PRD candidates used only for private playtesting; launch enablement remains gated. */
export const PROTOTYPE_SAL_CARDS: readonly PrototypeCard[] =
  GENERATED_PROTOTYPE_SAL_CARDS;

/** Selfie-frame curated candidates used only for private playtesting. */
export const PROTOTYPE_ACT_CARDS: readonly PrototypeActCard[] =
  SELFIE_ACTING_CARDS;

/** Frozen-PRD candidates used only for private playtesting; launch enablement remains gated. */
export const PROTOTYPE_LIAR_CARDS: readonly PrototypeLiarCard[] =
  GENERATED_PROTOTYPE_LIAR_CARDS;

/** User-curated Hell Balance deck used for private playtesting. */
export const PROTOTYPE_BAL_CARDS: readonly PrototypeBalanceCard[] =
  HELL_BALANCE_CARDS;

function secureRandomUint32(): number {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return value[0]!;
}

function uniformRandomIndex(length: number, randomUint32: () => number): number {
  if (!Number.isSafeInteger(length) || length <= 0) {
    throw new Error("PROTOTYPE_CARD_POOL_EMPTY");
  }
  const uint32Range = 0x1_0000_0000;
  const acceptanceLimit = uint32Range - (uint32Range % length);
  while (true) {
    const value = randomUint32();
    if (!Number.isSafeInteger(value) || value < 0 || value >= uint32Range) {
      throw new Error("PROTOTYPE_CARD_RANDOM_INVALID");
    }
    if (value < acceptanceLimit) return value % length;
  }
}

export function selectPrototypeCard<T extends { readonly id: string }>(
  cards: readonly T[],
  recentCardIds: ReadonlySet<string>,
  randomUint32: () => number = secureRandomUint32,
): T {
  const freshCards = cards.filter((card) => !recentCardIds.has(card.id));
  const pool = freshCards.length > 0 ? freshCards : cards;
  return pool[uniformRandomIndex(pool.length, randomUint32)]!;
}

/**
 * Exact recent-card exclusion remains authoritative. Within that pool, avoid
 * the two most recently served acting categories whenever another category is
 * available so semantically similar prompts do not cluster.
 */
export function selectPrototypeActCard(
  cards: readonly PrototypeActCard[],
  recentCardIds: ReadonlySet<string>,
  previousCardIds: readonly string[],
  randomUint32: () => number = secureRandomUint32,
): PrototypeActCard {
  const recentCategories = new Set(
    previousCardIds
      .slice(0, 2)
      .map((cardId) => cards.find((card) => card.id === cardId)?.primaryCategory)
      .filter((category): category is PrototypeActCardCategory => category !== undefined),
  );
  const freshCards = cards.filter((card) => !recentCardIds.has(card.id));
  const basePool = freshCards.length > 0 ? freshCards : cards;
  const cadencePool = basePool.filter((card) => !recentCategories.has(card.primaryCategory));
  return selectPrototypeCard(
    cadencePool.length > 0 ? cadencePool : basePool,
    new Set<string>(),
    randomUint32,
  );
}

/**
 * Exact recent-card exclusion remains authoritative. Within that pool, avoid
 * the two most recently served balance categories whenever another category
 * is available so closely related dilemmas do not cluster.
 */
export function selectPrototypeBalanceCard(
  cards: readonly PrototypeBalanceCard[],
  recentCardIds: ReadonlySet<string>,
  previousCardIds: readonly string[],
  randomUint32: () => number = secureRandomUint32,
): PrototypeBalanceCard {
  const recentCategories = new Set(
    previousCardIds
      .slice(0, 2)
      .map((cardId) => cards.find((card) => card.id === cardId)?.primaryCategory)
      .filter((category): category is PrototypeBalanceCardCategory => category !== undefined),
  );
  const freshCards = cards.filter((card) => !recentCardIds.has(card.id));
  const basePool = freshCards.length > 0 ? freshCards : cards;
  const cadencePool = basePool.filter((card) => !recentCategories.has(card.primaryCategory));
  return selectPrototypeCard(
    cadencePool.length > 0 ? cadencePool : basePool,
    new Set<string>(),
    randomUint32,
  );
}
