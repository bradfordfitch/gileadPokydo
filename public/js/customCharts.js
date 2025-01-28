console.log("Custom charts on")
const chartMessageInput = document.getElementById("chartMessageInput");

function createCustomHorizontalBarChart(data, title = "", showLegend = true, showValues = true, showPercentages = true, location = "customChart") {
    const backupColorClasses = ["#007bff", "#6c757d", "#28a745", "#dc3545", "#ffc107", "#17a2b8", "#f8f9fa", "#343a40"];
    let backupColorIndex = 0;
  
    const container = document.getElementById(location);
    if (!container) {
        console.error("Container not found!");
        return;
    }
  
    // Clear previous content in the container
    container.innerHTML = "";

    if (title) {
        const titleElement = document.createElement("h4");
        titleElement.style.textAlign = "center";
        titleElement.style.marginBottom = "15px";
        titleElement.textContent = title;
        container.appendChild(titleElement);
    }
  
    // Calculate total value for percentage calculations
    const totalValue = data.reduce((sum, item) => sum + item.value, 0);
  
    // Create the chart container
    const chart = document.createElement("div");
    chart.style.display = "flex";
    chart.style.height = "50px";
    chart.style.width = "100%";
    chart.style.border = "1px solid #ccc";
    chart.style.position = "relative";
  
    const legendContainer = document.createElement("div");
    legendContainer.style.display = "flex";
    legendContainer.style.flexWrap = "wrap";
    legendContainer.style.justifyContent = "center";
    legendContainer.style.marginTop = "10px";
  
    // Loop through data and create segments for each category
    data.forEach(item => {
        console.log("ITEM: ", item)
        const { label, value, color } = item;
        const percentage = (value / totalValue) * 100;
        const finalColor = color || backupColorClasses[backupColorIndex++ % backupColorClasses.length];
        const fontColor = fontColorBasedOnBrightness(finalColor);
  
        // Create a segment for this category
        const segment = document.createElement("div");
        segment.style.flexGrow = percentage.toFixed(2);
        segment.style.backgroundColor = finalColor;
        segment.style.height = "100%";
        segment.style.position = "relative";
        segment.style.color = fontColor;
        segment.setAttribute("data-bs-toggle", "tooltip");
        segment.setAttribute("data-bs-html", "true");
        segment.setAttribute(
            "title",
            `${label}:<br>
            Value: ${value.toLocaleString()}<br>
            % of Total: ${percentage.toFixed(0)}%`
        );
  
        // Add data label if needed
        if ((showValues || showPercentages) && percentage >= 5) {
            const dataLabel = document.createElement("div");
            dataLabel.style.position = "absolute";
            dataLabel.style.top = "50%";
            dataLabel.style.left = "50%";
            dataLabel.style.transform = "translate(-50%, -50%)";
            dataLabel.style.fontSize = "12px";
            dataLabel.style.color = fontColor;
            dataLabel.style.textAlign = "center";
  
            // Set label content based on options
            const valueText = showValues ? value.toLocaleString("en") : "";
            const percentText = showPercentages ? `${percentage.toFixed(0)}%` : "";
            dataLabel.innerHTML = `${valueText}${showValues && showPercentages ? "<br>" : ""}${percentText}`;
  
            segment.appendChild(dataLabel);
        }
  
        // Append the segment to the chart
        chart.appendChild(segment);
  
        // Create a legend item if showLegend is true
        if (showLegend) {
            const legendItem = document.createElement("div");
            legendItem.style.display = "flex";
            legendItem.style.alignItems = "center";
            legendItem.style.margin = "5px";
  
            const colorSquare = document.createElement("div");
            colorSquare.style.width = "15px";
            colorSquare.style.height = "15px";
            colorSquare.style.borderRadius = "50%"; // Change to "0" for squares
            colorSquare.style.backgroundColor = finalColor;
            colorSquare.style.marginRight = "5px";
  
            const legendText = document.createElement("span");
            legendText.textContent = label;
            legendText.style.fontSize = "14px";
  
            legendItem.appendChild(colorSquare);
            legendItem.appendChild(legendText);
            legendContainer.appendChild(legendItem);
        }
    });
  
    // Append the chart and legend (if applicable) to the container
    container.appendChild(chart);
    if (showLegend) {
        container.appendChild(legendContainer);
    }
  
    // Initialize Bootstrap tooltips
    const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
    tooltipTriggerList.forEach(tooltipTriggerEl => {
        new bootstrap.Tooltip(tooltipTriggerEl);
    });
}

