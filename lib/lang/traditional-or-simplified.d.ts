declare module 'traditional-or-simplified' {
  interface DetectResult {
    inputLength: number;
    simplifiedCharacters: number;
    traditionalCharacters: number;
    detectedCharacters: 'simplified' | 'traditional' | 'unknown';
    detectionRate: number;
  }

  export function isSimplified(str: string): boolean;
  export function isTraditional(str: string): boolean;
  export function detect(str: string): DetectResult | undefined;
}
