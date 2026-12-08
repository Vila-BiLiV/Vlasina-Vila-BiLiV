const cacheDuration = 20 * 60 * 1000;
let cached;
let expires = 0;
let pending;

// Zadržava WMO kodove koje koristi postojeći prikaz.
const conditionCodes = new Map([
    [1000, 0], [1003, 2], [1006, 3], [1009, 3], [1030, 45], [1135, 45], [1147, 48],
    [1063, 80], [1066, 85], [1069, 71], [1072, 56], [1087, 95],
    [1150, 51], [1153, 53], [1168, 56], [1171, 57],
    [1180, 61], [1183, 61], [1186, 63], [1189, 63], [1192, 65], [1195, 65],
    [1198, 66], [1201, 67], [1204, 71], [1207, 73],
    [1210, 71], [1213, 71], [1216, 73], [1219, 73], [1222, 75], [1225, 75], [1237, 77],
    [1240, 80], [1243, 81], [1246, 82], [1249, 85], [1252, 86],
    [1255, 85], [1258, 86], [1261, 85], [1264, 86],
    [1273, 95], [1276, 95], [1279, 95], [1282, 95]
]);

function localSunset(date, time) {
    const match = typeof time === 'string' && time.match(/^(0?[1-9]|1[0-2]):([0-5]\d)\s+(AM|PM)$/i);
    if (!match) return null;
    const hours = Number(match[1]) % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0);
    return date + 'T' + String(hours).padStart(2, '0') + ':' + match[2];
}

function adaptWeather(data) {
    const current = data.current;
    const days = Array.isArray(data.forecast?.forecastday)
        ? data.forecast.forecastday.filter(item => /^\d{4}-\d{2}-\d{2}$/.test(item?.date || '')).slice(0, 3)
        : [];
    const values = [
        current?.temp_c, current?.feelslike_c, current?.wind_kph, conditionCodes.get(current?.condition?.code),
        ...days.flatMap(({ day }) => [
            day?.mintemp_c, day?.maxtemp_c, day?.daily_chance_of_rain,
            day?.daily_chance_of_snow, conditionCodes.get(day?.condition?.code)
        ])
    ];
    if (!values.some(Number.isFinite) && !days.some(({ date, astro }) => localSunset(date, astro?.sunset))) {
        throw new Error('Nema vremenskih podataka.');
    }

    const localTime = data.location?.localtime ?? current?.last_updated;
    return {
        timezone: data.location?.tz_id ?? 'Europe/Belgrade',
        current: current ? {
            time: typeof localTime === 'string' ? localTime.replace(' ', 'T') : null,
            temperature_2m: current.temp_c ?? null,
            apparent_temperature: current.feelslike_c ?? null,
            wind_speed_10m: current.wind_kph ?? null,
            weather_code: conditionCodes.get(current.condition?.code) ?? null,
            is_day: current.is_day ?? null
        } : null,
        daily: {
            time: days.map(({ date }) => date),
            weather_code: days.map(({ day }) => conditionCodes.get(day?.condition?.code) ?? null),
            temperature_2m_min: days.map(({ day }) => day?.mintemp_c ?? null),
            temperature_2m_max: days.map(({ day }) => day?.maxtemp_c ?? null),
            precipitation_probability_max: days.map(({ day }) => {
                const chances = [day?.daily_chance_of_rain, day?.daily_chance_of_snow].filter(Number.isFinite);
                return chances.length ? Math.max(...chances) : null;
            }),
            sunset: days.map(({ date, astro }) => localSunset(date, astro?.sunset))
        }
    };
}

export async function getWeather() {
    const key = process.env.WEATHER_API_KEY?.trim();
    if (!key) throw new Error('WEATHER_API_KEY nedostaje.');
    if (cached && expires > Date.now()) return cached;
    if (pending) return pending;

    const params = new URLSearchParams({ key, q: '42.70,22.33', days: '3' });
    pending = (async () => {
        const response = await fetch('https://api.weatherapi.com/v1/forecast.json?' + params, {
            signal: AbortSignal.timeout(5000),
            redirect: 'error'
        });
        if (!response.ok) throw new Error('WeatherAPI.com nije dostupan.');
        cached = adaptWeather(await response.json());
        expires = Date.now() + cacheDuration;
        return cached;
    })();
    try {
        return await pending;
    } finally {
        pending = undefined;
    }
}

export default async function weatherHandler(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        res.statusCode = 405;
        res.end(JSON.stringify({ error: 'Metod nije podržan.' }));
        return;
    }
    try {
        const weather = await getWeather();
        const remaining = Math.max(0, Math.floor((expires - Date.now()) / 1000));
        res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=' + remaining);
        res.end(JSON.stringify(weather));
    } catch {
        res.statusCode = 503;
        res.end(JSON.stringify({ error: 'Vremenski podaci trenutno nisu dostupni.' }));
    }
}
