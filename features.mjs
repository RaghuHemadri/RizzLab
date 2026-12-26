// Shared tokenization for training and inference.
const filler = new Set(
  'a about am an and are around as at be been by can could did do does for from get getting had has have he help her him his how i if im in into is it its just like me my of on or our she should some someone something that the their them they this to us was we what when who why will with would you'.split(
    ' ',
  ),
)
export function features(text) {
  const tokens = (
    text
      .toLowerCase()
      .replace(/[’']/g, '')
      .match(/[a-z0-9]+/g) || []
  ).filter((s) => !filler.has(s))
  const stem = (s) =>
    s.length < 5
      ? s
      : s
          .replace(/ies$/, 'y')
          .replace(/(ing|ed|es|s)$/, '')
          .replace(/(.)\1$/, '$1')
  const words = tokens.map(stem)
  const pairs = words.slice(1).map((v, i) => words[i] + ' ' + v)
  const grams = words.flatMap((t) =>
    Array.from({ length: Math.max(0, t.length - 2) }, (_, i) => ':' + t.slice(i, i + 3)),
  )
  return [...new Set([...words, ...pairs, ...grams])]
}
