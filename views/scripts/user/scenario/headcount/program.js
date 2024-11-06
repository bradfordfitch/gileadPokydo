const projectId = document.getElementById("data").getAttribute("data-project-id");
const scenarioId = document.getElementById("data").getAttribute("data-scenario-id");
const planningPopulation = document.getElementById("data").getAttribute("planningPopulation");
const missingCollaborationData = document.getElementById("data").getAttribute("missingCollaborationData");
const totalRentable = document.getElementById("data").getAttribute("totalRentable");
const totalUsable = document.getElementById("data").getAttribute("totalUsable");

const headcountModal = document.getElementById('headcountModal');
const myModal = new bootstrap.Modal(headcountModal);

const specialtySpaceModal = document.getElementById('specialtySpaceModal');
const specialtyModal = new bootstrap.Modal(specialtySpaceModal);
const specialtySpaceModalBody = document.getElementById("specialtySpaceModalBody");
const needMoreInfo = document.getElementById("data").getAttribute("needMoreInfo");
const spacesThatNeedMoreInfoString = document.getElementById("data").getAttribute("spacesThatNeedMoreInfo");
const spacesThatNeedMoreInfo = JSON.parse(spacesThatNeedMoreInfoString);
const saveSpecialtySpacesButton = document.getElementById("saveSpecialtySpaces")

const collaborationModal = document.getElementById('collaborationModal');
const myCollaborationModal = new bootstrap.Modal(collaborationModal);

// Used to prevent concurrent operations
let operationInProgress = false;

function beginOperation() {
  if (operationInProgress) {
    console.log('Please wait for the current operation to finish.');
    return false;
  } else {
    operationInProgress = true;
    // Usually, you would show some loading indicator to the user here.
    return true;
  }
}

function endOperation() {
  operationInProgress = false;
}

const categoryColorsString = document.getElementById("data").getAttribute("categoryColors");
let categoryColors = JSON.parse(categoryColorsString);

// Escalation Buttons
document.addEventListener("DOMContentLoaded", function() {
  const qtyCells = document.querySelectorAll('.qty-cell');

  qtyCells.forEach(qtyCell => {
      qtyCell.addEventListener('mouseover', function() {
          // Get the decrement and increment buttons
          const decrement = qtyCell.querySelector('.decrement');
          const increment = qtyCell.querySelector('.increment');

          // Check if decrement's quantity attribute is not 1
          if (decrement.getAttribute('space-quantity') !== "1") {
              decrement.classList.remove('d-none');
              
          }

          increment.classList.remove('d-none');
      });

      qtyCell.addEventListener('mouseout', function() {
          // Get the decrement and increment buttons
          const decrement = qtyCell.querySelector('.decrement');
          const increment = qtyCell.querySelector('.increment');

          // Add d-none class back to both buttons
          decrement.classList.add('d-none');
          increment.classList.add('d-none');
      });
  });
});

// Financial Analysis Stuff


document.addEventListener("DOMContentLoaded", () => {
  const currencySymbol = document.getElementById('currency')
  const insertCurrencySpots = document.querySelectorAll('.insertCurrency')

  currencySymbol.addEventListener("input", () => {
    const symbol = document.getElementById('currency').value
    insertCurrencySpots.forEach(spot => {
      spot.innerText = symbol
    })
  })
})

