// Reports JavaScript functionality
document.addEventListener('DOMContentLoaded', function() {
    initializeCharts();
    loadHotspotTable();
    setupTabNavigation();
    setupEventListeners();
});

// Chart configurations and data
const chartColors = {
    primary: '#3b82f6',
    secondary: '#60a5fa',
    success: '#28a745',
    warning: '#ffc107',
    danger: '#dc3545',
    info: '#17a2b8'
};

let trendChartInstance, severityChartInstance, weatherChartInstance, timeChartInstance;

function initializeCharts() {
    trendChartInstance = createTrendChart();
    severityChartInstance = createSeverityChart();
    weatherChartInstance = createWeatherChart();
    timeChartInstance = createTimeChart();
    // Fetch real data from backend and update charts
    fetchBackendAnalytics();
}

async function fetchBackendAnalytics() {
    try {
        const [topCitiesResp, severityResp, timeseriesResp] = await Promise.all([
            fetch('http://localhost:3000/api/accidents/top-cities?limit=10'),
            fetch('http://localhost:3000/api/accidents/severity-distribution'),
            fetch('http://localhost:3000/api/accidents/time-series')
        ]);

        if (topCitiesResp.ok) {
            const topCities = await topCitiesResp.json();
            // Optionally update hotspot table or metrics
            document.getElementById('hotspots-metric').textContent = topCities[0] ? topCities[0].count : '0';
        }

        if (severityResp.ok) {
            const severity = await severityResp.json();
            const severityCounts = [0,0,0,0];
            severity.forEach(item => {
                const idx = (item._id || 1) - 1;
                if (idx >=0 && idx < 4) severityCounts[idx] = item.count;
            });
            if (severityChartInstance) {
                severityChartInstance.data.datasets[0].data = severityCounts;
                severityChartInstance.update();
            }
        }

        if (timeseriesResp.ok) {
            const ts = await timeseriesResp.json();
            const labels = ts.map(d => d._id);
            const counts = ts.map(d => d.count);
            if (trendChartInstance) {
                trendChartInstance.data.labels = labels;
                trendChartInstance.data.datasets[0].data = counts;
                trendChartInstance.update();
            }
        }
    } catch (err) {
        console.warn('Failed to load backend analytics, using static data', err);
    }
}

function createTrendChart() {
    const ctx = document.getElementById('trendChart').getContext('2d');
    
    const data = {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        datasets: [{
            label: 'Total Accidents',
            data: [945, 832, 1024, 987, 1145, 1203, 1334, 1289, 1156, 1098, 1234, 1187],
            borderColor: chartColors.primary,
            backgroundColor: chartColors.primary + '20',
            tension: 0.4,
            fill: true
        }, {
            label: 'Fatal Accidents',
            data: [23, 19, 31, 28, 34, 29, 41, 38, 32, 27, 35, 31],
            borderColor: chartColors.danger,
            backgroundColor: chartColors.danger + '20',
            tension: 0.4,
            fill: false
        }]
    };

    const chart = new Chart(ctx, {
        type: 'line',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: '#e2e8f0'
                    }
                }
            },
            scales: {
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#374151' }
                },
                y: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#374151' }
                }
            }
        }
    });
    return chart;
}

function createSeverityChart() {
    const ctx = document.getElementById('severityChart').getContext('2d');
    
    const data = {
        labels: ['Low', 'Medium', 'High', 'Critical'],
        datasets: [{
            data: [50.1, 35.2, 12.1, 2.6],
            backgroundColor: [
                chartColors.success,
                chartColors.warning,
                '#fd7e14',
                chartColors.danger
            ],
            borderWidth: 2,
            borderColor: '#1e1e1e'
        }]
    };

    const chart = new Chart(ctx, {
        type: 'doughnut',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#e2e8f0',
                        padding: 20
                    }
                }
            }
        }
    });
    return chart;
}

function createWeatherChart() {
    const ctx = document.getElementById('weatherChart').getContext('2d');
    
    const data = {
        labels: ['Clear', 'Cloudy', 'Rain', 'Snow', 'Fog'],
        datasets: [{
            label: 'Accident Count',
            data: [5240, 3180, 2430, 890, 710],
            backgroundColor: [
                chartColors.info,
                '#6c757d',
                chartColors.primary,
                '#e9ecef',
                '#adb5bd'
            ],
            borderWidth: 2,
            borderColor: '#1e1e1e'
        }]
    };

    const chart = new Chart(ctx, {
        type: 'bar',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { display: false }
                },
                y: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#374151' }
                }
            }
        }
    });
    return chart;
}

function createTimeChart() {
    const ctx = document.getElementById('timeChart').getContext('2d');
    
    const data = {
        labels: ['0-2', '2-4', '4-6', '6-8', '8-10', '10-12', '12-14', '14-16', '16-18', '18-20', '20-22', '22-24'],
        datasets: [{
            label: 'Accidents by Hour',
            data: [145, 89, 156, 423, 687, 534, 612, 589, 734, 645, 378, 234],
            backgroundColor: chartColors.secondary,
            borderColor: chartColors.primary,
            borderWidth: 2
        }]
    };

    const chart = new Chart(ctx, {
        type: 'bar',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { display: false }
                },
                y: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#374151' }
                }
            }
        }
    });
    return chart;
}

