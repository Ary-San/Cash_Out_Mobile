const fs = require("fs")

// Firebase (google-services.json) es lo que deja a Android recibir notificaciones push.
// El archivo no se sube al repo: en EAS va como variable de tipo archivo
// GOOGLE_SERVICES_JSON; en local, junto a este archivo. Sin el, la app funciona
// igual, solo que sin notificaciones push en Android.
const googleServices = process.env.GOOGLE_SERVICES_JSON ?? (fs.existsSync("./google-services.json") ? "./google-services.json" : undefined)

module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(googleServices ? { googleServicesFile: googleServices } : {}),
  },
})
