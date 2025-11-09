import express from "express";

const app = express();
const PORT = 3000;

const NOMINATIM_HEADERS = {
  "User-Agent": "SijaintiInfoDemo/1.0 (contact: example@example.com)"
};

function pickCityFromAddress(address = {}) {
  return (
    address.city ||
    address.town ||
    address.village ||
    address.municipality ||
    address.state ||
    address.county ||
    null
  );
}

app.get("/", (_req, res) => {
  res.send("Sijainti-info API on käynnissä 🚀  Kokeile: /location-info?lat=63.096&lon=21.616");
});

app.get("/location-info", async (req, res) => {
  const lat = req.query.lat;
  const lon = req.query.lon;

  //  Tarkista parametrit
  if (!lat || !lon || isNaN(parseFloat(lat)) || isNaN(parseFloat(lon))) {
    return res.status(400).json({ error: "Anna kelvolliset lat ja lon -parametrit, esim. ?lat=63.096&lon=21.616" });
  }

  try {
    // Nominatim – paikkakunta ja maa
    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&format=json&zoom=10&addressdetails=1`;

    const nomResp = await fetch(nominatimUrl, { headers: NOMINATIM_HEADERS });
    if (!nomResp.ok) {
      throw new Error(`Nominatim error: ${nomResp.status}`);
    }
    const nomData = await nomResp.json();
    const address = nomData.address || {};
    const city = pickCityFromAddress(address);
    const country = address.country || null;

    if (!city) {
      // Jos ei löydy kaupunkia
      return res.status(404).json({ error: "Kaupunkia ei voitu päätellä näistä koordinaateista." });
    }

    // Open-Meteo – lämpötila nyt
    const openMeteoUrl = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,weather_code`;

    const weatherResp = await fetch(openMeteoUrl);
    if (!weatherResp.ok) {
      throw new Error(`Open-Meteo error: ${weatherResp.status}`);
    }
    const weatherData = await weatherResp.json();
    const temperature = weatherData?.current?.temperature_2m ?? null;
    const weatherCode = weatherData?.current?.weather_code ?? null;

    // Wikipedia 
    // Käytetään Nominatimin kaupunginimeä. Kodifioidaan välit ja erikoismerkit.
    const wikiTitle = encodeURIComponent(city);
    const wikiUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${wikiTitle}`;
    let description = "No description available";

    try {
      const wikiResp = await fetch(wikiUrl, { headers: { "User-Agent": NOMINATIM_HEADERS["User-Agent"] } });
      if (wikiResp.ok) {
        const wikiData = await wikiResp.json();
        if (wikiData?.extract) {
          description = wikiData.extract;
        }
      }
      // Jos 404, pidetään "No description available"
    } catch (e) {
      // Wikipedia-virhe ei kaada koko pyyntöä – vain kuvaus jää puuttumaan
    }

    //  Yhdistetty vastaus
    return res.json({
      city,
      country, 
      temperature,
      weather_code: weatherCode,
      description,
      coordinates: {
        lat: parseFloat(lat),
        lon: parseFloat(lon)
      }
    });
  } catch (error) {
    // Virheenkäsittely
    console.error(error);
    return res.status(500).json({ error: "Virhe haettaessa dataa" });
  }
});

app.listen(PORT, () => {
  console.log(`Serveri kuuntelee: http://localhost:${PORT}`);
});
