"use strict";

/* ------------------------------------------------------------------
   Live Weather Dashboard
   Data source: Open-Meteo (free, no API key)
------------------------------------------------------------------- */

/* ---------- Config: keep every URL and limit in one place ---------- */
const CONFIG = {
  geocodeUrl: "https://geocoding-api.open-meteo.com/v1/search",
  forecastUrl: "https://api.open-meteo.com/v1/forecast",
  storageKey: "weather-dashboard:last-city",
  minChars: 2,
  maxChars: 60,
  suggestMinChars: 3,
  suggestDelayMs: 400,
  forecastDays: 5,
};

/* ---------- Weather codes (WMO) -> label + icon name ---------- */
const WEATHER_CODES = {
  0: { label: "Clear", icon: "sun" },
  1: { label: "Mostly clear", icon: "sun" },
  2: { label: "Partly cloudy", icon: "partly" },
  3: { label: "Overcast", icon: "cloud" },
  45: { label: "Fog", icon: "fog" },
  48: { label: "Freezing fog", icon: "fog" },
  51: { label: "Light drizzle", icon: "rain" },
  53: { label: "Drizzle", icon: "rain" },
  55: { label: "Heavy drizzle", icon: "rain" },
  56: { label: "Freezing drizzle", icon: "rain" },
  57: { label: "Freezing drizzle", icon: "rain" },
  61: { label: "Light rain", icon: "rain" },
  63: { label: "Rain", icon: "rain" },
  65: { label: "Heavy rain", icon: "rain" },
  66: { label: "Freezing rain", icon: "rain" },
  67: { label: "Freezing rain", icon: "rain" },
  71: { label: "Light snow", icon: "snow" },
  73: { label: "Snow", icon: "snow" },
  75: { label: "Heavy snow", icon: "snow" },
  77: { label: "Snow grains", icon: "snow" },
  80: { label: "Rain showers", icon: "rain" },
  81: { label: "Rain showers", icon: "rain" },
  82: { label: "Violent showers", icon: "rain" },
  85: { label: "Snow showers", icon: "snow" },
  86: { label: "Heavy snow showers", icon: "snow" },
  95: { label: "Thunderstorm", icon: "storm" },
  96: { label: "Thunderstorm, hail", icon: "storm" },
  99: { label: "Thunderstorm, hail", icon: "storm" },
};

const UNKNOWN_WEATHER = { label: "Unknown", icon: "cloud" };

const describe = (code) => WEATHER_CODES[code] || UNKNOWN_WEATHER;

/* ---------- Icons: static SVG markup (no user text goes in here) ---------- */
const CLOUD = '<path d="M16 28h18a7 7 0 0 0 0-14 10 10 0 0 0-19 3A6 6 0 0 0 16 28z"/>';

const ICONS = {
  sun: '<circle cx="24" cy="24" r="8"/><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11 11l3.5 3.5M33.5 33.5L37 37M11 37l3.5-3.5M33.5 14.5L37 11"/>',
  partly: '<circle cx="16" cy="15" r="6"/><path d="M16 3v3M4 15h3M7.5 6.5l2 2M24.5 6.5l-2 2"/><g transform="translate(5 10)">' + CLOUD + "</g>",
  cloud: '<g transform="translate(0 6)">' + CLOUD + "</g>",
  rain: CLOUD + '<path d="M18 34l-2 6M26 34l-2 6M34 34l-2 6"/>',
  snow: CLOUD + '<circle cx="18" cy="36" r="1.5"/><circle cx="26" cy="40" r="1.5"/><circle cx="34" cy="36" r="1.5"/>',
  storm: CLOUD + '<path d="M27 30l-6 8h7l-5 9"/>',
  fog: '<path d="M10 14h28M6 22h36M10 30h28M14 38h20"/>',
};

function makeIcon(name) {
  const wrapper = document.createElement("template");
  wrapper.innerHTML =
    '<svg class="icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" ' +
    'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (ICONS[name] || ICONS.cloud) +
    "</svg>";
  return wrapper.content.firstElementChild;
}