document.addEventListener('DOMContentLoaded', () => {
  // Function to format number with commas
  const formatNumberWithCommas = (number) => {
    return number.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  };

  // Function to parse a formatted number string back to a number
  const parseFormattedNumber = (formattedNumber) => {
    return parseFloat(formattedNumber.replace(/,/g, ''));
  };

  // Input fields
  const rentalRate = document.getElementById('rentalRate');
  const leaseTerm = document.getElementById('leaseTerm');
  const costToBuild = document.getElementById('costToBuild');
  const costSpaceAttributes = document.getElementById('costSpaceAttributes');
  const currencyInput = document.getElementById('currency');

  // Currency symbols spans
  const currencySymbols = document.querySelectorAll('.insertCurrency');

  // Project data
  const totalRentable = parseFloat(document.getElementById("data").getAttribute("totalRentable")) || 0;
  const totalUsable = parseFloat(document.getElementById("data").getAttribute("totalUsable")) || 0;

  // Result spans
  const totalLeaseCostSpan = document.getElementById('totalLeaseCost');
  const totalBuildOutCostSpan = document.getElementById('totalBuildOutCost');
  const totalProjectCostSpan = document.getElementById('totalProjectCost');

  // Helper functions
  const getCurrencySymbol = () => currencyInput.value || '$';
  const updateCurrencySymbols = () => {
    const symbol = getCurrencySymbol();
    currencySymbols.forEach(span => span.textContent = symbol);
  };

  // Format the initial value
  costSpaceAttributes.value = formatNumberWithCommas(costSpaceAttributes.value);

  // Event listener to format input value on input
  costSpaceAttributes.addEventListener('input', (e) => {
    const value = e.target.value.replace(/,/g, ''); // Remove existing commas
    if (!isNaN(value) && value !== '') {
      e.target.value = formatNumberWithCommas(value);
    }
  });

  // Event listener to reformat value on blur
  costSpaceAttributes.addEventListener('blur', (e) => {
    const value = e.target.value.replace(/,/g, ''); // Remove existing commas
    if (!isNaN(value) && value !== '') {
      e.target.value = formatNumberWithCommas(value);
    }
  });

  // Initialization
  updateCurrencySymbols(); // Update currency symbols based on default value or user selection

  // Event listener for currency change
  currencyInput.addEventListener('input', () => {
    saveCurrencySymbol(currencyInput.value)
    updateCurrencySymbols();
    calculateAllCosts(); // Recalculate all costs to update currency symbols
  });

  // Calculation functions
  const calculateLeaseCost = () => {
    const rentalRateValue = parseFormattedNumber(rentalRate.value);
    const leaseTermValue = parseFormattedNumber(leaseTerm.value);
    if (rentalRateValue && leaseTermValue) {
      const leaseCost = rentalRateValue * totalRentable * leaseTermValue;
      totalLeaseCostSpan.textContent = formatNumberWithCommas(leaseCost);
      return leaseCost;
    } else {
      totalLeaseCostSpan.textContent = '';
      return 0;
    }
  };

  const calculateBuildOutCost = () => {
    const costToBuildValue = parseFormattedNumber(costToBuild.value);
    const costSpaceAttributesValue = parseFormattedNumber(costSpaceAttributes.value);
    if (costToBuildValue || costSpaceAttributesValue) {
      const buildOutCost = (costToBuildValue || 0) * totalUsable + (costSpaceAttributesValue || 0);
      totalBuildOutCostSpan.textContent = formatNumberWithCommas(buildOutCost);
      return buildOutCost;
    } else {
      totalBuildOutCostSpan.textContent = '';
      return 0;
    }
  };

  const calculateTotalProjectCost = () => {
    const totalCost = calculateLeaseCost() + calculateBuildOutCost();
    totalProjectCostSpan.textContent = formatNumberWithCommas(totalCost);
    return totalCost;
  };

  const calculateAllCosts = () => {
    const totalCost = calculateTotalProjectCost();
    saveTotalCost(totalCost); // Call the save function whenever the total cost changes
  };

  // Initial calculations
  calculateAllCosts();

  function debounce(func, wait) {
    let timeout;
    
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  // Create debounced versions of your event handler functions
  const debouncedSaveRentalRate = debounce(async (rateValue) => {
    await saveRentalRate(rateValue);
    calculateAllCosts();
  }, 250);

  const debouncedSaveLeaseTerm = debounce(async (termValue) => {
    await saveLeaseTerm(termValue);
    calculateAllCosts();
  }, 250);

  const debouncedSaveCostToBuild = debounce(async (buildValue) => {
    await saveCostToBuild(buildValue);
    calculateAllCosts();
  }, 250);

  const debouncedCalculateAllCosts = debounce(async () => {
    calculateAllCosts();
  }, 250);

  // Add the debounced functions as event listeners
  rentalRate.addEventListener("input", () => {
    debouncedSaveRentalRate(parseFormattedNumber(rentalRate.value));
  });

  leaseTerm.addEventListener("input", () => {
    debouncedSaveLeaseTerm(parseFormattedNumber(leaseTerm.value));
  });

  costToBuild.addEventListener("input", () => {
    debouncedSaveCostToBuild(parseFormattedNumber(costToBuild.value));
  });

  costSpaceAttributes.addEventListener("input", () => {
    const parsedValue = parseFormattedNumber(costSpaceAttributes.value);
    debouncedCalculateAllCosts(parsedValue);
  });
});




const saveCurrencySymbol = async (symbol) => {
  showAlert('Saving currency..', 'primary', true);
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/saveCurrencySymbol`;

  fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ symbol })
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
    // Handle success
    showAlert('Currency saved to scenario', 'success');
  })
  .catch(error => {
    showAlert('Error saving currency to scenario', 'danger');
  });
}

const saveRentalRate = async (rentalRate) => {
  showAlert('Saving rental rate..', 'primary', true);
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/saveRentalRate`;

  fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ rentalRate })
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
    // Handle success
    showAlert('Rental rate saved to scenario', 'success');
  })
  .catch(error => {
    showAlert('Error saving rental rate to scenario', 'danger');
  });
}

