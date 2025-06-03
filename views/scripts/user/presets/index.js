const filterImperial = document.getElementById("filterImperial")
const filterMetric = document.getElementById("filterMetric")

const projectId = document.getElementById("data").getAttribute("data-project-id");

let includeImperial = true;
let includeMetric = true;


function createHorizontalBarChart(containerId, data, options = {}) {
    const container = document.getElementById(containerId);
    container.innerHTML = ''; // Clear existing content
  
    // Create the main container for the bar chart
    const chartContainer = document.createElement('div');
    chartContainer.style.display = 'flex';
    chartContainer.style.height = options.height || '40px'; // Adjusted height to accommodate labels
    chartContainer.style.width = options.width || '100%';
    chartContainer.style.border = options.border || '1px solid #ccc';
    chartContainer.style.borderRadius = options.borderRadius || '25px';
    chartContainer.style.overflow = 'hidden';
  
    let totalValue = data.reduce((sum, item) => sum + item.value, 0);
  
    data.forEach(item => {
      const barSegment = document.createElement('div');
      barSegment.style.flexGrow = item.value;
      barSegment.style.backgroundColor = item.color || '#000';
      barSegment.style.width = `${(item.value / totalValue) * 100}%`;
      barSegment.style.display = 'flex';
      barSegment.style.flexDirection = 'column';
      barSegment.style.justifyContent = 'center';
      barSegment.style.alignItems = 'center';
      barSegment.style.color = item.textColor || '#fff';
      barSegment.style.fontSize = options.fontSize || '14px';
      barSegment.style.fontWeight = options.fontWeight || 'bold';
      barSegment.style.padding = '5px';
      barSegment.style.textAlign = 'center';
  
      if (options.showValues && item.value > 10) {
        barSegment.innerHTML = `<div style="font-size: 16px; font-weight: bold;">${item.value}${options.unit || ''}</div><div style="font-size: 14px; font-weight: bold;">${item.label || ''}</div>`;
      }
  
      // Ensure text color contrast
      if (item.value / totalValue > 0.5) {
        barSegment.style.color = options.darkTextColor || '#000';
      } else {
        barSegment.style.color = options.lightTextColor || '#fff';
      }
  
      chartContainer.appendChild(barSegment);
    });
  
    container.appendChild(chartContainer);
}
  
  
document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".chart-container").forEach(container => {
        const presetId = container.id.replace('chartContainer', '');
        const assignedPercent = parseInt(container.getAttribute("data-assigned"), 10);
        const sharedPercent = 100 - assignedPercent;
    
        const data = [
            { value: assignedPercent, color: '#e6e6e6', textColor: '#000', label: `${assignedPercent < 20 ? 'Asgd' : 'Assigned' }` },
            { value: sharedPercent, color: '#7dc7e3', textColor: '#000', label: `${sharedPercent < 20 ? 'Shrd' : 'Shared' }` }
        ];
    
        createHorizontalBarChart(container.id, data, { width: '100%', height: '40px', showValues: true, unit: '%', darkTextColor: '#000', lightTextColor: '#000' });
    });
});
  
  

const filterSpaces = (unit, include) => {
    const x = "."+unit
    if (include === false) {
        document.querySelectorAll(x).forEach(preset => {
            preset.classList.add('d-none');
        })
    } else {
        document.querySelectorAll(x).forEach(preset => {
            preset.classList.remove('d-none');
        })
    }
}

document.addEventListener("DOMContentLoaded", () => {
    filterImperial.addEventListener("click", () => {
        includeImperial = !includeImperial
        filterSpaces('sf', includeImperial)

        // Toggle between the two button classes for visual feedback
        filterImperial.classList.toggle("btn-secondary");
        filterImperial.classList.toggle("btn-outline-secondary");
    })
    
    
    filterMetric.addEventListener("click", () => {
        includeMetric = !includeMetric
        filterSpaces('sqm', includeMetric)

        // Toggle between the two button classes for visual feedback
        filterMetric.classList.toggle("btn-secondary");
        filterMetric.classList.toggle("btn-outline-secondary");
    })
})

// Preset Category Stuff
const presetCategoryModal = document.getElementById("presetCategoryModal");
const myPresetCategoryModal = new bootstrap.Modal(presetCategoryModal);
let currentUpdateFunction = null; // Store the current update function

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".presetCategory").forEach(cat => {
        cat.addEventListener("click", () => {
            const scenarioId = cat.getAttribute("scenario-id");
            console.log(scenarioId)
            const confirmUpdatePresetCategoryButton = document.getElementById("confirmUpdatePresetCategoryButton");

            // Remove the previously assigned event listener if there is one
            if (currentUpdateFunction) {
                confirmUpdatePresetCategoryButton.removeEventListener("click", currentUpdateFunction);
            }

            // Create a new update function and assign it
            currentUpdateFunction = () => updatePresetCategory(scenarioId);
            confirmUpdatePresetCategoryButton.addEventListener("click", currentUpdateFunction);

            myPresetCategoryModal.show();
        });
    });
});

