# Travel Advisor

Explore a destination by map, find restaurants, stays and attractions, check the current weather, and save a shortlist on this device. London, Paris, Rome and Amsterdam include city picks that work when live place search is unavailable. The project uses React, TypeScript, Vite, Tailwind CSS and Leaflet.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

## Deploy to Netlify

The existing Netlify project can accept a ZIP of the contents of `dist/` on its **Deploys** page. To enable continuous deployment, link the GitHub repository from that project’s **Project configuration → Developer settings → Continuous deployment**. Netlify uses `netlify.toml` for the build command and output directory. The build includes `_headers` for the site's content security policy and other browser controls. No API keys or environment variables are required.

## Data and credentials

- The map uses [OpenStreetMap](https://www.openstreetmap.org/copyright) tiles. A live places search returns a sample of restaurants, hotels and museums from OpenStreetMap within about 1.6 km of the map centre. City picks and live results have no ratings or reviews.
- Destination and place searches use [Photon](https://github.com/komoot/photon). Current conditions use [Open-Meteo](https://open-meteo.com/). These public instances have usage limits. The Open-Meteo free endpoint is for noncommercial use.
- The browser requests location only after **Use my location** is selected. The approximate location is used for map, places and weather requests. Saved places stay in local browser storage.
- Review usage and retire legacy Google Maps and RapidAPI credentials after migrating any other applications that still use them. [Google Maps credential guidance](https://developers.google.com/maps/api-security-best-practices)

The London banner in `src/london-hero.jpg` is an AI-generated illustration of Westminster at blue hour, created with the built-in OpenAI image generation tool.

<details>
<summary>London banner generation prompt</summary>

Photorealistic editorial travel photography for a London city guide website hero. A wide landscape view of Westminster and the Elizabeth Tower at blue hour from across the Thames, photographed from a plausible position on the opposite bank, river, bridge and illuminated Gothic architecture on the right half. Blue sky into warm peach twilight, elegant dark navy shadows and amber windows, natural reflections and a subtle classic film look. The left third is primarily quiet darker sky and river for legible white hero text added by the application. Clean high-quality photography, no lettering or graphic elements, no watermark. Wide landscape framing intended for a 3.4:1 panoramic crop with landmark kept close to the vertical centre.

</details>
