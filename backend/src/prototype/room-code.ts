/**
 * Crockford Base32 without the ambiguous I, L, O, or U characters.
 * Playtest rooms use four characters.
 */
export const PROTOTYPE_ROOM_CODE_ALPHABET =
  "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const PROTOTYPE_ROOM_CODE_LENGTH = 4;

export function isPrototypeRoomCode(value: string): boolean {
  return value.length === PROTOTYPE_ROOM_CODE_LENGTH &&
    [...value].every((character) =>
      PROTOTYPE_ROOM_CODE_ALPHABET.includes(character),
    );
}
