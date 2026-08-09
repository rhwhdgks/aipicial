import {
  GENERATED_PROTOTYPE_ACT_CARDS,
  GENERATED_PROTOTYPE_BAL_CARDS,
  GENERATED_PROTOTYPE_LIAR_CARDS,
  GENERATED_PROTOTYPE_SAL_CARDS,
} from "./cards.generated";

export interface PrototypeCard {
  readonly id: string;
  readonly version: number;
  readonly prompt: string;
}

export interface PrototypeBalanceCard {
  readonly id: string;
  readonly version: number;
  readonly optionA: string;
  readonly optionB: string;
}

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

/** Frozen-PRD candidates used only for private playtesting; launch enablement remains gated. */
export const PROTOTYPE_ACT_CARDS: readonly PrototypeCard[] =
  GENERATED_PROTOTYPE_ACT_CARDS;

/** Frozen-PRD candidates used only for private playtesting; launch enablement remains gated. */
export const PROTOTYPE_LIAR_CARDS: readonly PrototypeLiarCard[] =
  GENERATED_PROTOTYPE_LIAR_CARDS;

/** Frozen-PRD candidates used only for private playtesting; launch enablement remains gated. */
export const PROTOTYPE_BAL_CARDS: readonly PrototypeBalanceCard[] =
  GENERATED_PROTOTYPE_BAL_CARDS;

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