/* ---------- DOM references ---------- */
const form = document.getElementById("form");
const input = document.getElementById("city");
const button = document.getElementById("submit");
const statusEl = document.getElementById("status");
const currentEl = document.getElementById("current");
const forecastEl = document.getElementById("forecast");
const suggestions = document.getElementById("suggestions");

/* ---------- Small helpers ---------- */

/** Create an element and set its text safely with textContent. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Errors with a message that is safe to show to the user. */
class AppError extends Error {}

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function saveCity(name) {
  try { localStorage.setItem(CONFIG.storageKey, name); } catch (_) { /* storage may be blocked */ }
}

function loadCity() {
  try { return localStorage.getItem(CONFIG.storageKey) || ""; } catch (_) { return ""; }
}

/* ---------- Status area: idle, loading, error, success ---------- */
function setStatus(message, kind = "") {
  statusEl.textContent = message;
  statusEl.className = "status" + (kind ? " " + kind : "");
}

function setBusy(isBusy) {
  button.disabled = isBusy;
  input.disabled = isBusy;
  form.setAttribute("aria-busy", String(isBusy));
}

/* ---------- Validation ---------- */
function validateCity(raw) {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) return { error: "Type a city name to search." };
  if (name.length < CONFIG.minChars) return { error: "Enter at least " + CONFIG.minChars + " characters." };
  if (name.length > CONFIG.maxChars) return { error: "City names are limited to " + CONFIG.maxChars + " characters." };
  if (!/^[\p{L}\p{M}][\p{L}\p{M}\s.,'’-]*$/u.test(name)) {
    return { error: "Use letters only. Numbers and symbols are not city names." };
  }
  return { name };
}

/* ---------- Data layer ---------- */

/** fetch + response.ok check + JSON parse, with friendly errors. */
async function fetchJson(url, failureMessage) {
  let res;
  try {
    res = await fetch(url);
  } catch (_) {
    throw new AppError("Network problem. Check your internet connection and try again.");
  }
  if (!res.ok) throw new AppError(failureMessage);
  try {
    return await res.json();
  } catch (_) {
    throw new AppError(failureMessage);
  }
}

async function searchCities(name, count = 1) {
  const url =
    CONFIG.geocodeUrl + "?count=" + count + "&language=en&format=json&name=" + encodeURIComponent(name);
  const data = await fetchJson(url, "The city search service is not responding. Try again shortly.");
  return data.results || [];
}

async function findCity(name) {
  const results = await searchCities(name, 1);
  if (!results.length) {
    throw new AppError("City not found. Check the spelling or try a larger nearby city.");
  }
  const c = results[0];
  return { name: c.name, region: c.admin1 || "", country: c.country || "", lat: c.latitude, lon: c.longitude };
}

async function getWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: "temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    forecast_days: CONFIG.forecastDays,
    timezone: "auto",
  });
  const data = await fetchJson(
    CONFIG.forecastUrl + "?" + params.toString(),
    "Could not load the forecast. Try again shortly."
  );
  if (!data.current || !data.daily) throw new AppError("The forecast came back incomplete. Try again.");
  return data;
}

/* ---------- Rendering ---------- */
const round = (n) => Math.round(n);

function renderCurrent(city, weather) {
  const info = describe(weather.current.weather_code);
  const place = [city.name, city.region, city.country].filter(Boolean).join(", ");

  const text = el("div");
  text.append(el("p", "place", place));

  const temp = el("p", "temp", String(round(weather.current.temperature_2m)));
  temp.append(el("small", "", "°C"));
  text.append(temp);
  text.append(el("p", "cond", info.label));

  const facts = el("ul", "facts");
  facts.append(el("li", "", "Humidity " + round(weather.current.relative_humidity_2m) + "%"));
  facts.append(el("li", "", "Wind " + round(weather.current.wind_speed_10m) + " km/h"));
  text.append(facts);

  currentEl.replaceChildren(makeIcon(info.icon), text);
  currentEl.hidden = false;
}

