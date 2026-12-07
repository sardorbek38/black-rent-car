import type { Locale } from "@/lib/i18n";

// Maxfiylik siyosati matni (sayt va Android ilova uchun bitta). O'zgarsa, `updated` sanasini ham yangilang.
type Section = { title: string; text?: string; list?: string[] };
type Privacy = { title: string; updated: string; lead: string; sections: Section[] };

const uz: Privacy = {
  title: "Maxfiylik siyosati",
  updated: "Oxirgi yangilanish: 2026-yil 7-dekabr",
  lead:
    "Ushbu siyosat Black Rent Car (Toshkent) sayti va \"Black Rent Car\" Android ilovasi qanday ma'lumotlarni yig'ishi, nima uchun ishlatishi va qanday himoya qilishini tushuntiradi. Sayt yoki ilovadan foydalanib, siz shu siyosatga rozilik bildirasiz.",
  sections: [
    {
      title: "1. Qanday ma'lumotlarni yig'amiz",
      text: "Faqat siz o'zingiz kiritgan yoki yuklagan ma'lumotlarni olamiz:",
      list: [
        "ism va telefon raqami (bron qilishda va akkauntga kirishda);",
        "tanlangan avtomobil, olish va qaytarish sanasi hamda vaqti, olish usuli va yetkazish manzili, izoh;",
        "haydovchilik guvohnomasi va pasport surati, agar ularni ilovada yuklasangiz (bronni tasdiqlash uchun);",
        "avtomobil haqidagi sharh: ism, baho va matn (agar sharh qoldirsangiz);",
        "bildirishnoma tokeni (bildirishnomalarga ruxsat bersangiz, bron holati haqida xabar yuborish uchun);",
        "ilova tili.",
      ],
    },
    {
      title: "2. Akkaunt va kirish kodi",
      text: "Ilovaga telefon raqamingiz bilan kirasiz. Bir martalik kirish kodi shu raqamga bog'langan Telegram akkauntingizga Telegram orqali yuboriladi. Kodning o'zi saqlanmaydi, faqat shifrlangan (hash) ko'rinishi 5 daqiqa saqlanadi. Ilovadan akkauntsiz ham bron qilish mumkin.",
    },
    {
      title: "3. Qurilma ruxsatlari",
      list: [
        "Kamera va galereya: faqat siz hujjat suratini yuklashni tanlaganingizda.",
        "Bildirishnomalar: faqat siz ruxsat bersangiz.",
        "Joylashuv (GPS), kontaktlar, mikrofon va boshqa ruxsatlar so'ralmaydi.",
      ],
    },
    {
      title: "4. Nimalarni yig'maymiz",
      list: [
        "To'lov kartasi ma'lumotlari: ilova orqali to'lov qilinmaydi.",
        "Reklama identifikatorlari: reklama, analitika va kuzatuv (tracking) xizmatlari ishlatilmaydi.",
      ],
    },
    {
      title: "5. Ma'lumotlardan qanday foydalanamiz",
      text: "Ma'lumotlaringiz faqat bronni ko'rib chiqish va tasdiqlash, siz bilan bog'lanish, bron holati haqida xabar berish va ijara xizmatini ko'rsatish uchun ishlatiladi. Biz ularni sotmaymiz, ijaraga bermaymiz va reklama uchun boshqalarga bermaymiz.",
    },
    {
      title: "6. Ma'lumotlar qayerda saqlanadi va kimga uzatiladi",
      list: [
        "Barcha ma'lumotlar himoyalangan (HTTPS) ulanish orqali yuboriladi va xizmat ko'rsatuvchilarning bulut serverlarida (Vercel, Neon) saqlanadi.",
        "Hujjat suratlari alohida yopiq omborda saqlanadi va faqat kompaniya xodimlariga ko'rinadi.",
        "Yangi bron haqidagi xabar kompaniya menejeriga Telegram bot orqali yuboriladi.",
        "Bildirishnomalar Expo va Google Firebase Cloud Messaging xizmatlari orqali yetkaziladi.",
        "Ma'lumotlarga faqat Black Rent Car xodimlari parol bilan himoyalangan boshqaruv paneli orqali kira oladi.",
        "Qonunda belgilangan hollarda vakolatli davlat organlariga taqdim etilishi mumkin.",
      ],
    },
    {
      title: "7. Qurilmangizda saqlanadigan ma'lumotlar",
      text: "Sayt tanlangan tilni eslab qolish uchun \"lang\" cookie faylidan foydalanadi. Ilova esa profil, sevimli mashinalar, bronlar ro'yxati, tanlangan til va avtomobillar ro'yxatini qurilmangizda saqlaydi. Ilovani o'chirsangiz, bular ham o'chadi.",
    },
    {
      title: "8. Saqlash muddati",
      text: "Bron ma'lumotlari ijara xizmatini ko'rsatish va hisob yuritish uchun zarur bo'lgan muddatgacha saqlanadi. Bronga biriktirilmagan hujjat suratlari 1 kundan keyin avtomatik o'chiriladi.",
    },
    {
      title: "9. Akkaunt va ma'lumotlarni o'chirish",
      text: "Ilovada Profil → \"Akkauntni o'chirish\" ni bosing: profilingiz, hujjatlaringiz va akkauntingiz serverdan o'chiriladi. Shuningdek, quyidagi aloqa kanallari orqali ham o'chirishni so'rashingiz mumkin. Batafsil: /uz/delete-account sahifasi.",
    },
    {
      title: "10. Sizning huquqlaringiz",
      text: "O'zbekiston Respublikasining \"Shaxsga doir ma'lumotlar to'g'risida\"gi Qonuniga muvofiq, siz o'zingiz haqingizdagi ma'lumotlarni bilish, tuzatish yoki o'chirishni talab qilish huquqiga egasiz. So'rovingiz 30 kun ichida bajariladi.",
    },
    {
      title: "11. Bolalar",
      text: "Xizmatimiz haydovchilik guvohnomasiga ega bo'lgan voyaga yetgan shaxslar uchun mo'ljallangan. Biz 18 yoshga to'lmaganlardan ataylab ma'lumot yig'maymiz.",
    },
    {
      title: "12. Siyosatdagi o'zgarishlar",
      text: "Siyosat o'zgarsa, yangi matn shu sahifada e'lon qilinadi va yuqoridagi sana yangilanadi.",
    },
  ],
};

