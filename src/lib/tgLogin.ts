import { createHash, randomBytes } from "crypto";
import { prisma } from "./db";
import { createOtp } from "./otp";

// Kirish kodini SMS o'rniga Telegram bot orqali yuborish (bepul, ro'yxatdan o'tish shart emas).
//
// 1) Ilova /api/auth/otp/send ga raqam yuboradi.
//    - Raqam oldin botda tasdiqlangan bo'lsa (TelegramLink), kod darhol o'sha chatga ketadi.
//    - Aks holda bir martalik havola qaytadi: t.me/<bot>?start=<token>
// 2) Mijoz botni ochadi, "Raqamni yuborish" tugmasini bosadi (o'z kontakti, Telegram tasdiqlagan raqam).
// 3) Raqam ilovadagisi bilan bir xil bo'lsa bot 6 xonali kodni yuboradi. Kod /api/auth/otp/verify da tekshiriladi.
//
// Sozlash: Vercel'da faqat TELEGRAM_BOT_TOKEN (bron xabarlari uchun ishlatilayotgan bot ham bo'ladi).
// Webhook birinchi so'rovda avtomatik o'rnatiladi.

export const TG_LOGIN_TTL_MS = 10 * 60_000;
const API = () => `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}`;

export const telegramEnabled = () => !!process.env.TELEGRAM_BOT_TOKEN;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const hashToken = (token: string) => sha(`${process.env.ADMIN_SECRET ?? ""}:tg:${token}`);

/** Telegram webhook so'rovlarini tekshirish uchun maxfiy satr (faqat A-Z a-z 0-9 _ -) */
export const webhookSecret = () => sha(`${process.env.ADMIN_SECRET ?? ""}:tg-webhook:${process.env.TELEGRAM_BOT_TOKEN ?? ""}`).slice(0, 48);

