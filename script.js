document.addEventListener('DOMContentLoaded', () => {

    // --- 1. Ambil Elemen DOM ---
    const darkModeToggle = document.getElementById('dark-mode-toggle');
    const searchForm = document.getElementById('search-form');
    const cityInput = document.getElementById('city-input');
    const appContainer = document.getElementById('app-container');
    const weatherDashboard = document.getElementById('weather-dashboard');
    const loader = document.getElementById('loader');

    // --- 2. Logika Dark Mode ---
    darkModeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        try {
            localStorage.setItem('darkMode', document.body.classList.contains('dark-mode'));
        } catch (e) { console.error("Gagal menyimpan preferensi dark mode:", e); }
        updateDarkModeIcon();
    });

    function loadDarkModePreference() {
        try {
            const isDarkMode = localStorage.getItem('darkMode') === 'true';
            if (isDarkMode) document.body.classList.add('dark-mode');
        } catch (e) { console.error("Gagal memuat preferensi dark mode:", e); }
        updateDarkModeIcon();
    }

    function updateDarkModeIcon() {
        const isDark = document.body.classList.contains('dark-mode');
        const iconClass = isDark ? 'fa-sun' : 'fa-moon';
        darkModeToggle.innerHTML = `<i class="fas ${iconClass}"></i>`;
    }

    // --- 3. Logika API Cuaca ---

    async function handleSearch(e) {
        e.preventDefault();
        const city = cityInput.value.trim();
        if (!city) return;
        
        cityInput.value = ''; // Kosongkan input
        await fetchWeather(city);
    }

    async function fetchWeather(city) {
        appContainer.classList.add('loading');
        weatherDashboard.innerHTML = ''; // Kosongkan dashboard
        
        try {
            // 1. Dapatkan koordinat
            const geoData = await getCoordinates(city);
            if (!geoData) throw new Error("City not found.");
            
            const { latitude, longitude, name } = geoData;

            // 2. Dapatkan data cuaca lengkap
            // DIPERBAIKI: 'relativehumidity_2m_mean' -> 'relative_humidity_2m_mean'
            const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&hourly=temperature_2m,weathercode&daily=weathercode,temperature_2m_max,temperature_2m_min,uv_index_max,relative_humidity_2m_mean,windspeed_10m_max&timezone=auto`;
            
            const response = await fetch(weatherUrl);
            if (!response.ok) throw new Error(`Failed to fetch weather data (HTTP ${response.status})`);
            
            const weatherData = await response.json();

            // 3. Render semua modul
            renderCurrentWeather(weatherData, name);
            renderHourlyForecast(weatherData);
            renderDailyForecast(weatherData);
            renderWeatherDetails(weatherData);

        } catch (error) {
            console.error("Fetch weather error:", error);
            let userMessage = error.message;
            if (error.message.includes("Failed to fetch")) {
                userMessage = "Failed to connect to weather service. (Check Ad Blocker or Network)";
            }
            alert(userMessage);
            weatherDashboard.innerHTML = `<p style="text-align: center; color: var(--text-light);">${userMessage}</p>`;
        } finally {
            appContainer.classList.remove('loading');
        }
    }

    async function getCoordinates(city) {
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`;
        try {
            const response = await fetch(geoUrl);
            if (!response.ok) throw new Error("Gagal melakukan geocoding.");
            const data = await response.json();
            if (data.results && data.results.length > 0) {
                const { latitude, longitude, name } = data.results[0];
                return { latitude, longitude, name };
            } else {
                return null;
            }
        } catch (error) {
            console.error("Geocoding Error:", error);
            throw new Error(`Geocoding failed: ${error.message}`);
        }
    }

    // --- 4. Logika Render Modul (Diterjemahkan ke B. Inggris) ---

    function renderCurrentWeather(data, name) {
        const { temperature } = data.current_weather;
        const { description } = getWeatherInfo(data.current_weather.weathercode);
        
        const todayHi = Math.round(data.daily.temperature_2m_max[0]);
        const todayLow = Math.round(data.daily.temperature_2m_min[0]);
        
        const moduleHTML = `
            <section class="weather-module current-weather">
                <h2>${name}</h2>
                <div class="temp">${Math.round(temperature)}°</div>
                <div class="description">${description}</div>
                <div class="hi-low">H:${todayHi}° &nbsp; L:${todayLow}°</div>
            </section>
        `;
        weatherDashboard.innerHTML += moduleHTML;
    }

    function renderHourlyForecast(data) {
        const { time, temperature_2m, weathercode } = data.hourly;
        
        const now = new Date(data.current_weather.time + "Z"); // Tambah 'Z' untuk UTC
        const currentHour = now.getHours();
        
        const startIndex = time.findIndex(t => new Date(t + "Z").getHours() === currentHour);
        
        let hourlyHTML = '';
        for (let i = startIndex; i < startIndex + 24; i++) {
            const hourDate = new Date(time[i] + "Z");
            const hour = hourDate.getHours();
            const { icon } = getWeatherInfo(weathercode[i]);
            
            hourlyHTML += `
                <div class="hour-card">
                    <div class="time">${hour === currentHour ? 'Now' : `${hour}:00`}</div>
                    <i class="fas ${icon} icon"></i>
                    <div class="temp">${Math.round(temperature_2m[i])}°</div>
                </div>
            `;
        }
        
        const moduleHTML = `
            <section class="weather-module hourly-forecast">
                <h3>Hourly Forecast</h3>
                <div class="hourly-scroll">${hourlyHTML}</div>
            </section>
        `;
        weatherDashboard.innerHTML += moduleHTML;
    }

    function renderDailyForecast(data) {
        const { time, weathercode, temperature_2m_max, temperature_2m_min } = data.daily;

        let dailyHTML = '';
        for (let i = 0; i < 7; i++) {
            const date = new Date(time[i]);
            // Gunakan locale 'en-US' untuk B. Inggris
            const dayName = (i === 0) ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'long' });
            
            const { icon } = getWeatherInfo(weathercode[i]);
            const tempMax = Math.round(temperature_2m_max[i]);
            const tempMin = Math.round(temperature_2m_min[i]);

            dailyHTML += `
                <div class="day-card">
                    <div class="day-name">${dayName}</div>
                    <i class="fas ${icon} icon-daily"></i>
                    <div class="temp-daily">
                        ${tempMax}° <span>/ ${tempMin}°</span>
                    </div>
                </div>
            `;
        }
        
        const moduleHTML = `
            <section class="weather-module daily-forecast">
                <h3>7-Day Forecast</h3>
                <div class="daily-list">${dailyHTML}</div>
            </section>
        `;
        weatherDashboard.innerHTML += moduleHTML;
    }

    function renderWeatherDetails(data) {
        // DIPERBAIKI: Menggunakan parameter yang benar
        const uvIndex = data.daily.uv_index_max[0];
        const humidity = Math.round(data.daily.relative_humidity_2m_mean[0]); // Ini dia bug-nya
        const wind = data.daily.windspeed_10m_max[0];
        
        const moduleHTML = `
            <div class="details-grid">
                <section class="weather-module detail-card">
                    <div class="label">UV Index</div>
                    <div class="value">${Math.round(uvIndex)}</div>
                </section>
                <section class="weather-module detail-card">
                    <div class="label">Humidity</div>
                    <div class="value">${humidity}<span class="value-small">%</span></div>
                </section>
                <section class="weather-module detail-card">
                    <div class="label">Wind</div>
                    <div class="value">${Math.round(wind)}<span class="value-small"> km/h</span></div>
                </section>
                <section class="weather-module detail-card">
                    <div class="label">Feels Like</div>
                    <div class="value">${Math.round(data.current_weather.temperature)}°</div>
                </section>
            </div>
        `;
        weatherDashboard.innerHTML += moduleHTML;
    }

    // Fungsi helper untuk menerjemahkan Kode Cuaca (WMO) ke Ikon Font Awesome
    function getWeatherInfo(code) {
        let description = "Clear Sky";
        let icon = "fa-sun"; // Default

        if (code === 0) {
            description = "Clear Sky"; icon = "fa-sun";
        } else if ([1, 2, 3].includes(code)) {
            description = "Cloudy"; icon = "fa-cloud-sun";
        } else if ([45, 48].includes(code)) {
            description = "Fog"; icon = "fa-smog";
        } else if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) {
            description = "Rain"; icon = "fa-cloud-showers-heavy";
        } else if ([56, 57, 66, 67].includes(code)) {
            description = "Freezing Rain"; icon = "fa-icicles";
        } else if ([71, 73, 75, 77, 85, 86].includes(code)) {
            description = "Snow"; icon = "fa-snowflake";
        } else if ([95, 96, 99].includes(code)) {
            description = "Thunderstorm"; icon = "fa-bolt-lightning";
        }
        
        return { description, icon };
    }

    // --- 5. Event Listeners & Inisialisasi ---
    searchForm.addEventListener('submit', handleSearch);

    loadDarkModePreference();
    // Muat data untuk Jakarta saat pertama kali dibuka
    fetchWeather("Jakarta"); 

});