function loadHotspotTable() {
    const hotspots = [
        { location: 'I-95 & Route 128 Interchange', accidents: 234, severity: 2.8, risk: 'High', action: 'Traffic Signal Optimization' },
        { location: 'Downtown Main St & 1st Ave', accidents: 198, severity: 2.1, risk: 'Medium', action: 'Speed Limit Reduction' },
        { location: 'Highway 101 Mile Marker 45', accidents: 187, severity: 3.2, risk: 'Critical', action: 'Barrier Installation' },
        { location: 'Oak Street Bridge', accidents: 156, severity: 2.5, risk: 'High', action: 'Weather Monitoring' },
        { location: 'Industrial Blvd & Factory Rd', accidents: 143, severity: 1.9, risk: 'Medium', action: 'Lighting Improvement' },
        { location: 'School Zone - Maple Avenue', accidents: 129, severity: 1.6, risk: 'Low', action: 'Speed Cameras' },
        { location: 'Airport Connector Ramp', accidents: 118, severity: 2.7, risk: 'High', action: 'Merge Lane Extension' },
        { location: 'City Center Roundabout', accidents: 95, severity: 1.8, risk: 'Low', action: 'Signage Enhancement' },
        { location: 'Riverside Drive Curve', accidents: 87, severity: 3.1, risk: 'Critical', action: 'Guardrail Replacement' },
        { location: 'Shopping Mall Exit', accidents: 76, severity: 2.2, risk: 'Medium', action: 'Traffic Flow Study' }
    ];

    const tbody = document.getElementById('hotspots-table');
    tbody.innerHTML = '';

    hotspots.forEach((hotspot, index) => {
        const row = document.createElement('tr');
        const riskClass = hotspot.risk.toLowerCase();
        
        row.innerHTML = `
            <td class="location-cell">
                <i class="fas fa-map-marker-alt"></i>
                ${hotspot.location}
            </td>
            <td class="accidents-cell">${hotspot.accidents}</td>
            <td class="severity-cell">
                <span class="severity-badge severity-${Math.round(hotspot.severity)}">${hotspot.severity}</span>
            </td>
            <td class="risk-cell">
                <span class="risk-badge ${riskClass}">${hotspot.risk}</span>
            </td>
            <td class="action-cell">${hotspot.action}</td>
        `;
        
        tbody.appendChild(row);
    });
}

function setupTabNavigation() {
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabContents = document.querySelectorAll('.tab-content');

    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const targetTab = button.dataset.tab;
            
            // Remove active class from all buttons and contents
            tabButtons.forEach(btn => btn.classList.remove('active'));
            tabContents.forEach(content => content.classList.remove('active'));
            
            // Add active class to clicked button and corresponding content
            button.classList.add('active');
            document.getElementById(`${targetTab}-tab`).classList.add('active');
        });
    });
}

function setupEventListeners() {
    // Refresh data button
    document.getElementById('refresh-data').addEventListener('click', () => {
        showLoading();
        setTimeout(() => {
            refreshAllData();
            hideLoading();
            showNotification('Data refreshed successfully!', 'success');
        }, 2000);
    });

    // Export report button
    document.getElementById('export-report').addEventListener('click', () => {
        exportReport();
    });

    // Trend period filter
    document.getElementById('trend-period').addEventListener('change', (e) => {
        updateTrendChart(e.target.value);
    });
}

function refreshAllData() {
    // Simulate data refresh - in real app this would call APIs
    const metrics = {
        totalAccidents: Math.floor(Math.random() * 1000) + 12000,
        fatalAccidents: Math.floor(Math.random() * 100) + 300,
        hotspots: Math.floor(Math.random() * 20) + 40,
        safetyScore: (Math.random() * 20 + 70).toFixed(1)
    };

    document.getElementById('total-accidents-metric').textContent = metrics.totalAccidents.toLocaleString();
    document.getElementById('fatal-accidents-metric').textContent = metrics.fatalAccidents.toLocaleString();
    document.getElementById('hotspots-metric').textContent = metrics.hotspots;
    document.getElementById('safety-score-metric').textContent = metrics.safetyScore;
}

function exportReport() {
    // Simulate report export
    showNotification('Generating report...', 'info');
    
    setTimeout(() => {
        const reportData = {
            timestamp: new Date().toISOString(),
            totalAccidents: document.getElementById('total-accidents-metric').textContent,
            fatalAccidents: document.getElementById('fatal-accidents-metric').textContent,
            hotspots: document.getElementById('hotspots-metric').textContent,
            safetyScore: document.getElementById('safety-score-metric').textContent
        };
        
        const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `roadwatch-report-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        
        showNotification('Report exported successfully!', 'success');
    }, 1500);
}

function updateTrendChart(period) {
    // This would update the trend chart with different time periods
    showNotification(`Updated chart for ${period} month period`, 'info');
}

function showLoading() {
    const button = document.getElementById('refresh-data');
    button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
    button.disabled = true;
}

function hideLoading() {
    const button = document.getElementById('refresh-data');
    button.innerHTML = '<i class="fas fa-sync-alt"></i> Refresh Data';
    button.disabled = false;
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
        ${message}
    `;
    
    // Add to page
    document.body.appendChild(notification);
    
    // Show notification
    setTimeout(() => notification.classList.add('show'), 100);
    
    // Hide and remove notification
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => document.body.removeChild(notification), 300);
    }, 3000);
}