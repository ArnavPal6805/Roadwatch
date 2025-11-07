// Prediction Dashboard JavaScript
document.addEventListener('DOMContentLoaded', function() {
    initializeCharts();
    loadPredictionFromApi();
    updatePredictionData();
    setupPredictUI();
});

// Chart instances
let riskForecastChart;
let zoneRiskChart;
let predictiveFactorsChart;
let modelPerformanceChart;

// Mock prediction data
const predictionData = {
    riskForecast: {
        overall: [6.2, 6.8, 7.1, 6.9, 7.3, 7.8, 8.1, 7.9, 7.6, 7.2, 6.8, 6.5, 6.3, 6.7, 7.0, 7.4, 7.8, 8.2, 8.5, 8.1, 7.7, 7.3, 6.9, 6.4, 6.1, 5.8, 6.2, 6.6, 7.1, 7.5],
        weather: [4.1, 4.5, 5.2, 5.8, 6.1, 6.7, 7.2, 6.8, 6.3, 5.9, 5.4, 4.8, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.3, 6.9, 6.4, 5.8, 5.2, 4.6, 4.1, 3.8, 4.2, 4.8, 5.4, 6.0],
        traffic: [7.3, 7.8, 8.1, 7.9, 8.2, 8.5, 8.8, 8.4, 8.0, 7.6, 7.2, 6.8, 6.5, 7.0, 7.5, 8.0, 8.4, 8.7, 9.0, 8.6, 8.2, 7.7, 7.2, 6.7, 6.3, 6.0, 6.5, 7.1, 7.7, 8.3],
        infrastructure: [5.4, 5.2, 5.6, 5.9, 6.1, 5.8, 5.5, 5.3, 5.1, 4.9, 5.2, 5.5, 5.8, 6.0, 5.7, 5.4, 5.1, 4.8, 5.0, 5.3, 5.6, 5.9, 6.1, 5.8, 5.5, 5.2, 4.9, 5.1, 5.4, 5.7]
    },
    zoneRisk: {
        current: {
            critical: 7,
            high: 15,
            medium: 28,
            low: 42
        },
        week: {
            critical: 9,
            high: 18,
            medium: 25,
            low: 40
        },
        month: {
            critical: 12,
            high: 22,
            medium: 31,
            low: 27
        }
    },
    predictiveFactors: {
        labels: ['Weather Conditions', 'Traffic Volume', 'Road Infrastructure', 'Time of Day', 'Day of Week', 'Visibility', 'Speed Limits', 'Construction'],
        weights: [85, 78, 72, 68, 65, 62, 58, 45]
    },
    modelPerformance: {
        accuracy: [88.5, 89.2, 90.1, 91.3, 92.1, 92.3],
        precision: [86.2, 87.1, 88.4, 89.7, 90.5, 91.2],
        recall: [89.1, 89.8, 90.3, 91.0, 91.8, 92.1],
        f1score: [87.6, 88.4, 89.3, 90.3, 91.1, 91.6]
    }
};

// Initialize all charts
function initializeCharts() {
    initializeRiskForecastChart();
    initializeZoneRiskChart();
    initializePredictiveFactorsChart();
    initializeModelPerformanceChart();
}

// Risk Forecast Chart
function initializeRiskForecastChart() {
    const ctx = document.getElementById('riskForecastChart').getContext('2d');
    const dates = Array.from({length: 30}, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() + i);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    });

    riskForecastChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [{
                label: 'Risk Level',
                data: predictionData.riskForecast.overall,
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointRadius: 4,
                pointHoverRadius: 6,
                pointBackgroundColor: '#3b82f6',
                pointBorderColor: '#ffffff',
                pointBorderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: '#1e1e1e',
                    titleColor: '#e2e8f0',
                    bodyColor: '#e2e8f0',
                    borderColor: '#3a3a3a',
                    borderWidth: 1,
                    cornerRadius: 8,
                    displayColors: false,
                    callbacks: {
                        title: function(context) {
                            return `Date: ${context[0].label}`;
                        },
                        label: function(context) {
                            return `Risk Level: ${context.parsed.y}/10`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        color: '#3a3a3a',
                        drawBorder: false
                    },
                    ticks: {
                        color: '#94a3b8',
                        maxTicksLimit: 8
                    }
                },
                y: {
                    min: 0,
                    max: 10,
                    grid: {
                        color: '#3a3a3a',
                        drawBorder: false
                    },
                    ticks: {
                        color: '#94a3b8',
                        callback: function(value) {
                            return value + '/10';
                        }
                    }
                }
            },
            interaction: {
                intersect: false,
                mode: 'index'
            }
        }
    });

    // Event listener for forecast type filter
    document.getElementById('forecastType').addEventListener('change', function() {
        const selectedType = this.value;
        riskForecastChart.data.datasets[0].data = predictionData.riskForecast[selectedType];
        riskForecastChart.data.datasets[0].label = selectedType.charAt(0).toUpperCase() + selectedType.slice(1) + ' Risk';
        riskForecastChart.update();
    });
}