function renderForecast(weather) {
  const d = weather.daily;
  const weekMin = Math.min(...d.temperature_2m_min);
  const weekMax = Math.max(...d.temperature_2m_max);
  const span = weekMax - weekMin || 1;

  const cards = d.time.map((dateStr, i) => {
    const info = describe(d.weather_code[i]);
    const date = new Date(dateStr + "T00:00:00");
    const lo = d.temperature_2m_min[i];
    const hi = d.temperature_2m_max[i];

    const card = el("article", "day");
    card.append(
      el("p", "name", i === 0 ? "Today" : date.toLocaleDateString("en-IN", { weekday: "short" })),
      el("p", "date", date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })),
      makeIcon(info.icon),
      el("p", "label", info.label)
    );

    const range = el("div", "range");
    range.setAttribute("role", "img");
    range.setAttribute("aria-label", "Low " + round(lo) + " degrees, high " + round(hi) + " degrees Celsius");

    const bottomPct = ((lo - weekMin) / span) * 100;
    const topPct = ((hi - weekMin) / span) * 100;

    const fill = el("div", "fill");
    fill.style.bottom = bottomPct + "%";
    fill.style.height = Math.max(topPct - bottomPct, 3) + "%";

    const maxLabel = el("span", "max", round(hi) + "°");
    maxLabel.style.bottom = Math.max(topPct, 8) + "%";
    const minLabel = el("span", "min", round(lo) + "°");
    minLabel.style.bottom = Math.min(bottomPct, 92) + "%";

    range.append(el("div", "track"), fill, maxLabel, minLabel);
    card.append(range);
    return card;
  });

  forecastEl.replaceChildren(...cards);
}

function clearResults() {
  currentEl.hidden = true;
  currentEl.replaceChildren();
  forecastEl.replaceChildren();
}

/* ---------- Main flow ---------- */
let requestId = 0; // ignore stale responses if a newer search started

async function loadWeatherFor(rawName) {
  const check = validateCity(rawName);
  if (check.error) {
    input.classList.add("invalid");
    setStatus(check.error, "error");
    input.focus();
    return;
  }
  input.classList.remove("invalid");

  const myRequest = ++requestId;
  setBusy(true);
  setStatus("Loading weather for " + check.name + "...", "loading");

  try {
    const city = await findCity(check.name);
    const weather = await getWeather(city.lat, city.lon);
    if (myRequest !== requestId) return;

    renderCurrent(city, weather);
    renderForecast(weather);
    saveCity(city.name);
    setStatus("Updated just now for " + city.name + ".");
  } catch (err) {
    if (myRequest !== requestId) return;
    clearResults();
    setStatus(err instanceof AppError ? err.message : "Something went wrong. Please try again.", "error");
  } finally {
    if (myRequest === requestId) {
      setBusy(false);
      input.focus();
    }
  }
}

/* ---------- Events ---------- */
form.addEventListener("submit", (e) => {
  e.preventDefault();
  loadWeatherFor(input.value);
});

input.addEventListener("input", () => input.classList.remove("invalid"));

/* Debounced suggestions: waits for a pause in typing before calling the API */
let suggestId = 0;
const fetchSuggestions = debounce(async (text) => {
  const check = validateCity(text);
  if (check.error || check.name.length < CONFIG.suggestMinChars) {
    suggestions.replaceChildren();
    return;
  }
  const myId = ++suggestId;
  try {
    const results = await searchCities(check.name, 5);
    if (myId !== suggestId) return;
    const options = results.map((c) => {
      const opt = document.createElement("option");
      opt.value = c.name;
      opt.label = [c.name, c.admin1, c.country].filter(Boolean).join(", ");
      return opt;
    });
    suggestions.replaceChildren(...options);
  } catch (_) {
    suggestions.replaceChildren(); // suggestions are optional, so fail quietly
  }
}, CONFIG.suggestDelayMs);

input.addEventListener("input", () => fetchSuggestions(input.value));

/* ---------- Start-up: restore the last city ---------- */
const lastCity = loadCity();
if (lastCity) {
  input.value = lastCity;
  loadWeatherFor(lastCity);
}