const saveLeaseTerm = async (leaseTerm) => {
  showAlert('Saving lease term..', 'primary', true);
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/saveLeaseTerm`;

  fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ leaseTerm })
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
    // Handle success
    showAlert('Lease term saved to scenario', 'success');
  })
  .catch(error => {
    showAlert('Error saving lease term to scenario', 'danger');
  });
}

const saveCostToBuild = async (costToBuild) => {
  showAlert('Saving cost to build..', 'primary', true);
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/saveCostToBuild`;

  fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ costToBuild })
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
    // Handle success
    showAlert('Cost to build saved to scenario', 'success');
  })
  .catch(error => {
    showAlert('Error saving cost to build to scenario', 'danger');
  });
}

const saveTotalCost = async (totalCost) => {
  showAlert('Saving total cost..', 'primary', true);
  
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/saveTotalCost`;

  fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ totalCost })
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    return response.json();
  })
  .then(data => {
    // Handle success
    showAlert('Total cost saved to scenario', 'success');
  })
  .catch(error => {
    showAlert('Error saving total cost to scenario', 'danger');
  });
}




// Breadcrumb Stuff
const projectName = document.getElementById("data").getAttribute("projectName");
const scenarioName = document.getElementById("data").getAttribute("scenarioName");
const projectUrl = `/user/projects/${projectId}`
const headcountUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount`
const seatsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats`
const assumptionsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions`
const programUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program`

// Update Sidebar
document.addEventListener('DOMContentLoaded', () => {
  let projectNameSpan = document.getElementById("projectName");
  let scemarioNameSpan = document.getElementById("scenarioName");
  
  projectNameSpan.innerText = projectName.slice(0,12)
  if (projectName.length > 12) {
    projectNameSpan.innerHTML += '...'
  }
  scemarioNameSpan.innerText = scenarioName.slice(0,10);
  if (scenarioName.length > 10) {
    scemarioNameSpan.innerHTML += '...'
  }

  document.getElementById("crumbProjectName").href = projectUrl
//   document.getElementById("crumbScenarioName").href = scenarioUrl
  document.getElementById("crumbHeadcount").href = headcountUrl
  document.getElementById("crumbSeatAllocation").href = seatsUrl
  document.getElementById("crumbDesignAssumptions").href = assumptionsUrl
  document.getElementById("crumbProgram").href = programUrl

  document.getElementById("crumbProgram").classList.add("fw-bolder")

  document.querySelectorAll(".breadcrumb").forEach(crumb => {
    crumb.classList.remove('d-none')
  })
})

// Fancy Nav Stuff
document.addEventListener('DOMContentLoaded', function () {
  const navLinks = document.querySelectorAll('.menu.nav-link');
  let originalActiveLink = document.querySelector('.menu.nav-link.active');

  // Function to update the original active link
  function updateOriginalActiveLink() {
      originalActiveLink = document.querySelector('.menu.nav-link.active');
  }

  navLinks.forEach(link => {
      link.addEventListener('click', function() {
          if (link !== originalActiveLink) {
              // Update active link on click
              originalActiveLink.classList.remove('active', 'hover-active');
              link.classList.add('active');
              updateOriginalActiveLink();
          }
      });

      link.addEventListener('mouseenter', function() {
          if (link !== originalActiveLink) {
              link.classList.add('hover-active');
              originalActiveLink.classList.add('nav-link-inactive');
          }
      });

      link.addEventListener('mouseleave', function() {
          link.classList.remove('hover-active');
          originalActiveLink.classList.remove('nav-link-inactive');
      });
  });

  // Update original active link on tab change
  document.querySelector('.nav').addEventListener('shown.bs.tab', updateOriginalActiveLink);
});

document.addEventListener('DOMContentLoaded', function () {
  const navLinks = document.querySelectorAll('.secondMenu.nav-link');
  let originalActiveLink = document.querySelector('.secondMenu.nav-link.active');

  // Function to update the original active link
  function updateOriginalActiveLink() {
      originalActiveLink = document.querySelector('.secondMenu.nav-link.active');
  }

  navLinks.forEach(link => {
      link.addEventListener('click', function() {
          if (link !== originalActiveLink) {
              // Update active link on click
              originalActiveLink.classList.remove('active', 'hover-active');
              link.classList.add('active');
              updateOriginalActiveLink();
          }
      });

      link.addEventListener('mouseenter', function() {
          if (link !== originalActiveLink) {
              link.classList.add('hover-active');
              originalActiveLink.classList.add('nav-link-inactive');
          }
      });

      link.addEventListener('mouseleave', function() {
          link.classList.remove('hover-active');
          originalActiveLink.classList.remove('nav-link-inactive');
      });
  });

  // Update original active link on tab change
  document.querySelector('.nav').addEventListener('shown.bs.tab', updateOriginalActiveLink);
});

// Color Category Total Headers
document.addEventListener('DOMContentLoaded', () => {
  letThereBeColor();
})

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
});






document.addEventListener('DOMContentLoaded', () => {
    if (needMoreInfo === 'true') {
        prepareModal()
        specialtyModal.show()
    }
    if(missingCollaborationData === 'true') {
        myCollaborationModal.show()
    }
})

const missingHeadcount = (planningPopulation) => {
    console.log(planningPopulation)
    if (Number(planningPopulation) === 0) {
        myModal.show();
    }
}

const createSpecialtySpaceFormCard = (space, departments) => {
    const card = document.createElement('div');
    card.className = 'card card-body';

    let optionsHtml;
    for (const department of departments) {
        optionsHtml += `<option value="${department._id}">${department.name} ${department.role ? `(${department.role})` : ''}</option>`;
    }

    card.innerHTML = `
        <div class="row specialtySpaceCard" spaceId="${space.id}">
        <a class="col-4 col-xs-12" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space.id}">${space.name}:</a>  
        <div class="col-8 col-xs-12">
            <div class="row">
                <div class="col-12">
                    <strong class="">${space.description}</strong>
                </div>
                <div class="col-12">
                    <select class="form-select form-select-sm" multiple>
                    ${optionsHtml}
                    </select>
                </div>
            </div>
            
        </div>  
        </div>
    `;

    specialtySpaceModalBody.appendChild(card);
}

  const prepareModal = async () => {
    const departments = await getDepartments(scenarioId);
    console.log("DEPARTMENTS", departments)
    
    const blurbOne = document.createElement('p')
    blurbOne.innerHTML = "This scenario contains spaces designated for specific departments. <br><strong>Please specify which department(s) those are.</strong>"
    specialtySpaceModalBody.appendChild(blurbOne)
  
    spacesThatNeedMoreInfo.forEach(space => {
      createSpecialtySpaceFormCard(space, departments)
    })
  
    saveSpecialtySpacesButton.addEventListener("click", async () => {
        showAlert('Assigning department to specialty space...', 'primary', true); // True for loading indicator

        
        specialtyModal.hide();
        // Use the correct class selector with a dot prefix
        document.querySelectorAll(".specialtySpaceCard").forEach(async (space) => {
          const spaceId = space.getAttribute('spaceId');
          // Find the select element within the current space card
          const selectElement = space.querySelector('select');
          const selectedOptions = Array.from(selectElement.selectedOptions);
      
          const departmentIds = selectedOptions.map(option => option.value);
          await assignDepartmentsToSpecialtySpace(departmentIds, spaceId);
          await displaySpace(spaceId);
        });

        showAlert('Refreshing page...', 'primary', true);

        setTimeout(() => {
          window.location.href = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program`;
        }, 2000); // Adjust the timeout duration as needed

      });      
  }

  const assignDepartmentsToSpecialtySpace = async (departmentIds, spaceId) => {
    if (!beginOperation()) {
      // If beginOperation returns false, it means an operation is already in progress.
      return;
    }
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/specialtySpace`
  
    fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({ departmentIds }) // Send departmentIds array in the request body
    })
    .then(response => {
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
      showAlert('Department(s) assigned to specialty space', 'success');
      return response.json();
    })
    .catch(error => {
      showAlert('Error assigning department to specialty space', 'danger');
    })
    .finally(() => {
      endOperation();
    });
  }

  const showAlert = (message, type, isLoading = false) => {
    const alertPlaceholder = document.getElementById('alertPlaceholder');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show`;
    alert.role = 'alert';
    if (isLoading) {
        message += ` <div class="spinner-border spinner-border-sm" role="status"></div>`;
    }
    alert.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;
  
    // Clear previous alerts
    while (alertPlaceholder.firstChild) {
        alertPlaceholder.removeChild(alertPlaceholder.firstChild);
    }
    alertPlaceholder.appendChild(alert);
  
    if (!isLoading) {
        setTimeout(() => {
            alert.remove();
        }, 3000);
    }
  };

  const getDepartments = async (scenarioId) => {
    const url = `/api/projects/${projectId}/scenarios/${scenarioId}/departments`;
  
    return fetch(url, {
      method: 'GET',
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      },
    })
    .then(response => {
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
      return response.json(); // This returns a Promise resolved with the result of parsing the body text as JSON
    });
  }


