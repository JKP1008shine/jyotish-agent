# Jyotish Agent

A free, open-source astrology agent that runs entirely in the browser – ready to host on GitHub Pages.

Enter a **name** and **date of birth** (time and place are optional) and it will:

- cast a **Vedic kundli** (sidereal, Lahiri ayanamsa) as a North Indian chart, plus **Navamsa (D9)** and a **Western wheel**
- list planets with sign, degree, house, nakshatra, retrograde and dignity
- show the **panchang** at birth (vara, tithi, paksha, yoga)
- compute the **Vimshottari dasha** timeline and the current mahadasha / antardasha
- show **today's transits (gochar)** from the Moon sign, Sade Sati and Tara bala
- detect common yogas (Gajakesari, Budhaditya, Mahapurusha, Kemadruma) and Mangal dosha
- answer questions in a chat ("career", "marriage", "today", "dasha", "Sade Sati", …)
- copy a full chart summary to paste into ChatGPT or Claude for open-ended readings

If the time or place of birth is missing, the houses are counted from the Moon sign (Chandra lagna). The page also warns you if the Moon changed nakshatra during that day.

## Accuracy

| Part | Source |
|---|---|
| Planet positions | [Astronomy Engine](https://github.com/cosinekitty/astronomy) 2.1.19 (MIT), based on VSOP87 and NOVAS and tested against JPL Horizons. Accurate to within 1 arcminute. |
| Ayanamsa | Lahiri, using the Swiss Ephemeris epoch value and IAU 2006 precession |
| Rahu / Ketu | True or mean node (Meeus) |
| Birth place | OpenStreetMap Nominatim (down to villages) and GeoNames via Open-Meteo, searched together. The time zone comes from the exact coordinates. |
| Time zones | The browser's IANA database, including historical offsets such as India's 1942–45 war time |

The [Swiss Ephemeris](https://github.com/aloistr/swisseph) is the most precise open-source engine (used by Jagannatha Hora, Kerykeion and astro.com). It is AGPL-licensed and native code, so it can't run on a static page without a build step. At this site's 1′ accuracy, a sign or nakshatra only changes in rare edge cases.

## Deploy on GitHub Pages

1. Create a new public repository on GitHub, for example `jyotish-agent`.
2. Upload every file in this folder (`index.html`, `style.css`, `engine.js`, `knowledge.js`, `app.js`, `.nojekyll`, `README.md`, `LICENSE`).
3. Go to **Settings → Pages**. Under *Build and deployment* choose **Deploy from a branch**, then select the `main` branch and the `/ (root)` folder, and click **Save**.
4. After a minute the site is live at `https://<your-username>.github.io/jyotish-agent/`.

You can also push from the command line:

```bash
git init && git add . && git commit -m "Jyotish Agent"
git branch -M main
git remote add origin https://github.com/<your-username>/jyotish-agent.git
git push -u origin main
```

## Customise

- `knowledge.js` – the interpretation texts, nakshatra keywords and city list. Edit freely.
- `app.js` – the chat intents (the `intents` array), the drawing code and the tables.
- `engine.js` – the calculations.

All data stays in the visitor's browser. Saved profiles use `localStorage`, and city search calls the free Open-Meteo geocoding API.

*Astrology is a cultural and reflective tradition, not a science. Don't use it instead of medical, legal or financial advice.*
