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

## Ilovada akkauntga kirish (SMS kod)

Mijoz ilovada telefon raqamini kiritadi, unga 6 xonali SMS kod keladi. Kirgach bronlari va hujjatlari
akkauntda saqlanadi: boshqa telefondan kirsa ham hammasi ko'rinadi. Akkaunt bron qilish uchun shart emas.

1. [my.eskiz.uz](https://my.eskiz.uz) da ro'yxatdan o'ting, balansni to'ldiring.
2. Kabinetda SMS shablonini tasdiqlatib oling (Eskiz faqat tasdiqlangan matnni yuboradi):
   `Black Rent Car: kirish kodi %d. Uni hech kimga bermang.` va ruscha
   `Black Rent Car: kod dlya vhoda %d. Nikomu ne soobshayte.` (matn `src/lib/sms.ts` da).
3. Vercel'ga `ESKIZ_EMAIL`, `ESKIZ_PASSWORD` (va kerak bo'lsa `ESKIZ_FROM`) qo'shing, qayta deploy qiling.
4. Google Play tekshiruvi uchun `OTP_TEST_PHONE` va `OTP_TEST_CODE` bering (shu raqamga SMS ketmaydi, kod doim shu).

Himoya: kod 5 daqiqa amal qiladi, 5 ta noto'g'ri urinishdan keyin yaroqsiz, bir raqamga daqiqasiga 1 ta va
soatiga 5 ta kod. Bazada kodning o'zi emas, hash'i saqlanadi. Har qurilmaning o'z kaliti bor: bir telefondan
chiqish boshqasiga ta'sir qilmaydi.

## Telegram bildirishnoma

1. Telegramda [@BotFather](https://t.me/BotFather) orqali bot yarating va tokenni `TELEGRAM_BOT_TOKEN` ga yozing.
2. Egasi botga `/start` yozadi.
3. `https://api.telegram.org/bot<TOKEN>/getUpdates` dan `chat.id` ni olib `TELEGRAM_CHAT_ID` ga yozing.

## Mijozdan kutilayotgan ma'lumotlar

Narxlar, ijara shartlari, Telegram username va ofis manzili hali yo'q. Narxlarni admin paneldan,
kontaktlarni `src/lib/site.ts` dan, shartlarni `src/lib/i18n.ts` dan o'zgartirish mumkin.