// Escalations
function updateEscalations(projectId, scenarioId, spaceId, delta) {
    console.log("Hit update escalations")
    showAlert('Saving current state...', 'primary', true);
    if (!beginOperation()) {
      // If beginOperation returns false, it means an operation is already in progress.
      return;
    }
    // Here we construct the URL based on the IDs passed to the function.
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/escalations`;
    
    // Now we make the AJAX call to the PUT endpoint.
    fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ delta: delta }),
    })
    .then(response => {
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
      // Here we trigger a page reload, which will re-fetch the updated information
      // and re-render the page.
      showAlert('Quantity updated', 'success');
      window.location.reload();
    })
    .catch(error => {
      // You might want to handle errors differently in production code.
      console.error('There has been a problem with your fetch operation:', error);
      showAlert('Error updating quantity', 'danger');
    })
    .finally(() => {
      endOperation();
    });
  }
  

    
  
//   // Refresh the page
//   document.addEventListener('DOMContentLoaded', (event) => {
//     if (!sessionStorage.getItem('reloaded')) {
//       sessionStorage.setItem('reloaded', 'true');
//       window.location.reload();
//     } else {
//       sessionStorage.removeItem('reloaded');
//     }
//   });
  
  // EXPORT DATA
  document.querySelector('.exportData').addEventListener('click', function() {
    getLatestFinancialInformation();  
    
    // Create a new workbook
    let wb = XLSX.utils.book_new();
  
    // Process each tab and add as a sheet
    addSheetFromTable(wb, '#detailedSpaceProgramTable', 'Space Program');
    addSheetFromTable(wb, '#individualSeats', 'Individual Seats');
    addSheetFromTable(wb, '#departmentBreakdown', 'Department Breakdown');
    addSheetFromTable(wb, '#financialsTable', 'Financial Estimates');
    addSheetFromTable(wb, '#attributesTable', 'Space Components');

      
  
    // Write the workbook
    XLSX.writeFile(wb, `${projectName}_${scenarioName}_spaceProgram.xlsx`);
  });
  
  function addSheetFromTable(workbook, selector, sheetName) {
      // Collect rows from the table
      let rows = document.querySelector(selector).querySelectorAll('table tr');
  
      // Array to store our data
      let data = [];
  
      rows.forEach(row => {
          let rowData = [];
          row.querySelectorAll('td, th').forEach(cell => {
              rowData.push(cell.innerText);
          });
          data.push(rowData);
      });
  
      // Add the data to a new sheet in the workbook
      let worksheet = XLSX.utils.aoa_to_sheet(data);
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  }

  const getLatestFinancialInformation = () => {
    document.getElementById("financialsCurrency").innerText = document.getElementById("currency").value;
    document.getElementById("financialsLeaseCost").innerText = document.getElementById("totalLeaseCost").textContent;
    document.getElementById("financialsRentalRate").innerText = document.getElementById("rentalRate").value;
    document.getElementById("financialsLeaseTerm").innerText = document.getElementById("leaseTerm").value;
    document.getElementById("financialsBuildOutCost").innerText = document.getElementById("totalBuildOutCost").textContent;
    document.getElementById("financialsCostToBuild").innerText = document.getElementById("costToBuild").value;
    document.getElementById("financialsSpaceComponentsCost").innerText = document.getElementById("costSpaceAttributes").value;
    document.getElementById("financialsTotalCost").innerText = document.getElementById("totalProjectCost").textContent;
  }

document.querySelectorAll('.decrement').forEach(element => {
    element.addEventListener('click', function() {
        const spaceId = this.getAttribute('data-space-id');
        updateEscalations(projectId, scenarioId, spaceId, -1);
    });
});

document.querySelectorAll('.increment').forEach(element => {
    element.addEventListener('click', function() {
        const spaceId = this.getAttribute('data-space-id');
        updateEscalations(projectId, scenarioId, spaceId, 1);
    });
});

/////////////////////////////


// Help Videos
document.getElementById('helpButton').addEventListener('click', function() {
  let videoContainer = document.getElementById('videoContainer');
  
  // Toggle video display logic
  if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
    const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/bqGglHj47Fk?si=uZKalsfLcakyNWvn"   title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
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

/////////////////////////////////////
// PDF Report Generation
/////////////////////////////////////
const exportButton = document.getElementById("exportPdfButton")
const exportSpinner = document.getElementById("exportPdfSpinner")

document.addEventListener("DOMContentLoaded", () => {
  const colorPicker = document.getElementById("colorValue"); // Ensure this is the ID of your color input in the modal
  const reportColor = document.getElementById("data").getAttribute("reportColor");
  let color;
  if (reportColor) {
    color = reportColor;
  } else {
    color = '#7ac8e5';
  }
  // const color =  '#7ac8e5';
  colorPicker.value = color;
  colorPicker.jscolor.fromString(color);
})

document.getElementById("logo").addEventListener("change", async function () {
  exportButton.disabled = true;
  
  const fileInput = document.getElementById("logo");
  
  if (fileInput.files.length === 0) {
    console.error("No file selected.");
    return;
  }

  // Prepare form data
  const formData = new FormData();
  formData.append("logo", fileInput.files[0]);

  try {
    showAlert("Saving logo...", "primary", true)
    // Send the file with a PUT request
    const response = await fetch("/users/updateCompanyLogo", {
      method: "PUT",
      body: formData,
      headers: {
        // Include CSRF token or other headers if required
      }
    });

    const result = await response.json();

    if (result.status === "success") {
      console.log("Logo updated successfully!");
      // Optionally refresh or update the UI to show the new logo
      showAlert("Logo saved to your company account.", "success")
    }
  } catch (error) {
    showAlert("Problem saving logo", "danger")
    console.error("An error occurred:", error);
  }

  exportButton.disabled = false;
});

document.getElementById("colorValue").addEventListener("change", async function () {
  const color = document.getElementById("colorValue").value
  
  console.log("Color: ", color)
  showAlert("Saving report color...", "primary", true)

  fetch("/users/updateReportColor", {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({color})
  })
  .then(response => {
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    showAlert("Saved", 'success') 
  })
  .catch(error => {
    console.error('Error:', error);
    showAlert('Error saving color', 'danger');
  })
})


async function exportPDF() {
  try {
    const colorPickerValue = document.getElementById("colorValue").value;
    const getUrl = `/users/projects/${projectId}/scenarios/${scenarioId}/retrieveExportData`;
    const postUrl = `/users/projects/${projectId}/scenarios/${scenarioId}/export-pdf`;

    // Fetch the data needed for the PDF
    const responseData = await fetch(getUrl, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    });

    if (!responseData.ok) {
      throw new Error('Failed to retrieve export data');
    }

    const { data } = await responseData.json();
    data.color = colorPickerValue;

    // Send the data to the PDF generation route
    const response = await fetch(postUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      throw new Error('Failed to generate PDF');
    }

    // Create a blob and trigger the download
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Pokydo_Report.pdf';
    a.click();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error exporting PDF:', error);
    showAlert('Error generating report', 'danger');
  }
}

exportButton.addEventListener("click", async () => {
  exportButton.disabled = true
  exportSpinner.classList.remove("d-none")
  await exportPDF();
  exportButton.disabled = false
  exportSpinner.classList.add("d-none")
})
