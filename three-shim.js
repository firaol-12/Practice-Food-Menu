// mind-ar 1.2.5 imports `sRGBEncoding`, which newer three.js versions removed.
// The renderer ignores the value it is assigned, so a placeholder constant is enough.
export * from 'three'
export const sRGBEncoding = 3001