export async function tg<T = unknown>(method: string, body: object): Promise<{ ok: boolean; result?: T; description?: string }> {
  try {
    const res = await fetch(`${API()}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return (await res.json().catch(() => ({ ok: false }))) as { ok: boolean; result?: T };
  } catch (e) {
    console.error("Telegram API xatosi", method, e);
    return { ok: false };
  }
}

let botName: string | null = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") || null;
/** Botning @username'i (t.me havolasi uchun). Bir marta getMe bilan olinadi */
export async function botUsername() {
  if (botName) return botName;
  const r = await tg<{ username?: string }>("getMe", {});
  botName = r.result?.username ?? null;
  return botName;
}

let hookChecked = "";
/**
 * Webhook'ni shu saytga yo'naltiradi (bir marta, keyin Setting'da eslab qolinadi).
 * NEXT_PUBLIC_SITE_URL berilmasa so'rov kelgan domen ishlatiladi.
 */
export async function ensureWebhook(origin: string, force = false) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || origin).replace(/\/+$/, "");
  if (!/^https:\/\//.test(base)) return; // Telegram faqat https'ga yuboradi (lokalda o'tkazib yuboramiz)
  const url = `${base}/api/telegram/webhook`;
  const want = `${url}#${webhookSecret().slice(0, 8)}`;
  if (!force) {
    if (hookChecked === want) return;
    const saved = await prisma.setting.findUnique({ where: { key: "tg_webhook" } });
    if (saved?.value === want) { hookChecked = want; return; }
  }
  const r = await tg("setWebhook", { url, secret_token: webhookSecret(), allowed_updates: ["message"], drop_pending_updates: true });
  if (!r.ok) return console.error("Telegram webhook o'rnatilmadi", r.description);
  hookChecked = want;
  await prisma.setting.upsert({ where: { key: "tg_webhook" }, create: { key: "tg_webhook", value: want }, update: { value: want } });
}

/** Raqam bo'yicha oxirgi tasdiqlangan chat (yo'q bo'lsa null) */
export const linkedChat = async (phone: string) =>
  (await prisma.telegramLink.findFirst({ where: { phone }, orderBy: { updatedAt: "desc" } }))?.chatId ?? null;

/** Bir martalik havola uchun token yaratadi */
export async function createLoginToken(phone: string, ipHash: string) {
  const token = randomBytes(18).toString("base64url"); // 24 belgi, Telegram start parametri uchun mos
  await prisma.telegramLogin.create({ data: { tokenHash: hashToken(token), phone, ipHash, expiresAt: new Date(Date.now() + TG_LOGIN_TTL_MS) } });
  return token;
}

export const codeText = (code: string, locale: string) =>
  locale === "ru"
    ? `🔐 Код для входа в <b>Black Rent Car</b>:\n\n<code>${code}</code>\n\nВведите его в приложении. Действует 5 минут. Никому не сообщайте этот код.`
    : locale === "en"
      ? `🔐 Your <b>Black Rent Car</b> sign-in code:\n\n<code>${code}</code>\n\nEnter it in the app. Valid for 5 minutes. Don't share it with anyone.`
      : `🔐 <b>Black Rent Car</b> ilovasiga kirish kodi:\n\n<code>${code}</code>\n\nUni ilovaga kiriting. 5 daqiqa amal qiladi. Kodni hech kimga bermang.`;

/** Kod yaratib Telegram chatga yuboradi. false = yuborilmadi */
export async function sendCodeToChat(chatId: string, phone: string, ipHash: string, locale: string) {
  const code = await createOtp(phone, ipHash);
  const r = await tg("sendMessage", { chat_id: chatId, text: codeText(code, locale), parse_mode: "HTML", reply_markup: { remove_keyboard: true } });
  if (!r.ok) {
    // Mijoz botni bloklagan bo'lishi mumkin: bog'lanishni o'chiramiz, keyingi safar havola beriladi
    console.error("Telegram kod yuborilmadi", r.description);
    await prisma.telegramLink.deleteMany({ where: { chatId } }).catch(() => {});
  }
  return r.ok;
}

// ---- Bot (webhook) ----

type TgMessage = {
  chat: { id: number; type: string };
  from?: { id: number; language_code?: string };
  text?: string;
  contact?: { phone_number: string; user_id?: number };
};

const say = (chatId: string, text: string, extra: object = {}) => tg("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", ...extra });

const botText = (lang: string) => {
  const ru = lang.startsWith("ru");
  if (lang.startsWith("en")) return {
    share: "📱 Share my number",
    ask: "Hello! To get your <b>Black Rent Car</b> sign-in code, tap the button below and share your phone number.",
    expired: "This link has expired. Go back to the app and tap \"Get code\" again.",
    notOwn: "Please share <b>your own</b> contact with the button below.",
    mismatch: (p: string) => `Your Telegram number (${p}) differs from the number in the app. Enter the number your Telegram is registered to.`,
    onlyUz: "For now only Uzbekistan numbers (+998) can sign in.",
    linked: "✅ Number confirmed. Now tap \"Get code\" in the app and the code will arrive here.",
    failed: "Couldn't send the code. Try again in a minute.",
    rate: "Too many codes requested. Try again in an hour.",
    help: "This bot sends sign-in codes for the Black Rent Car app. Open the app → Profile → Sign in.",
  };
  return {
    share: ru ? "📱 Отправить мой номер" : "📱 Raqamimni yuborish",
    ask: ru
      ? "Здравствуйте! Чтобы получить код для входа в приложение <b>Black Rent Car</b>, нажмите кнопку ниже и отправьте свой номер телефона."
      : "Assalomu alaykum! <b>Black Rent Car</b> ilovasiga kirish kodini olish uchun pastdagi tugmani bosing va telefon raqamingizni yuboring.",
    expired: ru
      ? "Ссылка устарела. Вернитесь в приложение и нажмите «Получить код» ещё раз."
      : "Havola eskirgan. Ilovaga qaytib, \"Kod olish\" tugmasini qayta bosing.",
    notOwn: ru ? "Отправьте, пожалуйста, <b>свой</b> контакт кнопкой ниже." : "Iltimos, pastdagi tugma orqali <b>o'z</b> raqamingizni yuboring.",
    mismatch: (p: string) => ru
      ? `Номер вашего Telegram (${p}) не совпадает с номером в приложении. Введите в приложении номер, на который зарегистрирован Telegram.`
      : `Telegram raqamingiz (${p}) ilovaga yozilgan raqamdan farq qiladi. Ilovada Telegram ochilgan raqamni kiriting.`,
    onlyUz: ru ? "Пока вход доступен только для номеров Узбекистана (+998)." : "Hozircha faqat O'zbekiston raqamlari (+998) bilan kirish mumkin.",
    linked: ru
      ? "✅ Номер подтверждён. Теперь нажмите «Получить код» в приложении, и код придёт сюда."
      : "✅ Raqam tasdiqlandi. Endi ilovada \"Kod olish\" ni bosing, kod shu yerga keladi.",
    failed: ru ? "Не удалось отправить код. Попробуйте ещё раз через минуту." : "Kodni yuborib bo'lmadi. Bir daqiqadan keyin qayta urinib ko'ring.",
    rate: ru ? "Слишком много кодов. Попробуйте через час." : "Juda ko'p kod so'raldi. Bir soatdan keyin urinib ko'ring.",
    help: ru
      ? "Этот бот отправляет коды для входа в приложение Black Rent Car. Откройте приложение → Профиль → Войти."
      : "Bu bot Black Rent Car ilovasiga kirish kodlarini yuboradi. Ilovani oching → Profil → Kirish.",
  };
};

const localPhone = (p: string) => `+998 ${p.slice(4, 6)} ${p.slice(6, 9)} ${p.slice(9, 11)} ${p.slice(11, 13)}`;

export async function handleUpdate(msg: TgMessage) {
  if (msg.chat.type !== "private") return;
  const chatId = String(msg.chat.id);
  const lang = msg.from?.language_code ?? "uz";
  const T = botText(lang);
  const shareKb = { reply_markup: { keyboard: [[{ text: T.share, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } };

  // /start <token>: ilovadagi "Kod olish" tugmasidan kelgan
  const start = msg.text?.match(/^\/start(?:@\w+)?(?:\s+([A-Za-z0-9_-]{10,64}))?/);
  if (start) {
    const token = start[1];
    if (!token) return say(chatId, `${T.help}\n\n${T.ask}`, shareKb);
    const row = await prisma.telegramLogin.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) return say(chatId, T.expired);
    await prisma.telegramLogin.update({ where: { id: row.id }, data: { chatId } });
    // Shu chat bu raqamni oldin tasdiqlagan bo'lsa kontakt so'ramaymiz
    const link = await prisma.telegramLink.findUnique({ where: { chatId } });
    if (link?.phone === row.phone) return finish(chatId, row.id, row.phone, row.ipHash, lang, T);
    return say(chatId, T.ask, shareKb);
  }

  if (msg.contact) {
    // Faqat o'z kontakti: Telegram raqamni o'zi tasdiqlagan
    if (!msg.contact.user_id || msg.contact.user_id !== msg.from?.id) return say(chatId, T.notOwn, shareKb);
    const digits = msg.contact.phone_number.replace(/\D/g, "");
    if (!/^998\d{9}$/.test(digits)) return say(chatId, T.onlyUz, { reply_markup: { remove_keyboard: true } });
    const phone = `+${digits}`;
    await prisma.telegramLink.upsert({ where: { chatId }, create: { chatId, phone }, update: { phone } });

    const pending = await prisma.telegramLogin.findFirst({
      where: { chatId, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    if (!pending) return say(chatId, T.linked, { reply_markup: { remove_keyboard: true } });
    if (pending.phone !== phone) return say(chatId, T.mismatch(localPhone(phone)), { reply_markup: { remove_keyboard: true } });
    return finish(chatId, pending.id, phone, pending.ipHash, lang, T);
  }

  return say(chatId, T.help);
}

async function finish(chatId: string, loginId: string, phone: string, ipHash: string, lang: string, T: ReturnType<typeof botText>) {
  const { count } = await prisma.telegramLogin.updateMany({ where: { id: loginId, usedAt: null }, data: { usedAt: new Date() } });
  if (!count) return; // Telegram bir xabarni ikki marta yuborgan
  const perPhone = await prisma.otpCode.count({ where: { phone, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
  if (perPhone >= 5) return say(chatId, T.rate, { reply_markup: { remove_keyboard: true } });
  const ok = await sendCodeToChat(chatId, phone, ipHash, lang.startsWith("ru") ? "ru" : lang.startsWith("en") ? "en" : "uz");
  if (!ok) await say(chatId, T.failed);
}

/** Eski tokenlarni tozalash (1 kundan eski) */
export const cleanupTgLogins = () => prisma.telegramLogin.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 86_400_000) } } });

// ---- Telegram Gateway (botsiz) ----
// Kod to'g'ridan-to'g'ri raqam egasining Telegram'iga "Verification Codes" chatiga keladi: botga kirish shart emas.
// gateway.telegram.org da Telegram raqam bilan kirib, Settings'dan API token olinadi -> TELEGRAM_GATEWAY_TOKEN.
// Narx: 1 kod ~0.01$ (balans Fragment orqali to'ldiriladi). O'z raqamingizga yuborish bepul.
export const gatewayEnabled = () => !!process.env.TELEGRAM_GATEWAY_TOKEN;

/** Kodni Telegram Gateway orqali yuboradi. false = yuborilmadi (raqamda Telegram yo'q, balans tugagan va h.k.) */
export async function sendViaGateway(phone: string, ipHash: string) {
  const code = await createOtp(phone, ipHash);
  try {
    const res = await fetch("https://gatewayapi.telegram.org/sendVerificationMessage", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.TELEGRAM_GATEWAY_TOKEN}` },
      body: JSON.stringify({ phone_number: phone, code, ttl: 300 }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!data.ok) console.error("Telegram Gateway xatosi", data.error);
    return !!data.ok;
  } catch (e) {
    console.error("Telegram Gateway yuborilmadi", e);
    return false;
  }
}
