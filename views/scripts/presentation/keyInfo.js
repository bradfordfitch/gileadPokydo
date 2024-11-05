const categoryColorsString = document.getElementById("data").getAttribute("categoryColors");
let categoryColors = JSON.parse(categoryColorsString);

const letThereBeColor = () => {
    const backupColorClasses = ["#007bff", "#6c757d", "#28a745", "#dc3545", "#ffc107", "#17a2b8", "#f8f9fa", "#343a40"]; // Example hex codes
    let backupColorIndex = 0; // Counter for backup colors
    
    const headers = document.querySelectorAll('.categoryTotals');
    
    headers.forEach(header => {
      const spaceCategory = header.getAttribute('spaceCategory').replace(/-/g, ' '); // Retrieve the category name
      
      const categoryColorObject = categoryColors.find(cat => cat.category === spaceCategory);
      // console.log("Category Color Object ", categoryColorObject)
      let finalColor = '';
  
      if (categoryColorObject && categoryColorObject.color) {
        // If a specific color is set, apply it
        const colorHex = categoryColorObject.color;
        finalColor = colorHex;
  
        header.style.backgroundColor = colorHex;
        
      } else {
        // No specific color set, use the next backup color
        const backupColor = backupColorClasses[backupColorIndex % backupColorClasses.length];
        finalColor = backupColor;
        
        header.style.backgroundColor = backupColor;
        
        // Increment the counter for the next card
        backupColorIndex++;
      }
  
      header.style.color = fontColorBasedOnBrightness(finalColor);
    
    });
}
  
function getBrightness(colorHex) {
    // Remove the hash at the start if it's there
    colorHex = colorHex.replace('#', '');

    // Parse the r, g, b values
    const r = parseInt(colorHex.substr(0, 2), 16);
    const g = parseInt(colorHex.substr(2, 2), 16);
    const b = parseInt(colorHex.substr(4, 2), 16);

    // Calculate brightness using YIQ equation
    return ((r * 299) + (g * 587) + (b * 114)) / 1000;
}
  
// Function to determine the font color based on the brightness
function fontColorBasedOnBrightness(colorHex) {
    // Dark background, return white; light background, return black
    return getBrightness(colorHex) > 128 ? '#000000' : '#FFFFFF';
}

// Color Category Total Headers
document.addEventListener('DOMContentLoaded', () => {
    letThereBeColor();
})
  
  
document.addEventListener("DOMContentLoaded", function() {
    const categoryTotalsDataElement = document.getElementById('data');
    const categoryTotals = JSON.parse(categoryTotalsDataElement.getAttribute('data-category-totals'));
    console.log("Category Totals:");
    console.log(categoryTotals);
  
    const labels = Object.keys(categoryTotals);
    const data = labels.map(label => categoryTotals[label].rentableArea);
  
    // Assume categoryColors is defined somewhere in your script
    // Similar to the letThereBeColor function
    const backupColorClasses = [
        '#007BFF', // Primary
        '#6C757D', // Secondary
        '#28A745', // Success
        '#DC3545', // Danger
        '#FFC107', // Warning
        '#0dcaf0', // Info
        '#F8F9FA', // Light
        '#343A40', // Dark
    ];
    let backupColorIndex = 0;
  
    const backgroundColors = labels.map(label => {
        const categoryColorObject = categoryColors.find(cat => cat.category === label);
        if (categoryColorObject && categoryColorObject.color) {
            return categoryColorObject.color;
        } else {
            const backupColor = backupColorClasses[backupColorIndex % backupColorClasses.length];
            backupColorIndex++;
            return backupColor;
        }
    });
  
    const totalRentableArea = data.reduce((acc, current) => acc + current, 0);
  
    const chartData = {
        labels: labels,
        datasets: [{
            data: data,
            backgroundColor: backgroundColors,
            hoverOffset: 4
        }]
    };
  
    // Make sure Chart and ChartDataLabels are correctly registered
    Chart.register(ChartDataLabels);
  
    const options = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
          datalabels: {
              color: (context) => {
                  const backgroundColor = context.dataset.backgroundColor[context.dataIndex];
                  return fontColorBasedOnBrightness(backgroundColor);
              },
              textAlign: 'center',
              display: (context) => {
                  const value = context.dataset.data[context.dataIndex];
                  const percentage = (value / totalRentableArea) * 100;
                  return percentage >= 2; // Only display if the percentage is 2 or higher
              },
              formatter: (value, context) => {
                  const percentage = Math.round((value / totalRentableArea) * 100) + '%';
                  return percentage;
              },
          },
          legend: {
              display: false // This will hide the legend
          },
          tooltip: {
              callbacks: {
                  label: (tooltipItem) => {
                      let label = tooltipItem.label;
                      let value = tooltipItem.parsed;
                      let percentage = ((value / totalRentableArea) * 100).toFixed(2) + '%';
                      return `${label}: ${value} RSF (${percentage})`;
                  }
              }
          }
        },
        cutout: '50%',
    };
  
    // Initialize the chart
    const ctx = document.getElementById('myDoughnutChart').getContext('2d');
    const myDoughnutChart = new Chart(ctx, {
        type: 'doughnut',
        data: chartData,
        options: options,
    });

    // Set a flag once the chart is fully rendered
    window.chartRendered = true;
});