// Zone Risk Distribution Chart
function initializeZoneRiskChart() {
    const ctx = document.getElementById('zoneRiskChart').getContext('2d');
    
    zoneRiskChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Critical Risk', 'High Risk', 'Medium Risk', 'Low Risk'],
            datasets: [{
                data: Object.values(predictionData.zoneRisk.current),
                backgroundColor: [
                    '#dc3545',
                    '#fd7e14',
                    '#ffc107',
                    '#28a745'
                ],
                borderColor: '#1e1e1e',
                borderWidth: 3,
                hoverOffset: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#e2e8f0',
                        padding: 20,
                        usePointStyle: true,
                        pointStyle: 'circle'
                    }
                },
                tooltip: {
                    backgroundColor: '#1e1e1e',
                    titleColor: '#e2e8f0',
                    bodyColor: '#e2e8f0',
                    borderColor: '#3a3a3a',
                    borderWidth: 1,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            const label = context.label;
                            const value = context.parsed;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = Math.round((value / total) * 100);
                            return `${label}: ${value} zones (${percentage}%)`;
                        }
                    }
                }
            },
            cutout: '60%'
        }
    });

    // Event listener for zone timeframe filter
    document.getElementById('zoneTimeframe').addEventListener('change', function() {
        const selectedTimeframe = this.value;
        zoneRiskChart.data.datasets[0].data = Object.values(predictionData.zoneRisk[selectedTimeframe]);
        zoneRiskChart.update();
    });
}

// Predictive Factors Chart
function initializePredictiveFactorsChart() {
    const ctx = document.getElementById('predictiveFactorsChart').getContext('2d');
    
    predictiveFactorsChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: predictionData.predictiveFactors.labels,
            datasets: [{
                label: 'Impact Weight (%)',
                data: predictionData.predictiveFactors.weights,
                backgroundColor: function(context) {
                    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
                    gradient.addColorStop(0, '#3b82f6');
                    gradient.addColorStop(1, '#1e40af');
                    return gradient;
                },
                borderColor: '#3b82f6',
                borderWidth: 0,
                borderRadius: 6,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: '#1e1e1e',
                    titleColor: '#e2e8f0',
                    bodyColor: '#e2e8f0',
                    borderColor: '#3a3a3a',
                    borderWidth: 1,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            return `Impact: ${context.parsed.y}%`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: '#94a3b8',
                        maxRotation: 45
                    }
                },
                y: {
                    min: 0,
                    max: 100,
                    grid: {
                        color: '#3a3a3a',
                        drawBorder: false
                    },
                    ticks: {
                        color: '#94a3b8',
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                }
            }
        }
    });
}

