declare module 'pdfjs-dist' {
  export const GlobalWorkerOptions: { workerSrc: string }
  export function getDocument(src: { url: string } | string): {
    promise: Promise<{
      numPages: number
      getPage: (n: number) => Promise<{
        getViewport: (opts: { scale: number }) => { width: number; height: number }
        render: (opts: {
          canvasContext: CanvasRenderingContext2D
          viewport: { width: number; height: number }
          canvas?: HTMLCanvasElement
        }) => { promise: Promise<void> }
      }>
      destroy: () => Promise<void>
    }>
  }
}