const ru: Privacy = {
  title: "Политика конфиденциальности",
  updated: "Последнее обновление: 7 декабря 2026 г.",
  lead:
    "Эта политика объясняет, какие данные сайт Black Rent Car (Ташкент) и Android-приложение «Black Rent Car» собирают, зачем они нужны и как защищены. Пользуясь сайтом или приложением, вы соглашаетесь с этой политикой.",
  sections: [
    {
      title: "1. Какие данные мы собираем",
      text: "Только те данные, которые вы сами вводите или загружаете:",
      list: [
        "имя и номер телефона (при бронировании и входе в аккаунт);",
        "выбранный автомобиль, дата и время получения и возврата, способ получения и адрес доставки, комментарий;",
        "фото водительского удостоверения и паспорта, если вы загружаете их в приложении (для подтверждения брони);",
        "отзыв об автомобиле: имя, оценка и текст (если вы оставляете отзыв);",
        "токен уведомлений (если вы разрешили уведомления, чтобы сообщать о статусе брони);",
        "язык приложения.",
      ],
    },
    {
      title: "2. Аккаунт и код входа",
      text: "Вход в приложение выполняется по номеру телефона. Одноразовый код приходит через Telegram в аккаунт Telegram, привязанный к этому номеру. Сам код не хранится, его хеш хранится 5 минут. Забронировать можно и без аккаунта.",
    },
    {
      title: "3. Разрешения устройства",
      list: [
        "Камера и галерея: только когда вы сами решаете загрузить фото документа.",
        "Уведомления: только с вашего разрешения.",
        "Геолокация (GPS), контакты, микрофон и другие разрешения не запрашиваются.",
      ],
    },
    {
      title: "4. Что мы не собираем",
      list: [
        "Данные банковских карт: оплата в приложении не производится.",
        "Рекламные идентификаторы: реклама, аналитика и сервисы отслеживания не используются.",
      ],
    },
    {
      title: "5. Как мы используем данные",
      text: "Данные используются только для обработки и подтверждения брони, связи с вами, уведомлений о статусе брони и оказания услуги аренды. Мы не продаём их, не сдаём в аренду и не передаём третьим лицам для рекламы.",
    },
    {
      title: "6. Где хранятся данные и кому передаются",
      list: [
        "Все данные передаются по защищённому соединению (HTTPS) и хранятся на облачных серверах поставщиков (Vercel, Neon).",
        "Фото документов хранятся в отдельном закрытом хранилище и доступны только сотрудникам компании.",
        "Уведомление о новой брони отправляется менеджеру компании через Telegram-бот.",
        "Уведомления доставляются через сервисы Expo и Google Firebase Cloud Messaging.",
        "Доступ к данным есть только у сотрудников Black Rent Car через защищённую паролем панель управления.",
        "В случаях, предусмотренных законом, данные могут быть переданы уполномоченным государственным органам.",
      ],
    },
    {
      title: "7. Данные на вашем устройстве",
      text: "Сайт использует cookie-файл «lang», чтобы запомнить язык. Приложение хранит на устройстве профиль, избранные машины, список броней, язык и список автомобилей. Они удаляются вместе с приложением.",
    },
    {
      title: "8. Срок хранения",
      text: "Данные бронирования хранятся столько, сколько нужно для оказания услуги и учёта. Фото документов, не привязанные к брони, автоматически удаляются через 1 день.",
    },
    {
      title: "9. Удаление аккаунта и данных",
      text: "В приложении откройте Профиль → «Удалить аккаунт»: профиль, документы и аккаунт будут удалены с сервера. Также можно запросить удаление по контактам ниже. Подробнее: страница /ru/delete-account.",
    },
    {
      title: "10. Ваши права",
      text: "В соответствии с Законом Республики Узбекистан «О персональных данных» вы вправе узнать, исправить или потребовать удалить свои данные. Запрос выполняется в течение 30 дней.",
    },
    {
      title: "11. Дети",
      text: "Сервис предназначен для совершеннолетних с водительским удостоверением. Мы сознательно не собираем данные лиц младше 18 лет.",
    },
    {
      title: "12. Изменения политики",
      text: "При изменении политики новый текст публикуется на этой странице, а дата выше обновляется.",
    },
  ],
};

export const privacy: Record<Locale, Privacy> = { uz, ru };