// Model Performance Chart
function initializeModelPerformanceChart() {
    const ctx = document.getElementById('modelPerformanceChart').getContext('2d');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    
    modelPerformanceChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: months,
            datasets: [{
                label: 'Accuracy',
                data: predictionData.modelPerformance.accuracy,
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                borderWidth: 3,
                fill: false,
                tension: 0.4,
                pointRadius: 5,
                pointHoverRadius: 7,
                pointBackgroundColor: '#3b82f6',
                pointBorderColor: '#ffffff',
                pointBorderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: '#1e1e1e',
                    titleColor: '#e2e8f0',
                    bodyColor: '#e2e8f0',
                    borderColor: '#3a3a3a',
                    borderWidth: 1,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: ${context.parsed.y.toFixed(1)}%`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        color: '#3a3a3a',
                        drawBorder: false
                    },
                    ticks: {
                        color: '#94a3b8'
                    }
                },
                y: {
                    min: 80,
                    max: 100,
                    grid: {
                        color: '#3a3a3a',
                        drawBorder: false
                    },
                    ticks: {
                        color: '#94a3b8',
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                }
            },
            interaction: {
                intersect: false,
                mode: 'index'
            }
        }
    });

    // Event listener for model metric filter
    document.getElementById('modelMetric').addEventListener('change', function() {
        const selectedMetric = this.value;
        const metricName = selectedMetric.charAt(0).toUpperCase() + selectedMetric.slice(1);
        
        modelPerformanceChart.data.datasets[0].data = predictionData.modelPerformance[selectedMetric];
        modelPerformanceChart.data.datasets[0].label = metricName;
        modelPerformanceChart.update();
    });
}

// Update prediction data (simulated real-time updates)
function updatePredictionData() {
    // Simulate data updates every 30 seconds
    setInterval(() => {
        // Add some randomness to simulate real-time changes
        predictionData.riskForecast.overall = predictionData.riskForecast.overall.map(value => {
            return Math.max(0, Math.min(10, value + (Math.random() - 0.5) * 0.5));
        });
        
        // Update charts if they exist
        if (riskForecastChart && document.getElementById('forecastType').value === 'overall') {
            riskForecastChart.data.datasets[0].data = predictionData.riskForecast.overall;
            riskForecastChart.update('none');
        }
    }, 30000);
}

// Fetch prediction data from backend if available
async function loadPredictionFromApi() {
    try {
    // Use relative endpoint so it works when served from Flask
    const resp = await fetch('/api/predict');
        if (!resp.ok) return;
        const data = await resp.json();

        // Update charts with real data if present
        if (data.riskForecast && riskForecastChart) {
            riskForecastChart.data.datasets[0].data = data.riskForecast.overall;
            riskForecastChart.update();
        }

        if (data.zoneRisk && zoneRiskChart) {
            zoneRiskChart.data.datasets[0].data = Object.values(data.zoneRisk.current);
            zoneRiskChart.update();
        }

        if (data.predictiveFactors && predictiveFactorsChart) {
            predictiveFactorsChart.data.labels = data.predictiveFactors.labels;
            predictiveFactorsChart.data.datasets[0].data = data.predictiveFactors.weights;
            predictiveFactorsChart.update();
        }

        if (data.modelPerformance && modelPerformanceChart) {
            modelPerformanceChart.data.datasets[0].data = data.modelPerformance.accuracy;
            modelPerformanceChart.update();
        }
    } catch (err) {
        console.warn('Prediction API not available, using local mock data', err);
    }
}

// Utility functions for button actions
function refreshPredictions() {
    showNotification('Refreshing prediction models...', 'info');
    
    // Simulate model refresh
    setTimeout(() => {
        // Update some values
        document.querySelector('.forecast-card .card-value').textContent = (Math.random() * 5 + 90).toFixed(1) + '%';
        document.querySelector('.prevention-card .card-value').textContent = (Math.random() * 2 + 7.5).toFixed(1) + '/10';
        
        showNotification('Prediction models updated successfully!', 'success');
    }, 2000);
}

function exportPredictions() {
    showNotification('Generating prediction report...', 'info');
    
    // Simulate report generation
    setTimeout(() => {
        // Create a simple report content
        const reportContent = generatePredictionReport();
        downloadReport(reportContent, 'prediction-report.json');
        showNotification('Prediction report downloaded successfully!', 'success');
    }, 1500);
}

function generatePredictionReport() {
    return {
        timestamp: new Date().toISOString(),
        summary: {
            highRiskZones: 7,
            forecastConfidence: '92%',
            preventionScore: 8.4,
            riskTrend: '-12%'
        },
        forecastData: predictionData.riskForecast.overall,
        zoneDistribution: predictionData.zoneRisk.current,
        predictiveFactors: {
            labels: predictionData.predictiveFactors.labels,
            weights: predictionData.predictiveFactors.weights
        },
        modelPerformance: predictionData.modelPerformance
    };
}

function downloadReport(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function updateFactorsChart() {
    showNotification('Updating predictive factors...', 'info');
    
    // Simulate factor weight changes
    setTimeout(() => {
        predictionData.predictiveFactors.weights = predictionData.predictiveFactors.weights.map(weight => {
            return Math.max(20, Math.min(100, weight + (Math.random() - 0.5) * 10));
        });
        
        predictiveFactorsChart.data.datasets[0].data = predictionData.predictiveFactors.weights;
        predictiveFactorsChart.update();
        
        showNotification('Predictive factors updated!', 'success');
    }, 1000);
}

function viewOnMap() {
    showNotification('Redirecting to high-risk zones on map...', 'info');
    setTimeout(() => {
        // Pass filter to show only high-risk zones (severity >= 3)
        localStorage.setItem('mapFilter', JSON.stringify({
            minSeverity: 3,
            highlightHighRisk: true
        }));
        window.location.href = '/';
    }, 600);
}

function generateRecommendations() {
    showNotification('Generating AI recommendations...', 'info');
    
    setTimeout(() => {
        showRecommendationsModal();
        showNotification('Recommendations generated successfully!', 'success');
    }, 2000);
}

function showRecommendationsModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 600px;">
            <div class="modal-header">
                <h3><i class="fas fa-lightbulb"></i> AI-Generated Recommendations</h3>
                <button class="close-btn" onclick="this.closest('.modal').remove()">&times;</button>
            </div>
            <div class="modal-body">
                <div class="recommendation-item">
                    <h4>Highway Junction A1-B2</h4>
                    <ul>
                        <li>Deploy additional traffic signals during peak hours (7-9 AM, 5-7 PM)</li>
                        <li>Install weather monitoring systems for visibility alerts</li>
                        <li>Increase police patrol frequency by 40%</li>
                        <li>Consider speed limit reduction during adverse weather</li>
                    </ul>
                </div>
                <div class="recommendation-item">
                    <h4>Downtown Main St</h4>
                    <ul>
                        <li>Implement pedestrian crossing signals with extended timing</li>
                        <li>Create dedicated construction zone signage and barriers</li>
                        <li>Deploy traffic management personnel during construction hours</li>
                    </ul>
                </div>
                <div class="recommendation-item">
                    <h4>Industrial District Route</h4>
                    <ul>
                        <li>Implement mandatory speed restrictions for heavy vehicles</li>
                        <li>Install advanced weather warning systems</li>
                        <li>Create dedicated truck lanes during peak hours</li>
                    </ul>
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" onclick="this.closest('.modal').remove()">Close</button>
                <button class="btn btn-primary" onclick="exportRecommendations()">Export Recommendations</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    
    // Close modal when clicking outside
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

function exportRecommendations() {
    const recommendations = {
        timestamp: new Date().toISOString(),
        zones: [
            {
                name: "Highway Junction A1-B2",
                riskLevel: "Critical",
                recommendations: [
                    "Deploy additional traffic signals during peak hours (7-9 AM, 5-7 PM)",
                    "Install weather monitoring systems for visibility alerts",
                    "Increase police patrol frequency by 40%",
                    "Consider speed limit reduction during adverse weather"
                ]
            },
            {
                name: "Downtown Main St",
                riskLevel: "High",
                recommendations: [
                    "Implement pedestrian crossing signals with extended timing",
                    "Create dedicated construction zone signage and barriers",
                    "Deploy traffic management personnel during construction hours"
                ]
            },
            {
                name: "Industrial District Route",
                riskLevel: "High",
                recommendations: [
                    "Implement mandatory speed restrictions for heavy vehicles",
                    "Install advanced weather warning systems",
                    "Create dedicated truck lanes during peak hours"
                ]
            }
        ]
    };
    
    downloadReport(recommendations, 'ai-recommendations.json');
    showNotification('Recommendations exported successfully!', 'success');
}

function showModelDetails() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 800px;">
            <div class="modal-header">
                <h3><i class="fas fa-brain"></i> Machine Learning Model Details</h3>
                <button class="close-btn" onclick="this.closest('.modal').remove()">&times;</button>
            </div>
            <div class="modal-body">
                <div class="model-detail-section">
                    <h4>Primary Prediction Model</h4>
                    <p><strong>Algorithm:</strong> Random Forest Ensemble with 500 decision trees</p>
                    <p><strong>Features:</strong> 47 input features including weather, traffic, road conditions, temporal patterns</p>
                    <p><strong>Training Data:</strong> 500,000+ historical accident records from 2019-2024</p>
                    <p><strong>Validation:</strong> 5-fold cross-validation with 20% holdout test set</p>
                    <p><strong>Update Frequency:</strong> Retrained weekly with new incident data</p>
                </div>
                
                <div class="model-detail-section">
                    <h4>Weather Impact Model</h4>
                    <p><strong>Architecture:</strong> Classical ML models (Random Forest / Logistic Regression / SVM)</p>
                    <p><strong>Input Data:</strong> Historical weather patterns and accident records</p>
                    <p><strong>Specialization:</strong> Estimates accident probability with weather as a factor</p>
                    <p><strong>Performance:</strong> Varies by model and training set (see individual model cards)</p>
                </div>
                
                <div class="model-detail-section">
                    <h4>Traffic Pattern Model</h4>
                    <p><strong>Architecture:</strong> Classical ML models: SVM (Calibrated LinearSVC), Logistic Regression, Random Forest</p>
                    <p><strong>Time Series:</strong> Analyzes traffic flow patterns over time</p>
                    <p><strong>Data Sources:</strong> Real-time traffic sensors, GPS data, mobile app data</p>
                    <p><strong>Prediction Window:</strong> Up to 7 days with hourly granularity</p>
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" onclick="this.closest('.modal').remove()">Close</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    
    // Close modal when clicking outside
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

// Notification system
function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(notification => notification.remove());
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    
    const icon = type === 'success' ? 'fas fa-check-circle' : 
                type === 'error' ? 'fas fa-exclamation-circle' : 
                'fas fa-info-circle';
    
    notification.innerHTML = `
        <i class="${icon}"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(notification);
    
    // Show notification
    setTimeout(() => {
        notification.classList.add('show');
    }, 100);
    
    // Hide notification after 4 seconds
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 300);
    }, 4000);
}

