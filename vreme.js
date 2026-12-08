'use strict';

(() => {
    const unavailable = 'Vremenski podaci trenutno nisu dostupni.';
    const loading = 'Učitavamo vremenske podatke…';
    const dayFormat = new Intl.DateTimeFormat('sr-Latn', {
        timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'numeric'
    });
    const stayFormat = new Intl.DateTimeFormat('sr-Latn-RS', {
        timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'
    });
    const numberFormat = new Intl.NumberFormat('sr-Latn', { maximumFractionDigits: 0 });
    const form = document.querySelector('#booking-form');
    const { arrival, departure } = form.elements;
    const hero = document.querySelector('#hero-weather');
    const status = document.querySelector('#weather-status');
    const facts = document.querySelector('#weather-facts');
    const outlook = document.querySelector('#weather-days');
    const stay = document.querySelector('#stay-weather');
    const stayStatus = document.querySelector('#stay-weather-status');
    const stayDates = document.querySelector('#stay-dates');
    const stayDays = document.querySelector('#stay-weather-days');
    let state = 'loading';
    let daily = [];

    // WMO kodovi koje vraća serverska ruta.
    const conditions = [
        [[0], 'sun', 'Vedro'],
        [[1], 'partly', 'Pretežno vedro'],
        [[2], 'partly', 'Delimično oblačno'],
        [[3], 'cloud', 'Oblačno'],
        [[45, 48], 'fog', 'Magla'],
        [[51, 53, 55], 'rain', 'Rosulja'],
        [[56, 57], 'rain', 'Ledena rosulja'],
        [[61, 63, 65], 'rain', 'Kiša'],
        [[66, 67], 'rain', 'Ledena kiša'],
        [[71, 73, 75, 77], 'snow', 'Sneg'],
        [[80, 81, 82], 'rain', 'Pljuskovi'],
        [[85, 86], 'snow', 'Snežni pljuskovi'],
        [[95], 'storm', 'Grmljavina'],
        [[96, 99], 'storm', 'Grmljavina s gradom']
    ];

    function condition(code, isDay = 1) {
        const match = conditions.find(([codes]) => codes.includes(code));
        if (!match) return [null, ''];
        const [, icon, label] = match;
        if (isDay === 0 && code <= 1) return ['moon', label];
        if (isDay === 0 && code === 2) return ['cloud', label];
        return [icon, label];
    }

    function weatherIcon(name) {
        const namespace = 'http://www.w3.org/2000/svg';
        const icon = document.createElementNS(namespace, 'svg');
        const use = document.createElementNS(namespace, 'use');
        icon.setAttribute('class', 'line-icon');
        icon.setAttribute('aria-hidden', 'true');
        use.setAttribute('href', '#icon-' + name);
        icon.append(use);
        return icon;
    }

    function makeDay(day) {
        const item = document.createElement('li');
        const date = document.createElement('time');
        date.dateTime = day.date;
        date.textContent = dayFormat.format(new Date(day.date + 'T00:00:00Z'));
        item.append(date);

        const [icon, description] = condition(day.code);
        if (icon) item.append(weatherIcon(icon));
        if (description) {
            const label = document.createElement('span');
            label.className = 'weather-description';
            label.textContent = description;
            item.append(label);
        }
        const low = Number.isFinite(day.minimum) ? numberFormat.format(day.minimum) : null;
        const high = Number.isFinite(day.maximum) ? numberFormat.format(day.maximum) : null;
        if (low !== null || high !== null) {
            const temperature = document.createElement('strong');
            const label = [low !== null ? 'Najniža ' + low : null, high !== null ? 'Najviša ' + high : null].filter(Boolean).join(', ');
            temperature.textContent = low !== null && high !== null ? low + ' / ' + high + ' °C' : label + ' °C';
            temperature.setAttribute('aria-label', label + ' stepeni Celzijusa');
            item.append(temperature);
        }
        if (Number.isFinite(day.precipitation)) {
            const precipitation = document.createElement('small');
            precipitation.textContent = 'Padavine ' + numberFormat.format(day.precipitation) + '%';
            item.append(precipitation);
        }
        return item;
    }

    function renderStay() {
        const valid = arrival.value && departure.value && arrival.validity.valid &&
            departure.validity.valid && departure.value > arrival.value;
        stay.hidden = !valid;
        if (!valid) return;
        stayDates.textContent = stayFormat.formatRange(new Date(arrival.value), new Date(departure.value));
        stayDays.hidden = true;
        stayDays.replaceChildren();
        if (state !== 'ready') {
            stayStatus.textContent = state === 'loading' ? loading : unavailable;
            return;
        }

        // Prognoza uključuje i dan odlaska zbog planiranja puta.
        const coverage = daily.filter(day => day.date >= arrival.value && day.date <= departure.value);
        if (!coverage.length) {
            stayStatus.textContent = 'Prognoza će biti dostupna bliže datumu dolaska';
            return;
        }
        const total = (Date.parse(departure.value) - Date.parse(arrival.value)) / 86400000 + 1;
        stayStatus.textContent = coverage.length < total
            ? 'Prognoza za ostale dane biće dostupna bliže dolasku'
            : 'Od dana dolaska do dana odlaska.';
        stayDays.append(...coverage.map(makeDay));
        stayDays.hidden = false;
    }

    function readDays(data) {
        if (!Array.isArray(data?.time)) return [];
        return data.time.map((date, index) => ({
            date,
            code: data.weather_code?.[index],
            minimum: data.temperature_2m_min?.[index],
            maximum: data.temperature_2m_max?.[index],
            precipitation: data.precipitation_probability_max?.[index]
        })).filter(day => [day.code, day.minimum, day.maximum, day.precipitation].some(Number.isFinite));
    }

    function renderCurrent(current, sunset) {
        const [icon, description] = condition(current?.weather_code, current?.is_day);
        const temperature = Number.isFinite(current?.temperature_2m) ? numberFormat.format(current.temperature_2m) + ' °C' : '';
        const text = [temperature, description].filter(Boolean).join(' · ');
        if (text) {
            hero.replaceChildren();
            hero.append(weatherIcon(icon || 'temperature'));
            hero.append(document.createTextNode(text));
        }
        status.replaceChildren();
        if (temperature) {
            const reading = document.createElement('strong');
            reading.textContent = temperature;
            status.append(reading);
        }
        status.append(document.createTextNode(description || (temperature ? '' : unavailable)));

        // Serverska ruta vraća lokalno vreme za lokaciju prognoze.
        const details = [
            ['#weather-feels', Number.isFinite(current?.apparent_temperature) ? numberFormat.format(current.apparent_temperature) + ' °C' : ''],
            ['#weather-wind', Number.isFinite(current?.wind_speed_10m) ? numberFormat.format(current.wind_speed_10m) + ' km/h' : ''],
            ['#weather-sunset', typeof sunset === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(sunset) ? sunset.slice(11, 16) : '']
        ];
        for (const [selector, value] of details) {
            const field = facts.querySelector(selector);
            field.textContent = value;
            field.parentElement.hidden = !value;
        }
        facts.hidden = !details.some(([, value]) => value);
    }

    function renderOutlook(days = []) {
        if (days.length) {
            outlook.append(...days.map(makeDay));
            return;
        }
        const empty = document.createElement('li');
        empty.className = 'weather-empty';
        empty.textContent = 'Nema podataka za naredne dane.';
        outlook.append(empty);
    }

    async function loadWeather() {
        status.textContent = loading;
        renderStay();
        try {
            const response = await fetch('/api/vreme', { signal: AbortSignal.timeout(6500) });
            if (!response.ok) throw new Error(unavailable);
            const result = await response.json();
            daily = readDays(result.daily);
            const today = result.current?.time?.slice(0, 10) || result.daily?.time?.[0];
            const sunsetIndex = result.daily?.time?.indexOf(today);
            renderCurrent(result.current, result.daily?.sunset?.[sunsetIndex]);
            const upcoming = daily.filter(day => day.date >= today).slice(0, 3);
            renderOutlook(upcoming);
            state = daily.length ? 'ready' : 'error';
        } catch {
            status.textContent = unavailable;
            renderOutlook();
            state = 'error';
        }
        renderStay();
    }

    form.addEventListener('input', event => {
        if (event.target === arrival || event.target === departure) renderStay();
    });
    form.addEventListener('show-stay-weather', renderStay);
    // Pokreni odvojeno od kritičnih resursa i provere dostupnosti.
    if (document.readyState === 'complete') loadWeather();
    else window.addEventListener('load', loadWeather, { once: true });
})();
