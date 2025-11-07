// RoadWatch Application
class RoadWatchApp {
    constructor() {
        this.map = null;
        this.heatmapLayer = null;
        this.markersLayer = null;
        this.accidentData = [];
        this.filteredData = [];
        this.isHeatmapMode = true;
        
        this.init();
    }

    async init() {
        this.showLoading();
        this.updateLoadingStatus('Initializing map...');
        await this.initMap();
        this.updateLoadingStatus('Loading accident data...');
        await this.loadAccidentData();
        this.updateLoadingStatus('Setting up controls...');
        this.setupEventListeners();
        
        // Check if we need to apply high-risk filter from prediction page
        this.checkAndApplyStoredFilter();
        
        this.updateStats();
        this.updateLoadingStatus('Ready!');
        setTimeout(() => {
            this.hideLoading();
        }, 500);
    }

    // Initialize Leaflet Map
    initMap() {
        // Initialize map centered on US
        this.map = L.map('map').setView([39.8283, -98.5795], 5);

        // Add base tile layer
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 18
        }).addTo(this.map);

        // Create layer groups
        this.markersLayer = L.layerGroup().addTo(this.map);
    }

    // Load and parse accident data
    async loadAccidentData() {
        try {
            // Try to load data from backend API first (real-time)
            await this.loadFromApiOrFallback();
        } catch (error) {
            console.error('Error loading real CSV data, falling back to sample data:', error);
            // Fallback to sample data if CSV loading fails
            this.accidentData = this.generateSampleData(1000);
            this.filteredData = [...this.accidentData];
        }
        
        this.renderData();
    }

    // Try backend API then fallback to CSV parsing
    async loadFromApiOrFallback() {
        // Try backend sample endpoint
            try {
            // Use relative URL so the frontend works whether served locally or via the Flask app
            const resp = await fetch('/accidents/sample?limit=50000');
            if (resp.ok) {
                const data = await resp.json();
                // Map DB documents to frontend shape
                this.accidentData = data.map(d => ({
                    id: d.ID || d._id,
                    lat: d.location && d.location.coordinates ? d.location.coordinates[1] : d.Start_Lat || d.start_lat,
                    lng: d.location && d.location.coordinates ? d.location.coordinates[0] : d.Start_Lng || d.start_lng,
                    severity: d.Severity || d.severity || 2,
                    weather: d.Weather_Condition || d.weather || 'Clear',
                    state: d.State || d.state || 'Unknown',
                    date: d.Start_Time ? new Date(d.Start_Time) : new Date(),
                    description: d.Description || d.description || '',
                    street: d.Street || d.street || '',
                    city: d.City || d.city || 'Unknown',
                    temperature: d.Temperature_F || d.temperature_f || null,
                    visibility: d.Visibility_mi || d.visibility_mi || null
                })).filter(x => x.lat && x.lng);

                console.log(`Loaded ${this.accidentData.length} records from backend API`);
                this.filteredData = [...this.accidentData];
                return;
            }
        } catch (e) {
            console.warn('Backend API not available or returned error, falling back to CSV', e);
        }

        // If API fails, fallback to CSV parsing as before
        await this.loadRealCSVData();
    }

    // Load real CSV data from the US Accidents dataset
    async loadRealCSVData() {
        console.log('Loading real accident data from CSV...');
    const response = await fetch('US_Accidents_Reduced_50000.csv');
        if (!response.ok) {
            throw new Error(`Failed to fetch CSV: ${response.status}`);
        }
        
        const csvText = await response.text();
        console.log('CSV file loaded, parsing data...');
        
        // Parse CSV data
        this.accidentData = this.parseCSVData(csvText);
        console.log(`Loaded ${this.accidentData.length} real accident records`);
        
        // Apply initial limit for performance (first 5000 records)
        // In production, you'd implement proper pagination or clustering
        const maxRecords = 3000;
        if (this.accidentData.length > maxRecords) {
            // Sample data evenly across the dataset instead of just taking the first N
            const step = Math.floor(this.accidentData.length / maxRecords);
            const sampledData = [];
            for (let i = 0; i < this.accidentData.length; i += step) {
                sampledData.push(this.accidentData[i]);
                if (sampledData.length >= maxRecords) break;
            }
            this.accidentData = sampledData;
            console.log(`Sampled ${this.accidentData.length} records for optimal performance`);
        }
        
        this.filteredData = [...this.accidentData];
        console.log(`Using ${this.accidentData.length} records for display`);
    }

    // Parse CSV text into accident data objects
    parseCSVData(csvText) {
        const lines = csvText.split('\n');
        const headers = lines[0].split(',');
        const data = [];
        
        // Find column indices
        const indices = {
            id: headers.findIndex(h => h.includes('ID')),
            severity: headers.findIndex(h => h.includes('Severity')),
            startLat: headers.findIndex(h => h.includes('Start_Lat')),
            startLng: headers.findIndex(h => h.includes('Start_Lng')),
            startTime: headers.findIndex(h => h.includes('Start_Time')),
            description: headers.findIndex(h => h.includes('Description')),
            street: headers.findIndex(h => h.includes('Street')),
            city: headers.findIndex(h => h.includes('City')),
            state: headers.findIndex(h => h.includes('State')),
            weather: headers.findIndex(h => h.includes('Weather_Condition')),
            temperature: headers.findIndex(h => h.includes('Temperature')),
            visibility: headers.findIndex(h => h.includes('Visibility'))
        };
        
        // Parse each data row (skip header)
        for (let i = 1; i < lines.length && i < 50000; i++) {
            const line = lines[i].trim();
            if (!line) continue;
            
            // Split by comma but handle quotes properly
            const values = this.parseCSVLine(line);
            
            if (values.length < headers.length - 10) continue; // Skip malformed lines
            
            try {
                const lat = parseFloat(values[indices.startLat]);
                const lng = parseFloat(values[indices.startLng]);
                const severity = parseInt(values[indices.severity]);
                
                // Skip invalid coordinates or severity
                if (isNaN(lat) || isNaN(lng) || isNaN(severity) || 
                    lat < 20 || lat > 50 || lng < -130 || lng > -60) {
                    continue;
                }
                
                const accident = {
                    id: values[indices.id] || `csv-${i}`,
                    lat: lat,
                    lng: lng,
                    severity: Math.max(1, Math.min(4, severity)), // Ensure 1-4 range
                    weather: this.normalizeWeather(values[indices.weather]),
                    state: values[indices.state] || 'Unknown',
                    date: new Date(values[indices.startTime] || '2023-01-01'),
                    description: values[indices.description] || 'Traffic accident',
                    street: values[indices.street] || 'Unknown location',
                    city: values[indices.city] || 'Unknown',
                    casualties: Math.floor(Math.random() * severity) + 1, // Estimate based on severity
                    vehicles: Math.floor(Math.random() * 2) + severity > 2 ? 2 : 1,
                    temperature: values[indices.temperature] ? parseFloat(values[indices.temperature]) : null,
                    visibility: values[indices.visibility] ? parseFloat(values[indices.visibility]) : null
                };
                
                data.push(accident);
            } catch (error) {
                // Skip problematic rows
                continue;
            }
        }
        
        return data;
    }

    // Helper function to parse CSV line with proper quote handling
    parseCSVLine(line) {
        const result = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }
        
        result.push(current.trim());
        return result;
    }

    // Normalize weather conditions to match our filter options
    normalizeWeather(weather) {
        if (!weather) return 'Clear';
        
        const w = weather.toLowerCase();
        if (w.includes('rain') || w.includes('drizzle') || w.includes('shower')) return 'Rain';
        if (w.includes('snow') || w.includes('sleet') || w.includes('ice')) return 'Snow';
        if (w.includes('fog') || w.includes('mist') || w.includes('haze')) return 'Fog';
        if (w.includes('cloud') || w.includes('overcast')) return 'Cloudy';
        return 'Clear';
    }

    // Generate sample accident data for demonstration
    generateSampleData(count) {
        const data = [];
        const states = [
            { name: 'CA', lat: 36.7783, lng: -119.4179 },
            { name: 'TX', lat: 31.9686, lng: -99.9018 },
            { name: 'FL', lat: 27.7663, lng: -81.6868 },
            { name: 'NY', lat: 42.1657, lng: -74.9481 },
        ];
        
        const weatherConditions = ['Clear', 'Cloudy', 'Rain', 'Snow', 'Fog'];
        
        for (let i = 0; i < count; i++) {
            const state = states[Math.floor(Math.random() * states.length)];
            const data_point = {
                id: i,
                lat: state.lat + (Math.random() - 0.5) * 10,
                lng: state.lng + (Math.random() - 0.5) * 10,
                severity: Math.ceil(Math.random() * 4),
                weather: weatherConditions[Math.floor(Math.random() * weatherConditions.length)],
                state: state.name,
                date: new Date(2023, Math.floor(Math.random() * 12), Math.floor(Math.random() * 28) + 1),
                description: `Accident on ${state.name} highway`,
                casualties: Math.floor(Math.random() * 5),
                vehicles: Math.floor(Math.random() * 3) + 1
            };
            data.push(data_point);
        }
        
        return data;
    }

    // Render data on map based on current mode
    renderData() {
        this.clearLayers();
        
        if (this.isHeatmapMode) {
            this.renderHeatmap();
        } else {
            this.renderMarkers();
        }
    }

    // Render heatmap
    renderHeatmap() {
        const heatData = this.filteredData.map(item => [
            item.lat, 
            item.lng, 
            item.severity / 4 // Normalize intensity
        ]);
        
        if (this.heatmapLayer) {
            this.map.removeLayer(this.heatmapLayer);
        }
        
        // stronger, higher-contrast gradient so heat areas are more visible
        this.heatmapLayer = L.heatLayer(heatData, {
            radius: 25,
            blur: 20,
            maxZoom: 17,
            gradient: {
                0.0: 'rgba(0,0,0,0)',
                0.2: '#ffff00',
                0.4: '#ffb400',
                0.6: '#ff6b00',
                0.8: '#ff2200',
                1.0: '#8b0000'
            }
        }).addTo(this.map);
    }

    // Render individual markers
    renderMarkers() {
        this.filteredData.forEach(accident => {
            const marker = this.createMarker(accident);
            this.markersLayer.addLayer(marker);
        });
    }

    // Create marker for individual accident
    createMarker(accident) {
        const severityColors = {
            1: '#22c55e',
            2: '#f59e0b',
            3: '#ef4444',
            4: '#dc2626'
        };

        const marker = L.circleMarker([accident.lat, accident.lng], {
            radius: 6 + accident.severity * 2,
            fillColor: severityColors[accident.severity],
            color: '#fff',
            weight: 2,
            opacity: 0.8,
            fillOpacity: 0.6
        });

        // Add popup with accident details
        marker.bindPopup(this.createPopupContent(accident));
        
        // Add click event for detailed modal
        marker.on('click', () => {
            this.showAccidentDetails(accident);
        });

        return marker;
    }

    // Create popup content for markers
    createPopupContent(accident) {
        const severityLabels = {
            1: 'Low',
            2: 'Medium', 
            3: 'High',
            4: 'Critical'
        };

        // Build a nicer location string and avoid showing literal 'Unknown' labels
    const city = accident.city && accident.city !== 'Unknown' ? accident.city : '';
    const street = accident.street && accident.street !== 'Unknown' ? accident.street : '';
    const desc = accident.description && accident.description.toString().trim() ? accident.description : '';
    const loc = street ? `${street}` + (city ? `, ${city}` : '') : (desc ? desc : (city ? city : 'Location not available'));

        return `
            <div class="popup-content" style="color: #e2e8f0;">
                <h4 style="color: #e2e8f0; margin:0 0 6px;">Accident Details</h4>
                <p style="margin:0 0 6px;"><strong>Location:</strong> ${loc}</p>
                <p style="margin:0 0 6px;"><strong>Severity:</strong> <span class="severity-${accident.severity}">${severityLabels[accident.severity]}</span></p>
                <p style="margin:0 0 6px;"><strong>Date:</strong> ${accident.date.toLocaleDateString()}</p>
                <p style="margin:0 0 6px;"><strong>Weather:</strong> ${accident.weather}</p>
                <p style="margin:0 0 6px;"><strong>State:</strong> ${accident.state}</p>
                ${accident.temperature ? `<p style="margin:0 0 6px;"><strong>Temperature:</strong> ${accident.temperature}°F</p>` : ''}
                ${accident.visibility ? `<p style="margin:0 0 6px;"><strong>Visibility:</strong> ${accident.visibility} mi</p>` : ''}
                <button onclick="app.showAccidentDetails(${JSON.stringify(accident).replace(/\"/g, '&quot;')})" class="popup-btn">View Details</button>
            </div>
        `;
    }

    // Show detailed accident information in modal
    showAccidentDetails(accident) {
        const modal = document.getElementById('hotspot-modal');
        const title = document.getElementById('modal-title');
        const body = document.getElementById('modal-body');
        
        const severityLabels = {
            1: 'Low',
            2: 'Medium',
            3: 'High', 
            4: 'Critical'
        };

        // Build single location: prefer street/intersection, else description, else city/state
        const loc = (accident.street && accident.street.toString().trim()) ? accident.street : ((accident.description && accident.description.toString().trim()) ? accident.description : ((accident.city ? accident.city + (accident.state ? ', ' + accident.state : '') : 'Location not available')));
        title.textContent = `Accident Details - ${loc}`;
        body.innerHTML = `
            <div class="accident-details">
                <div class="detail-section">
                    <h4>Location Information</h4>
                    <div class="detail-grid">
                        <div class="detail-item">
                            <span class="detail-label">Location:</span>
                            <span class="detail-value">${loc}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">State:</span>
                            <span class="detail-value">${accident.state}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Coordinates:</span>
                            <span class="detail-value">${accident.lat.toFixed(6)}, ${accident.lng.toFixed(6)}</span>
                        </div>
                    </div>
                </div>
                
                <div class="detail-section">
                    <h4>Incident Details</h4>
                    <div class="detail-grid">
                        <div class="detail-item">
                            <span class="detail-label">Severity:</span>
                            <span class="detail-value severity-${accident.severity}">${severityLabels[accident.severity]}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Date & Time:</span>
                            <span class="detail-value">${accident.date.toLocaleString()}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Weather:</span>
                            <span class="detail-value">${accident.weather}</span>
                        </div>
                        ${accident.temperature ? `
                        <div class="detail-item">
                            <span class="detail-label">Temperature:</span>
                            <span class="detail-value">${accident.temperature}°F</span>
                        </div>
                        ` : ''}
                        ${accident.visibility ? `
                        <div class="detail-item">
                            <span class="detail-label">Visibility:</span>
                            <span class="detail-value">${accident.visibility} miles</span>
                        </div>
                        ` : ''}
                    </div>
                </div>

                <div class="detail-section">
                    <h4>Description</h4>
                    <div class="description-text">
                        ${accident.description || 'No description available'}
                    </div>
                </div>

                <div class="detail-section">
                    <h4>Risk Assessment</h4>
                    <div class="risk-meter">
                        <div class="risk-bar">
                            <div class="risk-fill severity-${accident.severity}" style="width: ${accident.severity * 25}%"></div>
                        </div>
                        <span class="risk-text">${severityLabels[accident.severity]} Risk (${accident.severity}/4)</span>
                    </div>
                </div>
            </div>
        `;
        
        modal.style.display = 'block';
    }

    // Setup event listeners
    setupEventListeners() {
        // Filter controls
        document.getElementById('apply-filters').addEventListener('click', () => {
            this.applyFilters();
        });

        document.getElementById('reset-filters').addEventListener('click', () => {
            this.resetFilters();
        });

        // Map controls
        document.getElementById('toggle-heatmap').addEventListener('click', () => {
            this.toggleHeatmap();
        });

        document.getElementById('toggle-clusters').addEventListener('click', () => {
            this.toggleClusters();
        });

        document.getElementById('toggle-satellite').addEventListener('click', () => {
            this.toggleSatellite();
        });

        // Modal controls
        document.querySelector('.modal-close').addEventListener('click', () => {
            document.getElementById('hotspot-modal').style.display = 'none';
        });

        window.addEventListener('click', (event) => {
            const modal = document.getElementById('hotspot-modal');
            if (event.target === modal) {
                modal.style.display = 'none';
            }
        });
    }

    // Apply filters to data
    applyFilters() {
        this.showLoading();
        
        const startDate = document.getElementById('start-date').value;
        const endDate = document.getElementById('end-date').value;
        const selectedState = document.getElementById('state-filter').value;
        const weatherFilter = Array.from(document.getElementById('weather-filter').selectedOptions)
            .map(option => option.value);
        
        // Get severity filters
        const severityFilters = [];
        for (let i = 1; i <= 4; i++) {
            if (document.getElementById(`severity-${i}`).checked) {
                severityFilters.push(i);
            }
        }

        // Apply filters
        this.filteredData = this.accidentData.filter(accident => {
            // Date filter
            if (startDate && accident.date < new Date(startDate)) return false;
            if (endDate && accident.date > new Date(endDate)) return false;
            
            // State filter
            if (selectedState && accident.state !== selectedState) return false;
            
            // Weather filter
            if (weatherFilter.length > 0 && !weatherFilter.includes(accident.weather.toLowerCase())) return false;
            
            // Severity filter
            if (!severityFilters.includes(accident.severity)) return false;
            
            return true;
        });

        this.renderData();
        this.updateStats();
        this.hideLoading();
    }

    // Reset all filters
    resetFilters() {
        document.getElementById('start-date').value = '';
        document.getElementById('end-date').value = '';
        document.getElementById('state-filter').value = '';
        document.getElementById('weather-filter').selectedIndex = -1;
        
        for (let i = 1; i <= 4; i++) {
            document.getElementById(`severity-${i}`).checked = true;
        }

        this.filteredData = [...this.accidentData];
        this.renderData();
        this.updateStats();
    }

    // Toggle between heatmap and markers
    toggleHeatmap() {
        this.isHeatmapMode = true;
        document.getElementById('toggle-heatmap').classList.add('active');
        document.getElementById('toggle-clusters').classList.remove('active');
        this.renderData();
    }

    toggleClusters() {
        this.isHeatmapMode = false;
        document.getElementById('toggle-heatmap').classList.remove('active');
        document.getElementById('toggle-clusters').classList.add('active');
        this.renderData();
    }

    toggleSatellite() {
        const satelliteBtn = document.getElementById('toggle-satellite');
        
        if (satelliteBtn.classList.contains('active')) {
            // Switch to normal view
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors'
            }).addTo(this.map);
            satelliteBtn.classList.remove('active');
        } else {
            // Switch to satellite view
            L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
                attribution: '© Esri'
            }).addTo(this.map);
            satelliteBtn.classList.add('active');
        }
    }

    // Clear all map layers
    clearLayers() {
        if (this.heatmapLayer) {
            this.map.removeLayer(this.heatmapLayer);
            this.heatmapLayer = null;
        }
        if (this.markersLayer) {
            this.markersLayer.clearLayers();
        }
    }

    // Update statistics panel
    updateStats() {
        // Basic stats
        document.getElementById('total-accidents').textContent = this.filteredData.length.toLocaleString();
        
        // Calculate hotspots (areas with high accident density)
        const hotspots = this.calculateHotspots();
        document.getElementById('total-hotspots').textContent = hotspots;
        
        // Calculate average risk
        const avgSeverity = this.filteredData.reduce((sum, acc) => sum + acc.severity, 0) / this.filteredData.length || 0;
        const riskLevels = ['', 'Low', 'Medium', 'High', 'Critical'];
        document.getElementById('avg-risk').textContent = riskLevels[Math.round(avgSeverity)] || 'N/A';
        
        // Enhanced stats for the new sidebar
        const fatalAccidents = this.filteredData.filter(acc => acc.severity >= 4).length;
        const weekAccidents = this.filteredData.filter(acc => {
            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            return acc.date >= weekAgo;
        }).length;
        
        // Update enhanced stats
        if (document.getElementById('fatal-count')) {
            document.getElementById('fatal-count').textContent = fatalAccidents.toLocaleString();
        }
        if (document.getElementById('week-accidents')) {
            document.getElementById('week-accidents').textContent = weekAccidents.toLocaleString();
        }
        
        // Calculate peak hour from real data
        const hourCounts = {};
        this.filteredData.forEach(acc => {
            const hour = acc.date.getHours();
            hourCounts[hour] = (hourCounts[hour] || 0) + 1;
        });
        
        const peakHour = Object.entries(hourCounts)
            .reduce((a, b) => hourCounts[a[0]] > hourCounts[b[0]] ? a : b, ['0', 0])[0];
        
        if (document.getElementById('peak-hour')) {
            const peakTime = parseInt(peakHour);
            const timeStr = peakTime === 0 ? '12-1 AM' : 
                          peakTime < 12 ? `${peakTime}-${peakTime + 1} AM` :
                          peakTime === 12 ? '12-1 PM' :
                          `${peakTime - 12}-${(peakTime - 11) % 12 || 12} PM`;
            document.getElementById('peak-hour').textContent = timeStr;
        }
        
        // Weather impact analysis
        const weatherCounts = {};
        this.filteredData.forEach(acc => {
            weatherCounts[acc.weather] = (weatherCounts[acc.weather] || 0) + 1;
        });
        
        const topWeather = Object.entries(weatherCounts)
            .sort((a, b) => b[1] - a[1])[0];
        
        if (document.getElementById('weather-impact')) {
            const impact = topWeather && topWeather[1] > this.filteredData.length * 0.3 ? 'High' :
                          topWeather && topWeather[1] > this.filteredData.length * 0.15 ? 'Medium' : 'Low';
            document.getElementById('weather-impact').textContent = impact;
        }
    }

    // Simple hotspot calculation
    calculateHotspots() {
        const gridSize = 0.5; // Degrees
        const grid = {};
        
        this.filteredData.forEach(accident => {
            const gridX = Math.floor(accident.lat / gridSize);
            const gridY = Math.floor(accident.lng / gridSize);
            const key = `${gridX},${gridY}`;
            
            grid[key] = (grid[key] || 0) + 1;
        });
        
        // Count cells with more than 5 accidents as hotspots
        return Object.values(grid).filter(count => count > 5).length;
    }

    // Show loading spinner
    // Show loading spinner
    showLoading() {
        const loading = document.getElementById('loading');
        if (loading) {
            loading.style.display = 'flex';
            // Add status text if it doesn't exist
            if (!document.getElementById('loading-status')) {
                const statusDiv = document.createElement('div');
                statusDiv.id = 'loading-status';
                statusDiv.style.marginTop = '10px';
                statusDiv.style.color = '#94a3b8';
                statusDiv.textContent = 'Loading...';
                loading.appendChild(statusDiv);
            }
        }
    }

    // Update loading status
    updateLoadingStatus(message) {
        const statusElement = document.getElementById('loading-status');
        if (statusElement) {
            statusElement.textContent = message;
        }
    }

    // Hide loading spinner
    hideLoading() {
        const loading = document.getElementById('loading');
        if (loading) {
            loading.style.display = 'none';
        }
    }

    // Show error message
    showError(message) {
        alert(message); // In production, use a proper toast notification
    }

    // Check and apply filter from localStorage (e.g., from prediction page)
    checkAndApplyStoredFilter() {
        try {
            const filterStr = localStorage.getItem('mapFilter');
            if (!filterStr) return;
            
            const filter = JSON.parse(filterStr);
            localStorage.removeItem('mapFilter'); // Clear after reading
            
            if (filter.minSeverity) {
                // Check only severities >= minSeverity
                for (let i = 1; i <= 4; i++) {
                    const cb = document.getElementById(`severity-${i}`);
                    if (cb) cb.checked = i >= filter.minSeverity;
                }

                // Apply the filter
                this.applyFilters();

                // Optionally fit map to filtered points
                if (this.filteredData.length) {
                    const latlngs = this.filteredData.map(a => [a.lat, a.lng]);
                    try {
                        const bounds = L.latLngBounds(latlngs);
                        this.map.fitBounds(bounds, { padding: [40, 40] });
                    } catch (e) { /* ignore */ }
                }

                // Show notification
                const minS = filter.minSeverity;
                const notification = document.createElement('div');
                notification.style.cssText = 'position:fixed;top:80px;right:20px;background:#3b82f6;color:white;padding:12px 20px;border-radius:8px;z-index:9999;box-shadow:0 4px 6px rgba(0,0,0,0.1);';
                notification.textContent = `🎯 Showing high-risk zones (severity ≥ ${minS})`;
                document.body.appendChild(notification);

                setTimeout(() => {
                    notification.style.opacity = '0';
                    notification.style.transition = 'opacity 0.5s';
                    setTimeout(() => notification.remove(), 500);
                }, 3000);
            }
        } catch (e) {
            console.warn('Error applying stored filter:', e);
        }
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new RoadWatchApp();
});