function createBarChart(data, title, showValues = true, showPercentages = false, containerId = 'customChart') {
    const container = document.getElementById(containerId);

    if (!container) {
        console.error(`Container with ID "${containerId}" not found!`);
        return;
    }

    // Clear previous content
    container.innerHTML = "";

    // Add chart title
    if (title) {
        const titleElement = document.createElement("h4");
        titleElement.style.textAlign = "center";
        titleElement.style.marginBottom = "15px";
        titleElement.style.fontSize = "1.5rem";
        titleElement.textContent = title;
        container.appendChild(titleElement);
    }

    // Create canvas for the chart
    const canvas = document.createElement('canvas');
    canvas.id = 'barChartCanvas';
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    container.appendChild(canvas);

    // Dynamic width calculation based on number of categories
    const dynamicWidth = Math.max(data.length * 80, 600);
    canvas.width = dynamicWidth;
    container.style.overflowX = "auto"; // Enable horizontal scrolling if needed

    // Extract labels, values, and colors from data
    const labels = data.map(item => item.label);
    const values = data.map(item => item.value);
    const backgroundColors = data.map(item => item.color || '#007bff');

    // Chart.js configuration
    const chartData = {
        labels: labels,
        datasets: [{
            data: values,
            backgroundColor: backgroundColors
        }]
    };

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            datalabels: {
                anchor: 'end',
                align: 'end',
                color: '#000',
                font: {
                    size: data.length > 8 ? 10 : 14 // Adjust font size based on number of categories
                },
                display: showValues || showPercentages,
                formatter: (value) => {
                    const percentage = ((value / values.reduce((a, b) => a + b, 0)) * 100).toFixed(0) + '%';
                    return showPercentages ? `${value.toLocaleString()} (${percentage})` : value.toLocaleString();
                }
            },
            legend: {
                display: false
            }
        },
        scales: {
            y: {
                beginAtZero: true,
                ticks: {
                    font: {
                        size: 14
                    }
                },
                grid: {
                    display: false  // Hide grid lines
                }
            },
            x: {
                ticks: {
                    font: {
                        size: data.length > 8 ? 10 : 14
                    },
                    autoSkip: false,
                    maxRotation: 45,  // Rotate labels for better readability
                    minRotation: 20
                },
                grid: {
                    display: false  // Hide grid lines
                }
            }
        },
        layout: {
            padding: {
                top: 20,
                bottom: 20
            }
        }
    };

    // Initialize Chart.js bar chart
    new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: chartData,
        options: options
    });
}

