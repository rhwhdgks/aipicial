/**
 * New playtest rooms use four decimal digits, including leading zeroes.
 * Existing alphanumeric rooms remain reachable until they expire.
 */
export const PROTOTYPE_ROOM_CODE_ALPHABET = "0123456789";
const LEGACY_ROOM_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const PROTOTYPE_ROOM_CODE_LENGTH = 4;

export function isPrototypeRoomCode(value: string): boolean {
  return value.length === PROTOTYPE_ROOM_CODE_LENGTH &&
    [...value].every((character) =>
      LEGACY_ROOM_CODE_ALPHABET.includes(character),
    );
}
