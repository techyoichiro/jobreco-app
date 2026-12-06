// 未設定なら同じオリジン（Vercel 上の Route Handler）を呼ぶ。
// Cloud Run に戻すときだけ NEXT_PUBLIC_API_URL に元の URL を入れる。
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';