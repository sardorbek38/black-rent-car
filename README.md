# Black Rent Car

Toshkentdagi Black Rent Car avtomobil ijarasi uchun sayt, bron tizimi va admin panel.
Texnik topshiriq: [TZ.md](TZ.md). Dizayn: Google Stitch maketi asosida.

## Imkoniyatlar

- O'zbek (`/uz`) va rus (`/ru`) tillari
- Bosh sahifa, avtopark (filtr va saralash), mashina sahifasi, narxlar, ijara shartlari, aloqa
- Bron so'rovi: forma, tekshiruv, spamdan himoya, rahmat sahifasi va kvitansiya
- Yangi bron haqida egasiga Telegram xabar
- Admin panel (`/admin`): bronlar va holatlari, mashinalar, narxlar
- Mobil ilova uchun ochiq API: `GET /api/cars`, `GET /api/cars/:slug`, `POST /api/bookings`

## Texnologiyalar

Next.js 15 (App Router, TypeScript), Tailwind CSS 4, Prisma 6, PostgreSQL. Hosting: Vercel.

## Lokal ishga tushirish

```bash
npm install
cp .env.example .env      # DATABASE_URL, ADMIN_PASSWORD, ADMIN_SECRET ni to'ldiring
npm run db:push           # jadvallarni yaratadi
npm run db:seed           # 8 ta mashinani qo'shadi
npm run dev               # http://localhost:3000
```

## Vercel'ga joylash

1. Vercel'da GitHub repodan yangi loyiha yarating (Add New → Project → `black-rent-car`).
2. Loyihada **Storage → Create Database → Neon** ni tanlang va loyihaga ulang. `DATABASE_URL` avtomatik qo'shiladi.
3. **Settings → Environment Variables** ga qo'shing: `ADMIN_PASSWORD`, `ADMIN_SECRET` (30+ belgili tasodifiy satr),
   `NEXT_PUBLIC_SITE_URL` (masalan `https://black-rent-car.vercel.app`).
   Admin'dan mashina rasmini yuklash uchun **Storage → Create → Blob** (Public, Frankfurt), "Add a read-write token"
   belgisini qo'yib loyihaga ulang: `BLOB_READ_WRITE_TOKEN` avtomatik qo'shiladi.
   Mijozlar bron paytida yuklaydigan prava/pasport suratlari ham shu store'ga taxmin qilib bo'lmaydigan yo'l bilan
   yoziladi; havola hech kimga berilmaydi, admin suratni faqat kirgan holda `/api/admin/documents/<id>` orqali ko'radi.
   Yanada qattiqroq himoya uchun alohida **Private** Blob store yarating va uning tokenini
   `DOCS_BLOB_READ_WRITE_TOKEN` nomi bilan qo'shing: shunda suratni havola bilan ham ochib bo'lmaydi.
4. **Deployments → Redeploy**. Build paytida `vercel-build` jadvallarni yaratadi va 8 ta mashinani qo'shadi
   (mavjud ma'lumotlar o'zgarmaydi).
5. Keyingi har bir `main` ga push avtomatik deploy bo'ladi.

## Ilovada akkauntga kirish (Telegram orqali kod)

Mijoz ilovada telefon raqamini kiritadi va 6 xonali kodni **Telegram botimizdan** oladi (SMS emas: bepul,
ro'yxatdan o'tish shart emas). Kirgach bronlari va hujjatlari akkauntda saqlanadi: boshqa telefondan kirsa
ham hammasi ko'rinadi. Akkaunt bron qilish uchun shart emas.

Qanday ishlaydi:
1. Ilovada "Telegram orqali kod olish" bosiladi: bot bir martalik havola bilan ochiladi (10 daqiqa amal qiladi).
2. Botda "Raqamimni yuborish" bosiladi. Bot faqat mijozning **o'z** kontaktini qabul qiladi (raqamni Telegram
   tasdiqlagan) va u ilovadagi raqam bilan bir xil bo'lsa kodni yuboradi.
3. Keyingi safar shu raqamga kod darhol botga keladi, botni qayta ochish shart emas.

Sozlash: Vercel'da faqat `TELEGRAM_BOT_TOKEN` bo'lsa yetarli (bron xabarlari uchun ishlatiladigan bot). Webhook
birinchi "Kod olish" bosilganda avtomatik o'rnatiladi (`NEXT_PUBLIC_SITE_URL` manziliga). Google Play tekshiruvi
uchun `OTP_TEST_PHONE` va `OTP_TEST_CODE` bering (shu raqamga kod doim shu, Telegram kerak emas).

SMS (ixtiyoriy, zaxira): `TELEGRAM_BOT_TOKEN` berilmasa va `ESKIZ_EMAIL`, `ESKIZ_PASSWORD` berilsa, kod Eskiz.uz
orqali SMS bilan ketadi (`src/lib/sms.ts`).

Himoya: kod 5 daqiqa amal qiladi, 5 ta noto'g'ri urinishdan keyin yaroqsiz, bir raqamga daqiqasiga 1 ta va
soatiga 5 ta kod. Bazada kodning o'zi emas, hash'i saqlanadi. Har qurilmaning o'z kaliti bor: bir telefondan
chiqish boshqasiga ta'sir qilmaydi.

## Telegram bildirishnoma

1. Telegramda [@BotFather](https://t.me/BotFather) orqali bot yarating va tokenni `TELEGRAM_BOT_TOKEN` ga yozing.
2. Egasi botga `/start` yozadi.
3. `https://api.telegram.org/bot<TOKEN>/getUpdates` dan `chat.id` ni olib `TELEGRAM_CHAT_ID` ga yozing
   (buni ilovada kirish ishlatilishidan oldin qiling: webhook o'rnatilgach `getUpdates` ishlamaydi).

## Mijozdan kutilayotgan ma'lumotlar

Narxlar, ijara shartlari, Telegram username va ofis manzili hali yo'q. Narxlarni admin paneldan,
kontaktlarni `src/lib/site.ts` dan, shartlarni `src/lib/i18n.ts` dan o'zgartirish mumkin.