function createDonutChart(data, title = "", showValues = true, showPercentages = true, containerId = 'customChart') {
    const backupColorClasses = ["#007bff", "#6c757d", "#28a745", "#dc3545", "#ffc107", "#17a2b8", "#f8f9fa", "#343a40"];
    let backupColorIndex = 0;

    const container = document.getElementById(containerId);

    if (!container) {
        console.error(`Container with ID "${containerId}" not found!`);
        return;
    }

    // Clear previous chart content
    container.innerHTML = '';

    // Add chart title
    if (title) {
        const titleElement = document.createElement("h4");
        titleElement.style.textAlign = "center";
        titleElement.style.marginBottom = "15px";
        titleElement.textContent = title;
        container.appendChild(titleElement);
    }

    // Create canvas element for the Chart.js chart
    const canvas = document.createElement('canvas');
    canvas.id = 'donutChartCanvas';
    canvas.style.width = '300px';
    canvas.style.height = '300px';
    container.style.textAlign = 'center'; // Center the canvas horizontally
    container.appendChild(canvas);

    // Calculate total sum for percentage calculation
    const totalSum = data.reduce((sum, item) => sum + item.value, 0);

    // Extract labels, values, and assign colors with fallback options
    const labels = data.map(item => item.label);
    const values = data.map(item => item.value);
    const backgroundColors = data.map(item => item.color || backupColorClasses[backupColorIndex++ % backupColorClasses.length]);

    // Chart.js configuration
    const chartData = {
        labels: labels,
        datasets: [{
            data: values,
            backgroundColor: backgroundColors,
            hoverOffset: 4
        }]
    };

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
                display: (context) => showValues || showPercentages,
                formatter: (value, context) => {
                    const percentage = Math.round((value / totalSum) * 100) + '%'; // Removed decimal places
                    return `${value.toLocaleString("en")} (${percentage})`;
                }
            },
            legend: {
                display: true,
                position: 'bottom'
            },
            tooltip: {
                callbacks: {
                    label: (tooltipItem) => {
                        const label = tooltipItem.label;
                        const value = tooltipItem.raw;
                        const percentage = ((value / totalSum) * 100).toFixed(2) + '%';
                        return `${label}: ${value} (${percentage})`;
                    }
                }
            }
        },
        cutout: '50%' // Create the donut effect
    };

    // Initialize Chart.js donut chart
    new Chart(canvas.getContext('2d'), {
        type: 'doughnut',
        data: chartData,
        options: options
    });
}


// Helper function to get coordinates for a given percent (for pie chart slices)
function getCoordinatesForPercent(percent) {
    const x = Math.cos(2 * Math.PI * percent) * 16 + 16;
    const y = Math.sin(2 * Math.PI * percent) * 16 + 16;
    return [x, y];
}

// Helper function to determine font color based on background brightness
function fontColorBasedOnBrightness(hexColor) {
    const rgb = hexColor.replace("#", "").match(/.{2}/g).map(x => parseInt(x, 16));
    const brightness = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    return brightness > 0.5 ? "#000" : "#fff";
}

document.querySelectorAll(".downloadChart").forEach(button => {
    button.addEventListener("click", function (event) {
        event.preventDefault();
        const imageSize = this.getAttribute("image-size");
        createChartImage(imageSize);
    });
});

// Function to create and download PNG of the chart
function createChartImage(imageSize) {
    const chartElement = document.getElementById("customChart");

    if (!chartElement) {
        console.error("Chart element not found!");
        return;
    }

    // Backup original styles
    const originalMaxHeight = chartElement.style.maxHeight;
    const originalOverflow = chartElement.style.overflow;
    const originalHeight = chartElement.style.height;

    // Temporarily remove height restrictions to capture full content
    chartElement.style.maxHeight = "none";
    chartElement.style.overflow = "visible";
    chartElement.style.height = "auto";

    // Set sizes for different image size options
    const sizeMap = {
        small: 1.5,  // Scale factor for small image
        medium: 2,   // Scale factor for medium image
        large: 3     // Scale factor for large image
    };

    const scaleFactor = sizeMap[imageSize] || sizeMap.medium; // Default to medium size

    html2canvas(chartElement, {
        scale: scaleFactor,
        backgroundColor: "white", // Ensures a white background for the image
        scrollY: -window.scrollY, // Capture full content even if scrolled
        windowHeight: chartElement.scrollHeight // Capture full content height
    }).then(canvas => {
        // Restore original styles after capture
        chartElement.style.maxHeight = originalMaxHeight;
        chartElement.style.overflow = originalOverflow;
        chartElement.style.height = originalHeight;

        // Create a link to download the image
        const link = document.createElement("a");
        link.href = canvas.toDataURL("image/png");
        link.download = `custom_chart_${imageSize}.png`;
        link.click();
    }).catch(error => {
        console.error("Failed to create chart image:", error);

        // Restore styles in case of error
        chartElement.style.maxHeight = originalMaxHeight;
        chartElement.style.overflow = originalOverflow;
        chartElement.style.height = originalHeight;
    });
}




