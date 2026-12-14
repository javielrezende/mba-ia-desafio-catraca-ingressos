/** Gancho de inicialização do Next.js: inicia o worker do gateway simulado no runtime Node. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startPaymentWorker } = await import("./server/gateway/worker");
    startPaymentWorker();
  }
}
