// app.json ustiga: Firebase fayli (google-services.json) qo'shilgan bo'lsa, Android push uchun ulaymiz.
// Fayl yo'q bo'lsa ilova oddiygidek yig'iladi, faqat push token olinmaydi.
const fs = require("fs");
const path = require("path");

module.exports = ({ config }) => {
  const file = "./google-services.json";
  if (!fs.existsSync(path.join(__dirname, file))) return config;
  return { ...config, android: { ...config.android, googleServicesFile: file } };
};
