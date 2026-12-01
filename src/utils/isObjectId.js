/**
 * True when the value looks like a MongoDB ObjectId (24 hexadecimal characters).
 * Stricter than mongoose.isValidObjectId, which also accepts any 12-character string.
 */
export function isObjectId (value) {
  return typeof value === 'string' ? /^[0-9a-f]{24}$/i.test(value) : value?._bsontype === 'ObjectId'
}
