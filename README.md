# Live Weather Dashboard

A weather website that searches for any city and shows its live temperature, an icon for current conditions and a 5-day forecast. Built with plain HTML, CSS and JavaScript using the Fetch API and `async/await`. No framework and no API key.

**Live app:** https://vinaypurud.github.io/Live-Weather-Dashboard-with-Fetch-API/


**Code:** https://github.com/vinaypurud/Live-Weather-Dashboard-with-Fetch-API

> InternCircle | Fullstack Web Development | Project 04

## Features

- Search any city by name, with debounced suggestions while typing
- Current temperature, conditions, humidity and wind
- 5-day forecast with a daily low-to-high temperature bar
- Clear messages for every state: idle, loading, empty input, invalid input, city not found, network problem and success
- Search button and input are disabled while a request is running
- Remembers the last searched city using `localStorage`
- Responsive layout (cards stack as rows on phones) and automatic dark mode
- Keyboard accessible, with a live status region for screen readers

## Tech

| Part | Choice |
| --- | --- |
| Markup and styling | HTML5, CSS (custom properties, grid, media queries) |
| Logic | Vanilla JavaScript (ES2020), `fetch`, `async/await` |
| Data | [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api) and [Forecast API](https://open-meteo.com/en/docs) |
| Hosting | GitHub Pages |

## Project structure

```
weather-dashboard/
├── index.html   # page structure; JavaScript fills the empty containers
├── style.css    # layout, states, responsive rules
├── script.js    # API calls, validation, rendering, state handling
└── README.md
```

## How it works

1. The user submits a city name. The input is trimmed and validated (not empty, 2 to 60 characters, letters only).
2. `findCity()` calls the geocoding API and returns the first match (name, region, country, latitude, longitude). No match throws a "City not found" message.
3. `getWeather()` calls the forecast API with those coordinates and requests current temperature, weather code, humidity, wind and 5 days of weather code, maximum and minimum.
4. A lookup table (`WEATHER_CODES`) turns WMO weather codes into a text label and an icon.
5. The results are built with `document.createElement` and `textContent`, so user-typed text is never inserted as HTML.

## Error handling

| Situation | What the user sees |
| --- | --- |
| Empty input | "Type a city name to search." |
| Too short, too long or invalid characters | A specific message, and the input is outlined in red |
| City not in the results | "City not found. Check the spelling or try a larger nearby city." |
| No internet or request blocked | "Network problem. Check your internet connection and try again." |
| API returns an error status | "The city search service is not responding" or "Could not load the forecast" |
| Unexpected failure | "Something went wrong. Please try again." |

Every request checks `response.ok` before reading JSON. A request counter ignores slow, outdated responses if a newer search has started.

## Run locally

1. Clone the repository: `git clone https://github.com/YOUR-USERNAME/weather-dashboard.git`
2. Open the folder in VS Code.
3. Start it with the **Live Server** extension (right-click `index.html`, then **Open with Live Server**).

## Deploy to GitHub Pages

1. Push the files to a GitHub repository named `weather-dashboard`.
2. Open **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then **Save**.
4. After a minute the site is live at `https://YOUR-USERNAME.github.io/weather-dashboard/`.

## Test checklist

- [ ] Search "Pune" shows current weather and five forecast days
- [ ] Search "asdfghjk" shows "City not found"
- [ ] Submit with an empty box shows the empty-input message
- [ ] Type "12345" shows the invalid-characters message
- [ ] Turn off Wi-Fi (or set the Network tab to Offline) and search to see the network message
- [ ] Reload the page and the last city loads automatically
- [ ] Resize to about 375px wide (or use phone mode in DevTools) and the layout still works

## Possible improvements

- Fahrenheit and Celsius toggle
- Hourly forecast chart
- Search history list
- Use the browser's location with the Geolocation API

## Credits

Weather data by [Open-Meteo.com](https://open-meteo.com/) (free for non-commercial use).
