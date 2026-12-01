import { prisma } from "./db";

// SMS yuborish: Eskiz.uz (O'zbekistondagi SMS xizmati). Sozlamalar Vercel'da:
//   ESKIZ_EMAIL, ESKIZ_PASSWORD  - my.eskiz.uz kabinetidagi login va parol
//   ESKIZ_FROM                   - yuboruvchi nomi (berilmasa "4546", Eskiz'ning umumiy raqami)
// Eskiz faqat kabinetda tasdiqlangan matnni yuboradi: smsText() dagi matnni shablon sifatida tasdiqlatib oling.
// Token 30 kun amal qiladi; har safar login qilmaslik uchun bazadagi Setting jadvalida saqlanadi.
const BASE = "https://notify.eskiz.uz/api";
const TOKEN_KEY = "eskiz_token";

export const smsEnabled = () => !!(process.env.ESKIZ_EMAIL && process.env.ESKIZ_PASSWORD);

// Matn Eskiz kabinetida ("Mening matnlarim") tasdiqlangan shablon bilan harfma-harf bir xil bo'lishi shart:
//   Black Rent Car: kirish kodi %d. Uni hech kimga bermang.
// Shuning uchun til qaysi bo'lishidan qat'i nazar bitta matn yuboriladi.
export function smsText(code: string) {
  return `Black Rent Car: kirish kodi ${code}. Uni hech kimga bermang.`;
}

async function login(): Promise<string | null> {
  const fd = new FormData();
  fd.append("email", process.env.ESKIZ_EMAIL ?? "");
  fd.append("password", process.env.ESKIZ_PASSWORD ?? "");
  const res = await fetch(`${BASE}/auth/login`, { method: "POST", body: fd });
  if (!res.ok) {
    console.error("Eskiz login xatosi", res.status, await res.text().catch(() => ""));
    return null;
  }
  const data = (await res.json().catch(() => ({}))) as { data?: { token?: string } };
  const token = data.data?.token ?? null;
  if (token) await prisma.setting.upsert({ where: { key: TOKEN_KEY }, create: { key: TOKEN_KEY, value: token }, update: { value: token } }).catch(() => {});
  return token;
}

async function send(token: string, phone: string, text: string) {
  const fd = new FormData();
  fd.append("mobile_phone", phone.replace(/\D/g, ""));
  fd.append("message", text);
  fd.append("from", process.env.ESKIZ_FROM || "4546");
  return fetch(`${BASE}/message/sms/send`, { method: "POST", body: fd, headers: { Authorization: `Bearer ${token}` } });
}

/** true = SMS navbatga qo'yildi. Xato bo'lsa false (sababi server logida). */
export async function sendSms(phone: string, text: string): Promise<boolean> {
  if (!smsEnabled()) return false;
  try {
    let token = (await prisma.setting.findUnique({ where: { key: TOKEN_KEY } }))?.value ?? (await login());
    if (!token) return false;
    let res = await send(token, phone, text);
    if (res.status === 401) {
      token = await login();
      if (!token) return false;
      res = await send(token, phone, text);
    }
    if (!res.ok) console.error("Eskiz SMS xatosi", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (e) {
    console.error("SMS yuborilmadi", e);
    return false;
  }
}