const updatePresetCategory = (scenarioId) => {
    console.log(scenarioId)
    myPresetCategoryModal.hide();
    const newCategoryInput = document.getElementById("presetCategoryField");

    const url = `/user/assumptions/presets/${scenarioId}/updatePresetCategory`;
    
    fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({ presetCategory: newCategoryInput.value }) // Send the input's value
    })
    .then(response => {
        if (!response.ok) {
          throw new Error('Network response was not ok');
        }
        console.log("Preset Category Updated");
        showAlert('Preset Category Updated', 'success');

       const presetCategory = document.querySelector(`.presetCategory[scenario-id="${scenarioId}"]`); // Correct query selector

       presetCategory.innerText = newCategoryInput.value; // Update with the input's value
    })
    .catch(error => {
        showAlert('Error updating preset category', 'danger');
    });
};

// Filtering Presets
document.addEventListener("DOMContentLoaded", () => {

    document.querySelectorAll(".presetFilter").forEach(filter => {
        filter.addEventListener("click", () => {
            let filterStatus = filter.getAttribute("filter-on");
            let category = filter.getAttribute("preset-category")
            console.log("Filter Status: ", filterStatus)
            console.log("Category: ", category)

            if (filterStatus === 'true') {
                console.log("Making it hallow")
                filter.classList.remove("btn-secondary")
                filter.classList.add("btn-outline-secondary")
                filter.setAttribute("filter-on", "false")
                if (category === "No-Category") { 
                    filterPresetCategories("none", false)
                } else {
                    filterPresetCategories(category, false)
                }
            } else {
                console.log("Making it whole")
                filter.classList.remove("btn-outline-secondary")
                filter.classList.add("btn-secondary")
                filter.setAttribute("filter-on", "true")

                if (category === "No-Category") { 
                    filterPresetCategories("none", true)
                } else {
                    filterPresetCategories(category, true)
                }
            }
        })
    })
})

function filterPresetCategories(category, include) {
    console.log("Hit filter presets")
    if (include) {
        document.querySelectorAll(`.filterablePreset[preset-category="${category}"]`).forEach(preset => {
            preset.classList.remove("d-none")
        })
    } else {
        document.querySelectorAll(`.filterablePreset[preset-category="${category}"]`).forEach(preset => {
            preset.classList.add("d-none")
        })
    }
}


function showAlert(message, type) {
    const alertPlaceholder = document.getElementById('alertPlaceholder');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show`;
    alert.role = 'alert';
    alert.innerHTML = `
        ${message}
        <button type="-button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;

    alertPlaceholder.appendChild(alert);

    setTimeout(() => {
        alert.remove();
    }, 3000);
}

// Horizontal Stacked Bar Chart
// new Chart(document.getElementById('seatingChart'), {
//     type: 'bar',
//     options: {
//       indexAxis: 'y',
//       scales: {
//         x: {
//           stacked: true
//         },
//         y: {
//           stacked: true
//         }
//       },
//       plugins: {
//         legend: {
//           display: false
//         }
//       },
//     },
//     data: {
//       labels: ["Seating"], // Only one category
//       datasets: [{
//         label: 'Assigned Seats',
//         data: [30], // dynamic data for assigned seats
//         backgroundColor: "rgba(63,103,126,1)",
//         hoverBackgroundColor: "rgba(50,90,100,1)"
//       }, {
//         label: 'Shared Seats',
//         data: [70], // dynamic data for shared seats
//         backgroundColor: "rgba(163,103,126,1)",
//         hoverBackgroundColor: "rgba(140,85,100,1)"
//       }]
//     }
//   });
  


// Help Videos
document.getElementById('helpButton').addEventListener('click', function() {
    let videoContainer = document.getElementById('videoContainer');
    
    // Toggle video display logic
    if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
      const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/NByssKop9yM?si=r0tFrgaQvu2RPjMr"   title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
      videoContainer.style.display = 'block';
      videoContainer.innerHTML = videoHTML + videoContainer.innerHTML; // Prepend to keep close button
    } else {
      videoContainer.style.display = 'none';
      videoContainer.innerHTML = ''; // Clear innerHTML to stop the video
    }
  });
  
  // Close button functionality
  document.getElementById('videoContainer').addEventListener('click', function(e) {
    if (e.target && e.target.id === 'closeButton') {
      let videoContainer = document.getElementById('videoContainer');
      videoContainer.style.display = 'none';
      videoContainer.innerHTML = ''; // Clear innerHTML to stop the video
    }
  });

  // Export Assumptions
  document.querySelectorAll('.exportAssumptions').forEach(button => {
    const scenarioId = button.getAttribute('scenario-id');
    const scenarioName = button.getAttribute('scenario-name');

    button.addEventListener('click', async function() {
        showAlert('Generating assumptions export...', 'primary', true);
    
        try {
          const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/export-assumptions`, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            }
          });
          
          if (!response.ok) {
            throw new Error('Failed to generate Excel file');
          }
          
          // Get the file as a blob
          const blob = await response.blob();
          
          // Create a download link and trigger the download
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${scenarioName}_assumptions_export.xlsx`;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
          
          showAlert('Export complete', 'success');
        } catch (error) {
          console.error('Error exporting assumptions:', error);
          showAlert('Error generating Excel file', 'danger');
        }
    })

  })
  