document.addEventListener("DOMContentLoaded", () => {
    
    const chartTypeMenu = document.getElementById("chartTypeMenu");
  
    // Event listener for chart type menu items
    chartTypeMenu.addEventListener("click", (event) => {
      event.preventDefault();
      const chartType = event.target.getAttribute("data-chart-type");
      if (chartType) {
        insertChartType(chartType);
      }
    });
  
    // Function to insert chart type at cursor position in the input
    function insertChartType(chartType) {
        const input = document.getElementById("chartMessageInput");
        const cursorPosition = input.selectionStart;
        const textBeforeCursor = input.value.substring(0, cursorPosition);
        const textAfterCursor = input.value.substring(cursorPosition);
      
        // Check if the input is empty
        if (input.value.trim() === "") {
          input.value = `Create a ${chartType} containing `;
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length); // Place cursor at the end
          return;
        }
      
        // Check if a space is needed before or after the inserted chart type
        const needsSpaceBefore = textBeforeCursor.length > 0 && !/\s$/.test(textBeforeCursor);
        const needsSpaceAfter = textAfterCursor.length > 0 && !/^\s/.test(textAfterCursor);
      
        // Build the new value with appropriate spacing
        const spaceBefore = needsSpaceBefore ? " " : "";
        const spaceAfter = needsSpaceAfter ? " " : "";
        input.value = `${textBeforeCursor}${spaceBefore}${chartType}${spaceAfter}${textAfterCursor}`;
      
        // Set the cursor position after the inserted chart type
        const newCursorPosition = cursorPosition + spaceBefore.length + chartType.length;
        input.focus();
        input.setSelectionRange(newCursorPosition, newCursorPosition);
    }
        
});
  
// Autocomplete Chart Type
document.addEventListener("DOMContentLoaded", () => {
    const chartSuggestionDiv = document.getElementById("chartSuggestionDiv");
    const chartSuggestionSpan = chartSuggestionDiv.querySelector(".halfP");
  
    const chartTypes = ["horizontal stacked bar chart", "bar chart", "donut chart"];
  
    chartMessageInput.addEventListener("input", () => {
      const inputText = chartMessageInput.value.toLowerCase().trim();
      const words = inputText.split(/\s+/); // Split input by spaces
      const latestWord = words[words.length - 1]; // Get the last word
    //   console.log("Latest word: ", latestWord);
  
      // Only suggest if the latest word has at least 2 characters
      if (latestWord.length >= 2) {
        const matchingChart = chartTypes.find((chart) => chart.startsWith(latestWord));
  
        if (matchingChart) {
          // Hide the suggestion if the user has already typed the full chart name
          if (latestWord === matchingChart.toLowerCase()) {
            chartSuggestionSpan.textContent = "";
            chartSuggestionDiv.classList.add("d-none");
            chartSuggestionDiv.classList.remove("d-block");
          } else {
            chartSuggestionSpan.textContent = matchingChart + " (Hit Tab)";
            chartSuggestionDiv.classList.remove("d-none");
            chartSuggestionDiv.classList.add("d-block");
          }
        } else {
          chartSuggestionSpan.textContent = "";
          chartSuggestionDiv.classList.add("d-none");
          chartSuggestionDiv.classList.remove("d-block");
        }
      } else {
        chartSuggestionSpan.textContent = "";
        chartSuggestionDiv.classList.add("d-none");
        chartSuggestionDiv.classList.remove("d-block");
      }
    });
  
    chartMessageInput.addEventListener("keydown", (event) => {
      if (event.key === "Tab" && chartSuggestionSpan.textContent.length > 0) {
        event.preventDefault(); // Prevent default Tab behavior
  
        const inputText = chartMessageInput.value;
        const words = inputText.trim().split(/\s+/);  // Trim leading/trailing spaces before splitting
        const latestWord = words[words.length - 1];   // Get the last word
  
        const matchingChart = chartTypes.find((chart) => chart.startsWith(latestWord.toLowerCase()));
        if (matchingChart) {
          words[words.length - 1] = matchingChart; // Replace the latest word with the full chart name
          chartMessageInput.value = words.join(" "); // Update the input value
          chartSuggestionSpan.textContent = ""; // Clear suggestion
          chartSuggestionDiv.classList.add("d-none");
          chartSuggestionDiv.classList.remove("d-block");
        }
      }
    });
});
  