// --- Quick Predict UI helpers ---
function setupPredictUI() {
    const loc = document.getElementById('predict-location');
    const latEl = document.getElementById('predict-lat');
    const lngEl = document.getElementById('predict-lng');
    const stateEl = document.getElementById('predict-state');
    if (!loc || !latEl || !lngEl || !stateEl) return;

    loc.addEventListener('change', () => {
        const val = loc.value;
        if (val === 'custom') {
            latEl.disabled = false;
            lngEl.disabled = false;
            latEl.value = '';
            lngEl.value = '';
            stateEl.value = '';
            latEl.focus();
            return;
        }
        if (!val) {
            latEl.disabled = true;
            lngEl.disabled = true;
            latEl.value = '';
            lngEl.value = '';
            return;
        }
        const [lat, lng, state] = val.split(',');
        latEl.value = lat;
        lngEl.value = lng;
        stateEl.value = state || '';
        latEl.disabled = true;
        lngEl.disabled = true;
    });

    // Default to New York preset
    if (loc && !loc.value) {
        loc.value = '40.7128,-74.0060,NY';
        const event = new Event('change');
        loc.dispatchEvent(event);
    }
}

async function predictFromUI() {
    const month = parseInt(document.getElementById('predict-month')?.value || '0', 10);
    const hour = parseInt(document.getElementById('predict-hour')?.value || '0', 10);
    const lat = parseFloat(document.getElementById('predict-lat')?.value || '0');
    const lng = parseFloat(document.getElementById('predict-lng')?.value || '0');
    const state = (document.getElementById('predict-state')?.value || 'NA').trim();
    const out = document.getElementById('predict-output');

    // Basic validation
    if (isNaN(lat) || isNaN(lng)) {
        if (out) out.textContent = 'Please select a location preset or enter valid lat/lng in Custom mode.';
        return;
    }
    try {
        const resp = await fetch('/api/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ month, hour, lat, lng, state })
        });
        if (!resp.ok) {
            if (out) out.textContent = 'Prediction failed. Try again.';
            return;
        }
        const data = await resp.json();
        // Expecting predictions per model
        const lines = [];
        const results = data && (data.results || data.predictions);
        if (results) {
            Object.entries(results).forEach(([model, pred]) => {
                const p = pred || {};
                if (p.error) {
                    lines.push(`${model}: error - ${p.error}`);
                    return;
                }
                const prob = p.prob_high_severity ?? p.probability ?? null;
                const label = typeof p.pred === 'number' ? (p.pred >= 1 ? 'High' : 'Low') : (p.label || 'N/A');
                const probText = prob != null ? ` (prob: ${(prob*100).toFixed(1)}%)` : '';
                lines.push(`${model}: ${label}${probText}`);
            });
        } else if (data) {
            lines.push(JSON.stringify(data));
        }
        if (out) out.textContent = lines.length ? lines.join('\n') : 'No prediction received.';
    } catch (e) {
        if (out) out.textContent = 'Prediction error: ' + e.message;
    }
}

// expose for onclick
window.predictFromUI = predictFromUI;