document.addEventListener('DOMContentLoaded', function() {
  // Get references to the input field and button
  const inputField = document.getElementById('presetCategoryField');
  const confirmButton = document.getElementById('confirmUpdatePresetCategoryButton');
  
  // Set initial button state (in case there's a default value)
  confirmButton.disabled = !inputField.value.trim();
  
  // Add event listener to check input value on every change
  inputField.addEventListener('input', function() {
    // Enable button if input has non-whitespace content, disable otherwise
    confirmButton.disabled = !this.value.trim();
  });
});


// Preset Search Functionality
document.addEventListener("DOMContentLoaded", function () {
    const searchInput = document.getElementById("presetSearchInput");
    const resultsContainer = document.createElement("div");

    // Set up the results container
    resultsContainer.id = "searchResults";
    resultsContainer.style.position = "absolute";
    resultsContainer.style.backgroundColor = "white";
    resultsContainer.style.maxHeight = "300px";
    resultsContainer.style.overflowY = "auto";
    resultsContainer.style.border = "1px solid #ccc";
    resultsContainer.style.borderRadius = "0.375rem";
    resultsContainer.style.boxShadow = "0 0.125rem 0.25rem rgba(0, 0, 0, 0.075)";
    resultsContainer.style.display = "none";
    resultsContainer.style.zIndex = "1050";
    
    // Position it below the search input
    function updatePosition() {
        const rect = searchInput.getBoundingClientRect();
        resultsContainer.style.top = `${rect.bottom + window.scrollY}px`;
        resultsContainer.style.left = `${rect.left + window.scrollX}px`;
        resultsContainer.style.width = `${rect.width}px`;
    }
    
    updatePosition();
    document.body.appendChild(resultsContainer);

    let searchTimeout;

    searchInput.addEventListener("input", function (e) {
        const searchTerm = e.target.value.trim();
        
        // Clear previous timeout
        clearTimeout(searchTimeout);
        
        if (searchTerm.length === 0) {
            resultsContainer.style.display = "none";
            return;
        }

        // Debounce search requests
        searchTimeout = setTimeout(() => {
            fetch(`/api/user/assumptions/presets/search?q=${encodeURIComponent(searchTerm)}`)
                .then((response) => response.json())
                .then((presets) => {
                    console.log("Search Results:", presets);
                    resultsContainer.innerHTML = "";
                    
                    if (presets.length === 0) {
                        resultsContainer.innerHTML = '<div style="padding: 15px; color: #6c757d;">No presets found</div>';
                    } else {
                        presets.forEach((preset) => {
                            const resultDiv = document.createElement("div");
                            resultDiv.style.padding = "12px 15px";
                            resultDiv.style.cursor = "pointer";
                            resultDiv.style.borderBottom = "1px solid #eee";
                            
                            // Create the preset name with unit and category badges
                            let displayHTML = `<div style="font-weight: 600;">${preset.name}`;
                            
                            // Add unit of measurement badge
                            const unitAbbrev = preset.unitOfMeasurement === 'Square Meters' ? 'SqM' : 'SF';
                            displayHTML += ` <span style="background-color: #0d6efd; color: white; padding: 2px 6px; border-radius: 0.375rem; font-size: 0.7rem; font-weight: normal; margin-left: 6px;">${unitAbbrev}</span>`;
                            
                            // Add category badge if it exists
                            if (preset.category) {
                                displayHTML += ` <span style="background-color: #6c757d; color: white; padding: 2px 8px; border-radius: 0.375rem; font-size: 0.75rem; font-weight: normal; margin-left: 6px;">${preset.category}</span>`;
                            }
                            displayHTML += '</div>';
                            
                            resultDiv.innerHTML = displayHTML;
                            
                            // Add hover effect
                            resultDiv.addEventListener("mouseenter", function() {
                                this.style.backgroundColor = "#f8f9fa";
                            });
                            
                            resultDiv.addEventListener("mouseleave", function() {
                                this.style.backgroundColor = "";
                            });
                            
                            resultDiv.addEventListener("click", () => {
                                window.location.href = `/user/assumptions/presets/${preset._id}`;
                            });
                            
                            resultsContainer.appendChild(resultDiv);
                        });
                    }
                    
                    updatePosition(); // Update position before showing
                    resultsContainer.style.display = "block";
                })
                .catch(error => {
                    console.error('Search error:', error);
                    resultsContainer.style.display = "none";
                });
        }, 300);
    });

    // Hide results when clicking outside
    document.addEventListener("click", function (e) {
        if (!searchInput.contains(e.target) && !resultsContainer.contains(e.target)) {
            resultsContainer.style.display = "none";
        }
    });

    // Hide results on escape key
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
            resultsContainer.style.display = "none";
            searchInput.blur();
        }
    });

    // Update position on window resize or scroll
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition);
});