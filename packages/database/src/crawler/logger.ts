const timestamp = () => new Date().toISOString();

/** 크롤러·스케줄러 로그 (컨테이너 stdout). */
export const crawlerLogger = {
  info: (msg: string, meta?: Record<string, unknown>) =>
    console.log(`[${timestamp()}] INFO  ${msg}`, meta ?? ""),
  warn: (msg: string, meta?: Record<string, unknown>) =>
    console.warn(`[${timestamp()}] WARN  ${msg}`, meta ?? ""),
  error: (msg: string, meta?: Record<string, unknown>) =>
    console.error(`[${timestamp()}] ERROR ${msg}`, meta ?? ""),
};
