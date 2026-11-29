declare module 'mammoth' {
  interface ExtractResult {
    value: string
    messages: unknown[]
  }
  export function extractRawText(input: { arrayBuffer: ArrayBuffer }): Promise<ExtractResult>
  const mammoth: { extractRawText: typeof extractRawText }
  export default mammoth
}