// Add some additional CSS for the modal content
const additionalStyles = `
<style>
.accident-details {
    font-size: 0.9rem;
}

.detail-section {
    margin-bottom: 1.5rem;
}

.detail-section h4 {
    color: #1e293b;
    font-size: 1rem;
    font-weight: 600;
    margin-bottom: 1rem;
    padding-bottom: 0.5rem;
    border-bottom: 2px solid #e2e8f0;
}

.detail-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
}

.detail-item {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}

.detail-label {
    font-size: 0.8rem;
    color: #64748b;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.detail-value {
    color: #1e293b;
    font-weight: 600;
}

.risk-meter {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}

.risk-bar {
    width: 100%;
    height: 20px;
    background-color: #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
    position: relative;
}

.risk-fill {
    height: 100%;
    border-radius: 10px;
    transition: width 0.3s ease;
}

.risk-fill.severity-1 { background-color: #22c55e; }
.risk-fill.severity-2 { background-color: #f59e0b; }
.risk-fill.severity-3 { background-color: #ef4444; }
.risk-fill.severity-4 { background-color: #dc2626; }

.risk-text {
    font-size: 0.85rem;
    color: #64748b;
    text-align: center;
}

.popup-content {
    font-size: 0.85rem;
}

.popup-content h4 {
    margin-bottom: 0.75rem;
    color: #1e293b;
}

.popup-btn {
    background: #667eea;
    color: white;
    border: none;
    padding: 0.5rem 1rem;
    border-radius: 6px;
    font-size: 0.8rem;
    cursor: pointer;
    margin-top: 0.5rem;
}

.popup-btn:hover {
    background: #5a67d8;
}

@media (max-width: 768px) {
    .detail-grid {
        grid-template-columns: 1fr;
    }
}
</style>
`;

document.head.insertAdjacentHTML('beforeend', additionalStyles);