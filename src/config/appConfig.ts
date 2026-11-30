/**
 * Environment & API configuration matching BoloSplit iOS AppConfig.
 */

export const AppConfig = {
  /** Live Render backend URL. */
  productionBaseURL: 'https://bolosplit.onrender.com',

  /**
   * Local FastAPI server URL for simulator/emulator testing:
   * - iOS Simulator: http://127.0.0.1:8000
   * - Android Emulator: http://10.0.2.2:8000
   * - Physical device on same Wi-Fi: http://<YOUR_PC_LAN_IP>:8000
   */
  localBaseURL: 'http://127.0.0.1:8000',

  /** Active backend base URL (override via EXPO_PUBLIC_API_BASE_URL when needed). */
  get baseURL(): string {
    const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
    return envUrl && envUrl.length > 0 ? envUrl.replace(/\/+$/, '') : this.productionBaseURL;
  },

  /** 60s timeout accommodates Render free-tier cold starts and Gemini AI latency. */
  requestTimeoutMs: 60_000,

  defaultCurrency: 'INR',
} as const;