// API Calls
const chartChatHistory = [];
const chartSendButton = document.getElementById("chartSendButton");

chartMessageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        document.getElementById("chartSendButton").click();
    }
});

const fetchData = async (url, method = "GET", body = null) => {
    console.log("Fetching data...");
    try {
      const options = { method, headers: { "Content-Type": "application/json" } };
      if (body) options.body = JSON.stringify(body);
  
      const response = await fetch(url, options);
      const data = await response.json();
  
      if (!response.ok) {
        throw new Error(data.message || "Something went wrong.");
      }
  
      return data;
    } catch (error) {
      console.error(`Fetch error: ${error.message}`);
      throw error;
    }
};


const diagnose = async (apiObject) => {
    console.log("Hit diagnose chart.")

    try {
      const response = await fetchData(`/poky/charts/diagnose/${scenarioId}`, "POST", { apiObject });
      
      console.log("Data from DIAGNOSE:")
      console.log(response)

      return response
    } catch (error) {
      addChartMessage("Something went wrong. Please try again.", "ai");
    }
};

// const prepare = async (scenarioId, categories, valueType, chartType) => {
//     console.log("Hit prepare chart.")

//     try {
//         const response = await fetchData(`/poky/charts/prepare/${scenarioId}`, "POST", { chatHistory: chartChatHistory, categories, valueType, chartType });
//         // const validCategories = ["action", "question", "misc"];
    
//         console.log("Response from prepare function: ")
//         console.log(response)
    
//         return { valid: response.valid, data: response.data, ...response.arguments, chartType };
//     } catch (error) {
//         addChartMessage("Something went wrong. Please try again.", "ai");
//     }
// }

document.querySelectorAll(".promptExamples").forEach(prompt => {
    prompt.addEventListener("click", () => {
        const text = prompt.innerText;
        chartMessageInput.value = text;
        document.getElementById("chartSendButton").click();
    })
})

chartSendButton.addEventListener("click", async () => {
    try {
        const apiObject = processUserChartMessage();
        const diagnoseResponse = await diagnose(apiObject);

        console.log("Diagnose Reponse:")
        console.log(diagnoseResponse)

        if (!diagnoseResponse.valid) {
            addChartMessage(diagnoseResponse.message || "Invalid input. Please try again.", "ai");
            chartChatHistory.push({ role: "assistant", content: diagnoseResponse.message || "Invalid input. Please try again." });
            return;
        }

        const { chartData, chartType, title } = diagnoseResponse;

        if (chartType === 'hsbc') {
            createCustomHorizontalBarChart(chartData, title);
        } else if (chartType === 'bar') {
            createBarChart(chartData, title);
        } else if (chartType === 'donut') {
            createDonutChart(chartData, title);
        }

    } catch (error) {
        console.error("Error:", error);
        addChartMessage(error.message, "ai");
    } finally {
        toggleChartSpinner(false);
    }
});


const chartChatMessagesContainer = document.getElementById("chartChatMessagesContainer");

function addChartMessage(content, sender, isHTML = false) {
    const message = document.createElement("div");
    message.classList.add("message", sender === "user" ? "user-message" : "ai-message");
    
    if (isHTML) {
        message.innerHTML = content; // Allows HTML content
    } else {
        message.textContent = content; // Keeps it plain text
    }

    chartChatMessagesContainer.appendChild(message);
    chartChatMessagesContainer.scrollTop = chartChatMessagesContainer.scrollHeight; // Auto-scroll to the bottom
}

const toggleChartSpinner = (show) => {
    const aiSpinner = document.getElementById("chartAiSpinner")
    aiSpinner.classList.toggle("d-none", !show);
    chartSendButton.classList.toggle("d-none", show);
};

const processUserChartMessage = () => {
    console.log("Processing user CHART message...")
    const message = chartMessageInput.value.trim();
    if (!message) return;

    apiObject = { role: "user", content: message }
  
    // Clear input field
    chartMessageInput.value = "";
  
    toggleChartSpinner(true);
  
    // Display user message
    addChartMessage(message, "user");
  
    // Save user message to temporary chathistory
    chartChatHistory.push(apiObject);

    return apiObject;
}