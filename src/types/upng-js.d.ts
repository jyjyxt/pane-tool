declare module 'upng-js' {
  interface UpngApi {
    encode(
      imgs: ArrayBuffer[],
      w: number,
      h: number,
      cnum: number,
      dels?: number[],
    ): ArrayBuffer
  }
  const UPNG: UpngApi
  export default UPNG
}
