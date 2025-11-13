// Use event delegation for both scenario clicks and toggle clicks
document.addEventListener("DOMContentLoaded", () => {
  // Event delegation for scenario clicks
  document.addEventListener("click", async (e) => {
    if (e.target.closest(".previewScenarioButton")) {
      const scenario = e.target.closest(".scenarios");
      const scenarioId = scenario.getAttribute("data-scenario-id");
      console.log("Clicked scenario with ID:", scenarioId);
      await grabScenario(scenarioId);
    }

    if (e.target.closest(".previewTestFitButton")) {
      const testFit = e.target.closest(".testFits");
      const testFitId = testFit.getAttribute("test-fit-id");
      console.log("Clicked test fit with ID:", testFitId);
      await grabTestFit(testFitId);
    }

    if (e.target.closest(".exportTestFitExcel")) {
      const button = e.target.closest(".exportTestFitExcel");
      const testFitId = button.getAttribute("test-fit-id");
      console.log("Exporting test fit with ID:", testFitId);
      await exportTestFitToExcel(testFitId);
    }
  });

  // Event delegation for toggle clicks (icon rotation)
  document.addEventListener("click", (e) => {
    if (e.target.closest(".toggle")) {
      const toggle = e.target.closest(".toggle");
      rotateIcon(toggle);
    }
  });

  function rotateIcon(element) {
    const icon = element.querySelector("i");
    if (icon) {
      icon.classList.toggle('rotated-90');
    }
  }

  document.querySelectorAll(".heart").forEach(heart => {
      const scenarioId = heart.getAttribute("sId")
      heart.addEventListener("click", () => {
          toggleFavorite(scenarioId);
      })
  })

  document.querySelectorAll(".testFitHeart").forEach(heart => {
      const testFitId = heart.getAttribute("test-fit-id")
      const scenarioId = heart.getAttribute("scenario-id")
      heart.addEventListener("click", () => {
          toggleFavorite(scenarioId, false, testFitId);
      })
  });

  // const newTestFitModal = new bootstrap.Modal(document.getElementById("newTestFitModal"));

  // Wait for DOM to be ready
  const testFitModal = document.getElementById("newTestFitModal");
  const myTestFitModal = new bootstrap.Modal(testFitModal);

  document.getElementById("newTestFitBtn").addEventListener("click", () => {
    myTestFitModal.show();
  });

  // Get form elements
  const testFitNameInput = document.getElementById('testFitName');
  const submitButton = document.querySelector('#newTestFitForm button[type="submit"]');
  
  // Check if elements exist
  if (!testFitNameInput || !submitButton) {
    console.warn('Test fit form elements not found');
    return;
  }
  
  // Function to validate and toggle button state
  const validateForm = () => {
    const hasValue = testFitNameInput.value.trim().length > 0;
    submitButton.disabled = !hasValue;
  };
  
  // Add event listeners for real-time validation
  testFitNameInput.addEventListener('input', validateForm);
  testFitNameInput.addEventListener('change', validateForm);
  
  // Also validate on modal show (in case of pre-filled values)
  const modalElement = document.getElementById('newTestFitModal');
  if (modalElement) {
    modalElement.addEventListener('shown.bs.modal', () => {
      validateForm();
      // Optional: focus the input when modal opens
      testFitNameInput.focus();
    });
  }
  
  // Initial validation on page load
  validateForm();
});

const showProjectDetails = () => {
    document.getElementById('projectDetailsCard').classList.remove('d-none');
    document.getElementById('spaceProgramCard').classList.add('d-none');
    toggleProjectDetailsButton(true);
}

const toggleProjectDetailsButton = (on = true) => {
    if (on) {
        showProjectDetailsButton.classList.remove('btn-outline-secondary');
        showProjectDetailsButton.classList.add('btn-secondary');
    } else {
        showProjectDetailsButton.classList.add('btn-outline-secondary');
        showProjectDetailsButton.classList.remove('btn-secondary');
    }
}

const showProjectDetailsButton = document.getElementById('showProjectDetailsButton');
if (showProjectDetailsButton) {
    showProjectDetailsButton.addEventListener('click', showProjectDetails);
}

const hideHearts = (scenarioHearts = true) => {
  if (scenarioHearts) {
    document.querySelectorAll(".heart").forEach(heart => {
        heart.classList.add("d-none");
    });
  } else {
    document.querySelectorAll(".testFitHeart").forEach(heart => {
        heart.classList.add("d-none");
    });
  }
}

const showHearts = (scenarioHearts = true) => {
    if (scenarioHearts) {
        document.querySelectorAll(".heart").forEach(heart => {
            heart.classList.remove("d-none");
        });
    } else {
        document.querySelectorAll(".testFitHeart").forEach(heart => {
            heart.classList.remove("d-none");
        });
    }
}

const updatePlanningPhase = (isFinalized) => {
  const planningPhaseSpan = document.getElementById("planningPhase");
  planningPhaseSpan.textContent = isFinalized ? "Finalized" : "Test Fitting";
};

const toggleFavorite = async (scenarioId, forScenario = true, testFitId = "") => {
  hideHearts(forScenario);  

  let url;
  
  if (forScenario) {
    url = `/user/projects/${projectId}/scenarios/${scenarioId}/toggleFavorite`;
  } else {
    url = `/user/projects/${projectId}/scenarios/${scenarioId}/testFits/${testFitId}/toggleFinalProgram`;
  }
    
  try {
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.log("Error response body:", errorText);
      throw new Error(`Network response was not ok: ${response.status} - ${errorText}`);
    }

    const successAlertMessage = forScenario ? 'Scenario Favorited' : 'Final Program Set';
    showAlert(successAlertMessage, 'success');

    // GET TARGET HEART STATUS FIRST - before unfavoriting everything
    const targetHeartSelector = forScenario ? `.heart[sId='${scenarioId}']` : `.testFitHeart[test-fit-id='${testFitId}']`;
    const targetHeart = document.querySelector(targetHeartSelector);
    const targetHeartStatus = targetHeart.getAttribute("favoriteStatus");
    
    console.log("Target heart status BEFORE unfavoriting:", targetHeartStatus);

    // Remove current favorite from ALL hearts
    const selector = forScenario ? ".scenarios" : ".testFits";
    document.querySelectorAll(selector).forEach(item => {
      const heart = item.querySelector(forScenario ? ".heart" : ".testFitHeart");
      if (heart) {
        unfavorite(heart, forScenario);
      }
    });

    // Now apply the correct state based on the ORIGINAL status
    if (targetHeartStatus === 'false') {
      console.log("Heart status was false, favoriting now.");
      favorite(targetHeart, forScenario);
      if (!forScenario) {
        updatePlanningPhase(true);
      }
    } else {
      console.log("Heart status was true, keeping unfavorited.");
      // It's already unfavorited by the forEach loop above
      if (!forScenario) {
        updatePlanningPhase(false);
      }
    }

  } catch (error) {
    showAlert('Error assigning favorite scenario', 'danger');
  } finally {
    showHearts(forScenario);
  }
};

const unfavorite = (heart, scenarioHeart = true) => {
  const id = scenarioHeart ? heart.getAttribute("sId") : heart.getAttribute("test-fit-id")
  heart.classList.remove("bi-heart-fill");
  heart.classList.add("bi-heart");
  heart.setAttribute('favoriteStatus', 'false');
  document.getElementById(`favoritedBadge${id}`).classList.add("d-none");
  // document.querySelector(`.list-group-item[data-scenario-id='${scenarioId}']`).classList.remove("scenario-favorited");
}

const favorite = (heart, scenarioHeart = true) => {
  const id = scenarioHeart ? heart.getAttribute("sId") : heart.getAttribute("test-fit-id")
  heart.classList.remove("bi-heart");
  heart.classList.add("bi-heart-fill");
  heart.setAttribute('favoriteStatus', 'true');
  document.getElementById(`favoritedBadge${id}`).classList.remove("d-none");
  // document.querySelector(`.list-group-item[data-scenario-id='${id}']`).classList.add("scenario-favorited");
}

const grabScenario = async (scenarioId) => {
  try {
    // Show loading state
    showLoadingSpinner();
    toggleProjectDetailsButton(false);
    
    const response = await fetch(`/api/retrieveScenarioProgram/${scenarioId}`);
    if (!response.ok) throw new Error("Network response was not ok");
    const scenario = await response.json();
    
    console.log("Fetched scenario:", scenario);
    
    // Display the scenario program
    displayScenarioProgram(scenario);
    
  } catch (error) {
    console.error("Error fetching scenario:", error);
    hideLoadingSpinner();
    showErrorMessage();
  }
}

const grabTestFit = async (testFitId) => {
  try {
    // Show loading state
    showLoadingSpinner();
    toggleProjectDetailsButton(false);
    
    const response = await fetch(`/user/projects/${projectId}/testFits/${testFitId}/retrieveTestFit`);
    if (!response.ok) throw new Error("Network response was not ok");
    const testFit = await response.json();
    
    console.log("Fetched scenario:", testFit);
    
    // Display the scenario program
    displayTestFit(testFit);
    
  } catch (error) {
    console.error("Error fetching test fit:", error);
    hideLoadingSpinner();
    showErrorMessage();
  }
}

const showLoadingSpinner = () => {
  // Hide project details card
  const projectDetailsCard = document.getElementById('projectDetailsCard');
  if (projectDetailsCard) {
    projectDetailsCard.classList.add('d-none');
  }
  
  // Show space program card with loading spinner
  const spaceProgramCard = document.getElementById('spaceProgramCard');
  if (spaceProgramCard) {
    spaceProgramCard.classList.remove('d-none');
    
    // Update header
    const scenarioNameHeader = document.getElementById('scenarioNameHeader');
    if (scenarioNameHeader) {
      scenarioNameHeader.textContent = 'Loading Scenario...';
    }
    
    // Add loading spinner to card body
    const cardBody = spaceProgramCard.querySelector('.card-body');
    if (cardBody) {
      cardBody.innerHTML = `
        <div class="d-flex justify-content-center align-items-center" style="height: 200px;">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">Loading...</span>
          </div>
        </div>
      `;
    }
  }
}

const hideLoadingSpinner = () => {
  const spaceProgramCard = document.getElementById('spaceProgramCard');
  if (spaceProgramCard) {
    const cardBody = spaceProgramCard.querySelector('.card-body');
    if (cardBody) {
      cardBody.innerHTML = '';
    }
  }
}

const showErrorMessage = () => {
  const spaceProgramCard = document.getElementById('spaceProgramCard');
  if (spaceProgramCard) {
    const scenarioNameHeader = document.getElementById('scenarioNameHeader');
    if (scenarioNameHeader) {
      scenarioNameHeader.textContent = 'Error Loading Scenario';
    }
    
    const cardBody = spaceProgramCard.querySelector('.card-body');
    if (cardBody) {
      cardBody.innerHTML = `
        <div class="d-flex justify-content-center align-items-center flex-column" style="height: 200px;">
          <i class="bi bi-exclamation-triangle text-danger mb-2" style="font-size: 2rem;"></i>
          <p class="text-muted">Failed to load scenario data</p>
        </div>
      `;
    }
  }
}

const displayTestFit = (testFit) => {
  const testFitName = testFit.name || 'Test Fit Program';

  const spaceProgramCard = document.getElementById('spaceProgramCard');
  if (!spaceProgramCard) return;

  const scenarioNameHeader = document.getElementById('scenarioNameHeader');
  if (scenarioNameHeader) {
    scenarioNameHeader.textContent = `Test Fit: ${testFitName}`;
  }

  const cardBody = spaceProgramCard.querySelector('.card-body');
  if (!cardBody) return;
  
  let programContent = generateTestFitProgram(testFit);
  
  cardBody.innerHTML = programContent;
}

const generateTestFitProgram = (retrieveTestFit) => {
  const { testFit, shortRentableUnitOfMeasurement, shortUsableUnitOfMeasurement, shortNetUnitOfMeasurement, projectId } = retrieveTestFit;

  const { totals, individualSpaces, otherSpaces } = testFit;

  let content = '';

  content += `
      <div class="d-flex justify-content-between align-items-center mb-2">
          <span>${Math.round(totals.area.net).toLocaleString("en-US")} ${shortNetUnitOfMeasurement} | ${Math.round(totals.area.usable).toLocaleString("en-US")} ${shortUsableUnitOfMeasurement} | ${Math.round(totals.area.rentable).toLocaleString("en-US")} ${shortRentableUnitOfMeasurement}</span>
          <a class="btn btn-sm btn-primary" href="/user/projects/${projectId}/scenarios/${testFit.sourceScenario}/testFits/${testFit._id}/tracker">View Test Fit</a>
      </div>
  `;

  // Add Individual section if there are individual spaces
  if (individualSpaces && individualSpaces.length > 0) {
    content += `
      <div class="card mb-1" style="border: 1px solid #dee2e6;">
        <div class="p-2">
          <div class="row align-items-center toggle twoThirdP" data-bs-toggle="collapse" href="#individualSection" role="button" aria-expanded="true" aria-controls="individualSection" style="cursor: pointer;">
            <div class="col-6 fw-bold more-info-text">
              <i class="bi bi-caret-right rotated-90"></i> Individual
            </div>
            <div class="col text-center"><small class="more-info-text">Qty</small></div>
            <div class="col text-center"><small class="more-info-text">${shortNetUnitOfMeasurement}</small></div>
            <div class="col text-center"><small class="more-info-text">${shortUsableUnitOfMeasurement}</small></div>
            <div class="col text-center"><small class="more-info-text">${shortRentableUnitOfMeasurement}</small></div>
          </div>
          <div class="collapse show mt-1 halfP" id="individualSection">
    `;

    // Calculate individual totals
    let individualTotalNet = 0;
    let individualTotalUsable = 0;
    let individualTotalRentable = 0;

    // Process each department
    individualSpaces.forEach(department => {
      // Add department header if there are spaces
      const hasWorkstations = department.workstations && department.workstations.length > 0;
      const hasOffices = department.offices && department.offices.length > 0;
      
      if (hasWorkstations || hasOffices) {
        content += `
          <div class="row mt-2 mb-1">
            <div class="col-12"><small class="fw-bold text-muted">${department.departmentName}</small></div>
          </div>
        `;

        // Add workstations
        if (hasWorkstations) {
          content += `
            <div class="row mt-1 mb-1">
              <div class="col-12"><small class="fw-bold text-muted ms-3">Workstations</small></div>
            </div>
          `;
          department.workstations.forEach(workstation => {
            if (workstation.finalQty > 0) {
              individualTotalNet += workstation.areas.net;
              individualTotalUsable += workstation.areas.usable;
              individualTotalRentable += workstation.areas.rentable;
              
              content += `
                <div class="row">
                  <div class="col-6"><small class="more-info-text ms-4">${workstation.name} - ${workstation.size.toLocaleString()} ${shortNetUnitOfMeasurement}</small></div>
                  <div class="col text-center"><small class="more-info-text">${workstation.finalQty.toLocaleString()}</small></div>
                  <div class="col text-center"><small class="more-info-text">${Math.round(workstation.areas.net).toLocaleString()}</small></div>
                  <div class="col text-center"><small class="more-info-text">${Math.round(workstation.areas.usable).toLocaleString()}</small></div>
                  <div class="col text-center"><small class="more-info-text">${Math.round(workstation.areas.rentable).toLocaleString()}</small></div>
                </div>
              `;
            }
          });
        }

        // Add offices
        if (hasOffices) {
          content += `
            <div class="row mt-1 mb-1">
              <div class="col-12"><small class="fw-bold text-muted ms-3">Offices</small></div>
            </div>
          `;
          department.offices.forEach(office => {
            if (office.finalQty > 0) {
              individualTotalNet += office.areas.net;
              individualTotalUsable += office.areas.usable;
              individualTotalRentable += office.areas.rentable;
              
              content += `
                <div class="row">
                  <div class="col-6"><small class="more-info-text ms-4">${office.name} - ${office.size.toLocaleString()} ${shortNetUnitOfMeasurement}</small></div>
                  <div class="col text-center"><small class="more-info-text">${office.finalQty.toLocaleString()}</small></div>
                  <div class="col text-center"><small class="more-info-text">${Math.round(office.areas.net).toLocaleString()}</small></div>
                  <div class="col text-center"><small class="more-info-text">${Math.round(office.areas.usable).toLocaleString()}</small></div>
                  <div class="col text-center"><small class="more-info-text">${Math.round(office.areas.rentable).toLocaleString()}</small></div>
                </div>
              `;
            }
          });
        }
      }
    });

    // Add Individual subtotal
    content += `
        <hr class="my-2" style="border-color: #dee2e6;">
        <div class="row">
          <div class="col-6"><small class="fw-bold more-info-text">Individual Subtotal</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text"></small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${Math.round(individualTotalNet).toLocaleString()}</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${Math.round(individualTotalUsable).toLocaleString()}</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${Math.round(individualTotalRentable).toLocaleString()}</small></div>
        </div>
          </div>
        </div>
      </div>
    `;
  }

  // Process other spaces by category
  if (otherSpaces && otherSpaces.length > 0) {
    // Group spaces by category
    const categoriesMap = {};
    
    otherSpaces.forEach(space => {
      if (space.finalQty > 0) {
        if (!categoriesMap[space.category]) {
          categoriesMap[space.category] = {
            categoryName: space.category,
            subcategories: {},
            noSubcategory: []
          };
        }
        
        if (space.subcategory) {
          if (!categoriesMap[space.category].subcategories[space.subcategory]) {
            categoriesMap[space.category].subcategories[space.subcategory] = [];
          }
          categoriesMap[space.category].subcategories[space.subcategory].push(space);
        } else {
          categoriesMap[space.category].noSubcategory.push(space);
        }
      }
    });

    // Render each category
    Object.values(categoriesMap).forEach(categoryObject => {
      const categoryId = categoryObject.categoryName.replace(/\s+/g, '').toLowerCase();
      
      content += `
        <div class="card mb-1" style="border: 1px solid #dee2e6;">
          <div class="p-2">
            <div class="row align-items-center toggle twoThirdP" data-bs-toggle="collapse" href="#${categoryId}Section" role="button" aria-expanded="true" aria-controls="${categoryId}Section" style="cursor: pointer;">
              <div class="col-6 fw-bold more-info-text">
                <i class="bi bi-caret-right rotated-90"></i> ${categoryObject.categoryName}
              </div>
              <div class="col text-center"><small class="more-info-text">Qty</small></div>
              <div class="col text-center"><small class="more-info-text">${shortNetUnitOfMeasurement}</small></div>
              <div class="col text-center"><small class="more-info-text">${shortUsableUnitOfMeasurement}</small></div>
              <div class="col text-center"><small class="more-info-text">${shortRentableUnitOfMeasurement}</small></div>
            </div>
            <div class="collapse show mt-1 halfP" id="${categoryId}Section">
      `;

      // Calculate category totals
      let categoryTotalNet = 0;
      let categoryTotalUsable = 0;
      let categoryTotalRentable = 0;

      // Add spaces without subcategories
      if (categoryObject.noSubcategory && categoryObject.noSubcategory.length > 0) {
        categoryObject.noSubcategory.forEach(space => {
          categoryTotalNet += space.areas.net;
          categoryTotalUsable += space.areas.usable;
          categoryTotalRentable += space.areas.rentable;
          
          content += generateTestFitSpaceRow(space, shortNetUnitOfMeasurement);
        });
      }

      // Add subcategories
      if (categoryObject.subcategories && Object.keys(categoryObject.subcategories).length > 0) {
        Object.entries(categoryObject.subcategories).forEach(([subcategoryName, spaces]) => {
          content += `
            <div class="row mt-2 mb-1">
              <div class="col-12"><small class="fw-bold text-muted">${subcategoryName}</small></div>
            </div>
          `;
          spaces.forEach(space => {
            categoryTotalNet += space.areas.net;
            categoryTotalUsable += space.areas.usable;
            categoryTotalRentable += space.areas.rentable;
            
            content += generateTestFitSpaceRow(space, shortNetUnitOfMeasurement);
          });
        });
      }

      // Add category subtotal
      content += `
        <hr class="my-2" style="border-color: #dee2e6;">
        <div class="row">
          <div class="col-6"><small class="fw-bold more-info-text">${categoryObject.categoryName} Subtotal</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text"></small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${Math.round(categoryTotalNet).toLocaleString()}</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${Math.round(categoryTotalUsable).toLocaleString()}</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${Math.round(categoryTotalRentable).toLocaleString()}</small></div>
        </div>
      `;

      content += `
            </div>
          </div>
        </div>
      `;
    });
  }

  return content || '<p class="text-muted text-center">No test fit data available</p>';
};

// Helper function to generate space row for test fit spaces
const generateTestFitSpaceRow = (space, shortNetUnitOfMeasurement) => {
  let displayName = space.name;
  if (space.size) {
    displayName += ` - ${space.size.toLocaleString()} ${shortNetUnitOfMeasurement}`;
  }
  if (space.seats && space.seats > 0) {
    displayName += ` (${space.seats} seats)`;
  }

  return `
    <div class="row">
      <div class="col-6"><small class="more-info-text">${displayName}</small></div>
      <div class="col text-center"><small class="more-info-text">${space.finalQty.toLocaleString()}</small></div>
      <div class="col text-center"><small class="more-info-text">${Math.round(space.areas.net).toLocaleString()}</small></div>
      <div class="col text-center"><small class="more-info-text">${Math.round(space.areas.usable).toLocaleString()}</small></div>
      <div class="col text-center"><small class="more-info-text">${Math.round(space.areas.rentable).toLocaleString()}</small></div>
    </div>
  `;
};

const displayScenarioProgram = (scenario) => {
  const scenarioName = scenario.scenarioName || 'Scenario Program';

  const spaceProgramCard = document.getElementById('spaceProgramCard');
  if (!spaceProgramCard) return;
  
  // Update header with scenario name
  const scenarioNameHeader = document.getElementById('scenarioNameHeader');
  if (scenarioNameHeader) {
    scenarioNameHeader.textContent = `Scenario Program: ${scenarioName}`;
  }
  
  const cardBody = spaceProgramCard.querySelector('.card-body');
  if (!cardBody) return;
  
  let programContent = '';
  
  if (scenario.flow === "Headcount") {
    programContent = generateHeadcountProgram(scenario);
  } else if (scenario.flow === "Area") {
    programContent = generateAreaProgram(scenario);
  }
  
  cardBody.innerHTML = programContent;
}

const generateHeadcountProgram = (scenario) => {
  const { programHelper, workstations, offices, unitOfMeasurement, totalArea, shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement, scenarioId, projectId } = scenario;

  let net, usable, rentable;
  if (unitOfMeasurement === "Square Feet") {
    net = "NSF";
    usable = "USF";
    rentable = "RSF";
  } else {
    net = "NSqM";
    usable = "USqM";
    rentable = "RSqM";
  }

  let content = '';

  content += `
      <div class="d-flex justify-content-between align-items-center mb-2">
          <span>${Math.round(totalArea.net).toLocaleString("en-US")} ${shortNetUnitOfMeasurement} | ${Math.round(totalArea.usable).toLocaleString("en-US")} ${shortUsableUnitOfMeasurement} | ${Math.round(totalArea.rentable).toLocaleString("en-US")} ${shortRentableUnitOfMeasurement}</span>
          <a class="btn btn-sm btn-primary" href="/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program">View Program</a>
      </div>
  `;
  
  // Add Individual section if there are workstations or offices (for headcount flow)
  const workstationEntries = workstations ? Object.values(workstations) : [];
  const officeEntries = offices ? Object.values(offices) : [];
  
  if (workstationEntries.length > 0 || officeEntries.length > 0) {
    content += `
      <div class="card mb-1" style="border: 1px solid #dee2e6;">
        <div class="p-2">
          <div class="row align-items-center toggle twoThirdP" data-bs-toggle="collapse" href="#individualSection" role="button" aria-expanded="true" aria-controls="individualSection" style="cursor: pointer;">
            <div class="col-6 fw-bold more-info-text">
              <i class="bi bi-caret-right rotated-90"></i> Individual
            </div>
            <div class="col text-center"><small class="more-info-text">Qty</small></div>
            <div class="col text-center"><small class="more-info-text">${net}</small></div>
            <div class="col text-center"><small class="more-info-text">${usable}</small></div>
            <div class="col text-center"><small class="more-info-text">${rentable}</small></div>
          </div>
          <div class="collapse show mt-1 halfP" id="individualSection">
    `;
    
    // Add workstations for headcount flow
    if (workstationEntries.length > 0) {
      content += `
        <div class="row mt-2 mb-1">
          <div class="col-12"><small class="fw-bold text-muted">Workstations</small></div>
        </div>
      `;
      workstationEntries.forEach(workstation => {
        if (workstation.qty > 0) {
          const nsf = Math.round(workstation.size * workstation.qty);
          const usf = Math.round(nsf / (1 - (scenario.openCirculation || 0) / 100));
          const rsf = Math.round(usf * (1 + (scenario.lossFactor || 0) / 100));
          
          content += `
            <div class="row">
              <div class="col-6"><small class="more-info-text">${workstation.name} - ${workstation.size.toLocaleString()} ${net}</small></div>
              <div class="col text-center"><small class="more-info-text">${workstation.qty.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${nsf.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${usf.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${rsf.toLocaleString()}</small></div>
            </div>
          `;
        }
      });
    }
    
    // Add offices for headcount flow
    if (officeEntries.length > 0) {
      content += `
        <div class="row mt-2 mb-1">
          <div class="col-12"><small class="fw-bold text-muted">Offices</small></div>
        </div>
      `;
      officeEntries.forEach(office => {
        if (office.qty > 0) {
          const nsf = Math.round(office.size * office.qty);
          const usf = Math.round(nsf / (1 - (scenario.enclosedCirculation || 0) / 100));
          const rsf = Math.round(usf * (1 + (scenario.lossFactor || 0) / 100));
          
          content += `
            <div class="row">
              <div class="col-6"><small class="more-info-text">${office.name} - ${office.size.toLocaleString()} ${net}</small></div>
              <div class="col text-center"><small class="more-info-text">${office.qty.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${nsf.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${usf.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${rsf.toLocaleString()}</small></div>
            </div>
          `;
        }
      });
    }
    
    // Add Individual subtotal at bottom
    let individualTotalNsf = 0;
    let individualTotalUsf = 0;
    let individualTotalRsf = 0;
    
    // Calculate totals from workstations
    workstationEntries.forEach(workstation => {
      if (workstation.qty > 0) {
        const nsf = Math.round(workstation.size * workstation.qty);
        const usf = Math.round(nsf / (1 - (scenario.openCirculation || 0) / 100));
        const rsf = Math.round(usf * (1 + (scenario.lossFactor || 0) / 100));
        individualTotalNsf += nsf;
        individualTotalUsf += usf;
        individualTotalRsf += rsf;
      }
    });
    
    // Calculate totals from offices
    officeEntries.forEach(office => {
      if (office.qty > 0) {
        const nsf = Math.round(office.size * office.qty);
        const usf = Math.round(nsf / (1 - (scenario.enclosedCirculation || 0) / 100));
        const rsf = Math.round(usf * (1 + (scenario.lossFactor || 0) / 100));
        individualTotalNsf += nsf;
        individualTotalUsf += usf;
        individualTotalRsf += rsf;
      }
    });
    
    content += `
        <hr class="my-2" style="border-color: #dee2e6;">
        <div class="row">
          <div class="col-6"><small class="fw-bold more-info-text">Individual Subtotal</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text"></small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${individualTotalNsf.toLocaleString()}</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${individualTotalUsf.toLocaleString()}</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${individualTotalRsf.toLocaleString()}</small></div>
        </div>
          </div>
        </div>
      </div>
    `;
  }
  
  // Process each category in programHelper
  if (programHelper && programHelper.length > 0) {
    programHelper.forEach(categoryObject => {
      const categoryId = categoryObject.categoryName.replace(/\s+/g, '').toLowerCase();
      
      content += `
        <div class="card mb-1" style="border: 1px solid #dee2e6;">
          <div class="p-2">
            <div class="row align-items-center toggle twoThirdP" data-bs-toggle="collapse" href="#${categoryId}Section" role="button" aria-expanded="true" aria-controls="${categoryId}Section" style="cursor: pointer;">
              <div class="col-6 fw-bold more-info-text">
                <i class="bi bi-caret-right rotated-90"></i> ${categoryObject.categoryName}
              </div>
              <div class="col text-center"><small class="more-info-text">Qty</small></div>
              <div class="col text-center"><small class="more-info-text">${net}</small></div>
              <div class="col text-center"><small class="more-info-text">${usable}</small></div>
              <div class="col text-center"><small class="more-info-text">${rentable}</small></div>
            </div>
            <div class="collapse show mt-1 halfP" id="${categoryId}Section">
      `;
      
      // Add spaces without subcategories
      if (categoryObject.noSubcategory && categoryObject.noSubcategory.length > 0) {
        categoryObject.noSubcategory.forEach(space => {
          content += generateSpaceRow(space, unitOfMeasurement);
        });
      }
      
      // Add subcategories
      if (categoryObject.subcategories && Object.keys(categoryObject.subcategories).length > 0) {
        Object.entries(categoryObject.subcategories).forEach(([subcategoryName, spaces]) => {
          content += `
            <div class="row mt-2 mb-1">
              <div class="col-12"><small class="fw-bold text-muted">${subcategoryName}</small></div>
            </div>
          `;
          spaces.forEach(space => {
            content += generateSpaceRow(space, unitOfMeasurement);
          });
        });
      }
      
      // Add category subtotal at bottom
      const categoryTotals = calculateCategoryTotals(categoryObject);
      content += `
        <hr class="my-2" style="border-color: #dee2e6;">
        <div class="row">
          <div class="col-6"><small class="fw-bold more-info-text">${categoryObject.categoryName} Subtotal</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text"></small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${categoryTotals.nsf}</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${categoryTotals.usf}</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${categoryTotals.rsf}</small></div>
        </div>
      `;
      
      content += `
            </div>
          </div>
        </div>
      `;
    });
  }
  
  return content || '<p class="text-muted text-center">No program data available</p>';
}

const generateAreaProgram = (scenario) => {
  const { programHelper, combinedWorkstations, combinedOffices, unitOfMeasurement, totalArea, shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement, projectId, scenarioId } = scenario;
  let content = '';

  content += `
      <div class="d-flex justify-content-between align-items-center mb-2">
          <span>${Math.round(totalArea.net).toLocaleString("en-US")} ${shortNetUnitOfMeasurement} | ${Math.round(totalArea.usable).toLocaleString("en-US")} ${shortUsableUnitOfMeasurement} | ${Math.round(totalArea.rentable).toLocaleString("en-US")} ${shortRentableUnitOfMeasurement}</span>
          <a class="btn btn-sm btn-primary" href="/user/projects/${projectId}/scenarios/${scenarioId}/area/program">View Program</a>
      </div>
  `;

  let net, usable, rentable;
  if (unitOfMeasurement === "Square Feet") {
    net = "NSF";
    usable = "USF";
    rentable = "RSF";
  } else {
    net = "NSqM";
    usable = "USqM";
    rentable = "RSqM";
  }

  // Add Individual section if there are workstations or offices
  if ((combinedWorkstations && combinedWorkstations.length > 0) || (combinedOffices && combinedOffices.length > 0)) {
    content += `
      <div class="card mb-1" style="border: 1px solid #dee2e6;">
        <div class="p-2">
          <div class="row align-items-center toggle twoThirdP" data-bs-toggle="collapse" href="#individualSection" role="button" aria-expanded="true" aria-controls="individualSection" style="cursor: pointer;">
            <div class="col-6 fw-bold more-info-text">
              <i class="bi bi-caret-right rotated-90"></i> Individual
            </div>
            <div class="col text-center"><small class="more-info-text">Qty</small></div>
            <div class="col text-center"><small class="more-info-text">${net}</small></div>
            <div class="col text-center"><small class="more-info-text">${usable}</small></div>
            <div class="col text-center"><small class="more-info-text">${rentable}</small></div>
          </div>
          <div class="collapse show mt-1 halfP" id="individualSection">
    `;
    
    // Add workstations
    if (combinedWorkstations && combinedWorkstations.length > 0) {
      content += `
        <div class="row mt-2 mb-1">
          <div class="col-12"><small class="fw-bold text-muted">Workstations</small></div>
        </div>
      `;
      combinedWorkstations.forEach(workstation => {
        if (workstation.totalQty > 0) {
          const nsf = Math.round(workstation.object.size.size * workstation.totalQty);
          const usf = Math.round(nsf / (1 - scenario.openCirculation / 100));
          const rsf = Math.round(usf * (1 + scenario.lossFactor / 100));
          
          content += `
            <div class="row">
              <div class="col-6"><small class="more-info-text">${workstation.object.fullName} - ${workstation.object.size.size.toLocaleString()} ${net}</small></div>
              <div class="col text-center"><small class="more-info-text">${workstation.totalQty.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${nsf.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${usf.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${rsf.toLocaleString()}</small></div>
            </div>
          `;
        }
      });
    }
    
    // Add offices
    if (combinedOffices && combinedOffices.length > 0) {
      content += `
        <div class="row mt-2 mb-1">
          <div class="col-12"><small class="fw-bold text-muted">Offices</small></div>
        </div>
      `;
      combinedOffices.forEach(office => {
        if (office.totalQty > 0) {
          const nsf = Math.round(office.object.size.size * office.totalQty);
          const usf = Math.round(nsf / (1 - scenario.enclosedCirculation / 100));
          const rsf = Math.round(usf * (1 + scenario.lossFactor / 100));
          
          content += `
            <div class="row">
              <div class="col-6"><small class="more-info-text">${office.object.fullName} - ${office.object.size.size.toLocaleString()} ${net}</small></div>
              <div class="col text-center"><small class="more-info-text">${office.totalQty.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${nsf.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${usf.toLocaleString()}</small></div>
              <div class="col text-center"><small class="more-info-text">${rsf.toLocaleString()}</small></div>
            </div>
          `;
        }
      });
    }
    
    // Add Individual subtotal at bottom
    let individualTotalNsf = 0;
    let individualTotalUsf = 0;
    let individualTotalRsf = 0;
    
    // Calculate totals from workstations
    if (combinedWorkstations && combinedWorkstations.length > 0) {
      combinedWorkstations.forEach(workstation => {
        if (workstation.totalQty > 0) {
          const nsf = Math.round(workstation.object.size.size * workstation.totalQty);
          const usf = Math.round(nsf / (1 - scenario.openCirculation / 100));
          const rsf = Math.round(usf * (1 + scenario.lossFactor / 100));
          individualTotalNsf += nsf;
          individualTotalUsf += usf;
          individualTotalRsf += rsf;
        }
      });
    }
    
    // Calculate totals from offices
    if (combinedOffices && combinedOffices.length > 0) {
      combinedOffices.forEach(office => {
        if (office.totalQty > 0) {
          const nsf = Math.round(office.object.size.size * office.totalQty);
          const usf = Math.round(nsf / (1 - scenario.enclosedCirculation / 100));
          const rsf = Math.round(usf * (1 + scenario.lossFactor / 100));
          individualTotalNsf += nsf;
          individualTotalUsf += usf;
          individualTotalRsf += rsf;
        }
      });
    }
    
    content += `
        <hr class="my-2" style="border-color: #dee2e6;">
        <div class="row">
          <div class="col-6"><small class="fw-bold more-info-text">Individual Subtotal</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text"></small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${individualTotalNsf.toLocaleString()}</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${individualTotalUsf.toLocaleString()}</small></div>
          <div class="col text-center"><small class="fw-bold more-info-text">${individualTotalRsf.toLocaleString()}</small></div>
        </div>
          </div>
        </div>
      </div>
    `;
  }
  
  // Add other categories from programHelper
  if (programHelper && programHelper.length > 0) {
    programHelper.forEach(categoryObject => {
      const categoryId = categoryObject.categoryName.replace(/\s+/g, '').toLowerCase();
      
      content += `
        <div class="card mb-1" style="border: 1px solid #dee2e6;">
          <div class="p-2">
            <div class="row align-items-center toggle twoThirdP" data-bs-toggle="collapse" href="#${categoryId}Section" role="button" aria-expanded="true" aria-controls="${categoryId}Section" style="cursor: pointer;">
              <div class="col-6 fw-bold more-info-text">
                <i class="bi bi-caret-right rotated-90"></i> ${categoryObject.categoryName}
              </div>
              <div class="col text-center"><small class="more-info-text">Qty</small></div>
              <div class="col text-center"><small class="more-info-text">${net}</small></div>
              <div class="col text-center"><small class="more-info-text">${usable}</small></div>
              <div class="col text-center"><small class="more-info-text">${rentable}</small></div>
            </div>
            <div class="collapse show mt-1 halfP" id="${categoryId}Section">
        `;
        
        // Add spaces without subcategories
        if (categoryObject.noSubcategory && categoryObject.noSubcategory.length > 0) {
          categoryObject.noSubcategory.forEach(space => {
            content += generateSpaceRow(space, unitOfMeasurement);
          });
        }
        
        // Add subcategories
        if (categoryObject.subcategories && Object.keys(categoryObject.subcategories).length > 0) {
          Object.entries(categoryObject.subcategories).forEach(([subcategoryName, spaces]) => {
            content += `
              <div class="row mt-2 mb-1">
                <div class="col-12"><small class="fw-bold text-muted">${subcategoryName}</small></div>
              </div>
            `;
            spaces.forEach(space => {
              content += generateSpaceRow(space, unitOfMeasurement);
            });
          });
        }
        
        // Add category subtotal at bottom
        const categoryTotals = calculateCategoryTotals(categoryObject);
        content += `
          <hr class="my-2" style="border-color: #dee2e6;">
          <div class="row">
            <div class="col-6"><small class="fw-bold more-info-text">${categoryObject.categoryName} Subtotal</small></div>
            <div class="col text-center"><small class="fw-bold more-info-text"></small></div>
            <div class="col text-center"><small class="fw-bold more-info-text">${categoryTotals.nsf}</small></div>
            <div class="col text-center"><small class="fw-bold more-info-text">${categoryTotals.usf}</small></div>
            <div class="col text-center"><small class="fw-bold more-info-text">${categoryTotals.rsf}</small></div>
          </div>
        `;
        
        content += `
            </div>
          </div>
        </div>
        `;
    });
  }
  
  return content || '<p class="text-muted text-center">No program data available</p>';
}
    
const generateSpaceRow = (space, unitOfMeasurement) => {
  let net, usable, rentable;
  if (unitOfMeasurement === "Square Feet") {
    net = "NSF";
    usable = "USF";
    rentable = "RSF";
  } else {
    net = "NSqM";
    usable = "USqM";
    rentable = "RSqM";
  }

  return `
    <div class="row">
      <div class="col-6"><small class="more-info-text">${space.fullName} - ${space.size.size.toLocaleString()} ${net}</small></div>
      <div class="col text-center"><small class="more-info-text">${space.finalQty.toLocaleString()}</small></div>
      <div class="col text-center"><small class="more-info-text">${space.netArea.toLocaleString()}</small></div>
      <div class="col text-center"><small class="more-info-text">${space.usableArea.toLocaleString()}</small></div>
      <div class="col text-center"><small class="more-info-text">${space.rentableArea.toLocaleString()}</small></div>
    </div>
  `;
}

const calculateCategoryTotals = (categoryObject) => {
  let totalQty = 0;
  let totalNsf = 0;
  let totalUsf = 0;
  let totalRsf = 0;
  
  // Calculate totals for spaces without subcategories
  if (categoryObject.noSubcategory) {
    categoryObject.noSubcategory.forEach(space => {
      totalQty += space.finalQty;
      totalNsf += space.netArea;
      totalUsf += space.usableArea;
      totalRsf += space.rentableArea;
    });
  }
  
  // Calculate totals for subcategories
  if (categoryObject.subcategories) {
    Object.values(categoryObject.subcategories).forEach(spaces => {
      spaces.forEach(space => {
        totalQty += space.finalQty;
        totalNsf += space.netArea;
        totalUsf += space.usableArea;
        totalRsf += space.rentableArea;
      });
    });
  }
  
  return {
    qty: totalQty.toLocaleString(),
    nsf: totalNsf.toLocaleString(),
    usf: totalUsf.toLocaleString(),
    rsf: totalRsf.toLocaleString()
  };
}


// Rename Test Fit
const updateTestFitNameModal = document.getElementById("updateTestFitNameModal");
const myUpdateTestFitNameModal = new bootstrap.Modal(updateTestFitNameModal);

document.addEventListener("DOMContentLoaded", () => {
    const newTestFitNameInput = document.getElementById('newTestFitName');
    const confirmUpdateTestFitButton = document.getElementById('confirmUpdateTestFitButton');
    const errorMessage = document.getElementById('error-message-test-fit');

    let currentUpdateTestFitFunction = null;
  
    // Enable or disable the button based on input
    newTestFitNameInput.addEventListener('input', () => {
        if (newTestFitNameInput.value.trim() === '') {
            confirmUpdateTestFitButton.disabled = true;
            errorMessage.style.display = 'none';
        } else {
            confirmUpdateTestFitButton.disabled = false;
            errorMessage.style.display = 'none';
        }
    });
  
    confirmUpdateTestFitButton.addEventListener('click', () => {
        if (newTestFitNameInput.value.trim() === '') {
            errorMessage.style.display = 'block';
        } else {
            errorMessage.style.display = 'none';
            updateTestFitName(testFitId); // Call the update function only if input is not empty
        }
    });

    document.querySelectorAll(".testFitName").forEach(name => {
        const testFitId = name.getAttribute("test-fit-id");
        name.addEventListener("click", () => {
            if (currentUpdateTestFitFunction) {
                confirmUpdateTestFitButton.removeEventListener("click", currentUpdateTestFitFunction);
            }

            const oldName = name.innerText;
            document.getElementById("newTestFitName").value = oldName;

            currentUpdateTestFitFunction = () => updateTestFitName(testFitId);
            confirmUpdateTestFitButton.addEventListener("click", currentUpdateTestFitFunction);

            // Add Enter key listener specifically for this modal
            const handleEnterKey = (e) => {
                if (e.key === 'Enter' && e.target.id === 'newTestFitName') {
                    e.preventDefault();
                    // Only submit if the button is not disabled
                    if (!confirmUpdateTestFitButton.disabled) {
                        confirmUpdateTestFitButton.click();
                    }
                }
            };
            
            // Add listener to the modal itself when it's shown
            const updateTestFitNameModal = document.getElementById('updateTestFitNameModal');
            updateTestFitNameModal.addEventListener('keydown', handleEnterKey);

            // Clean up when this specific modal is hidden
            updateTestFitNameModal.addEventListener('hidden.bs.modal', function cleanup() {
                updateTestFitNameModal.removeEventListener('keydown', handleEnterKey);
                updateTestFitNameModal.removeEventListener('hidden.bs.modal', cleanup);
            });
            
            myUpdateTestFitNameModal.show();
        });
    });
});

function updateTestFitName(testFitId) {
    showAlert('Updating test fit name...', 'primary', true);
    myUpdateTestFitNameModal.hide();
    const newNameInput = document.getElementById("newTestFitName");
    const url = `/user/projects/${projectId}/testFits/${testFitId}/updateTestFitName`;

    fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({ newName: newNameInput.value }) // Send the input's value
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        console.log("Test Fit Name Updated");
        showAlert('Test Fit Name Updated', 'success');
        const testFitHeader = document.querySelector(`.testFitName[test-fit-id="${testFitId}"]`);
        testFitHeader.innerText = newNameInput.value; // Update with the input's value
    })
    .catch(error => {
        showAlert('Error renaming test fit', 'danger');
    });
}

// Helper function to apply numeric formatting to worksheets
function applyNumericFormatting(worksheet, data) {
    const range = XLSX.utils.decode_range(worksheet['!ref']);

    for (let row = range.s.r; row <= range.e.r; row++) {
        const rowData = data[row];
        if (!rowData) continue;

        for (let col = range.s.c; col <= range.e.c; col++) {
            const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
            const cell = worksheet[cellAddress];
            const originalValue = rowData[col];

            // Only process if the original value in the data array is a number
            if (cell && typeof originalValue === 'number') {
                cell.t = 'n';
                cell.v = originalValue;
                cell.z = '0'; // Integer format
            }
        }
    }
}

// Export Test Fit to Excel
const exportTestFitToExcel = async (testFitId) => {
  try {
    showAlert('Generating Excel export...', 'primary', true);

    // Fetch test fit data using the same API as quick view
    const response = await fetch(`/user/projects/${projectId}/testFits/${testFitId}/retrieveTestFit`);
    if (!response.ok) throw new Error("Failed to fetch test fit data");

    const retrieveTestFit = await response.json();
    const { testFit, shortRentableUnitOfMeasurement, shortUsableUnitOfMeasurement, shortNetUnitOfMeasurement } = retrieveTestFit;
    const { totals, individualSpaces, otherSpaces } = testFit;

    // Get notes from testFit.description
    const notes = testFit.description ? testFit.description.trim() : '';

    // Create workbook
    const wb = XLSX.utils.book_new();

    // ========== MAIN PROGRAM SHEET ==========
    const programData = [];

    // Add header with test fit name and totals
    programData.push([testFit.name]);
    programData.push([]);
    programData.push(['Total Area:', shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement]);
    programData.push(['', Math.round(totals.area.net), Math.round(totals.area.usable), Math.round(totals.area.rentable)]);
    programData.push([]);

    // Process Individual Spaces section
    if (individualSpaces && individualSpaces.length > 0) {
      programData.push(['INDIVIDUAL']);
      programData.push([]);  // Empty row to separate category from data
      programData.push(['Space Name', 'Qty', shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement]);

      let individualTotalNet = 0;
      let individualTotalUsable = 0;
      let individualTotalRentable = 0;

      individualSpaces.forEach(department => {
        const hasWorkstations = department.workstations && department.workstations.length > 0;
        const hasOffices = department.offices && department.offices.length > 0;

        if (hasWorkstations || hasOffices) {
          // Add department header
          programData.push([department.departmentName]);

          // Add workstations
          if (hasWorkstations) {
            programData.push(['  Workstations']);
            department.workstations.forEach(workstation => {
              if (workstation.finalQty > 0) {
                individualTotalNet += workstation.areas.net;
                individualTotalUsable += workstation.areas.usable;
                individualTotalRentable += workstation.areas.rentable;

                programData.push([
                  `    ${workstation.name} - ${workstation.size.toLocaleString()} ${shortNetUnitOfMeasurement}`,
                  workstation.finalQty,
                  Math.round(workstation.areas.net),
                  Math.round(workstation.areas.usable),
                  Math.round(workstation.areas.rentable)
                ]);
              }
            });
          }

          // Add offices
          if (hasOffices) {
            programData.push(['  Offices']);
            department.offices.forEach(office => {
              if (office.finalQty > 0) {
                individualTotalNet += office.areas.net;
                individualTotalUsable += office.areas.usable;
                individualTotalRentable += office.areas.rentable;

                programData.push([
                  `    ${office.name} - ${office.size.toLocaleString()} ${shortNetUnitOfMeasurement}`,
                  office.finalQty,
                  Math.round(office.areas.net),
                  Math.round(office.areas.usable),
                  Math.round(office.areas.rentable)
                ]);
              }
            });
          }
        }
      });

      // Add Individual subtotal
      programData.push(['Individual Subtotal', '', Math.round(individualTotalNet), Math.round(individualTotalUsable), Math.round(individualTotalRentable)]);
      programData.push([]);
    }

    // Process other spaces by category
    if (otherSpaces && otherSpaces.length > 0) {
      // Group spaces by category
      const categoriesMap = {};

      otherSpaces.forEach(space => {
        if (space.finalQty > 0) {
          if (!categoriesMap[space.category]) {
            categoriesMap[space.category] = {
              categoryName: space.category,
              subcategories: {},
              noSubcategory: []
            };
          }

          if (space.subcategory) {
            if (!categoriesMap[space.category].subcategories[space.subcategory]) {
              categoriesMap[space.category].subcategories[space.subcategory] = [];
            }
            categoriesMap[space.category].subcategories[space.subcategory].push(space);
          } else {
            categoriesMap[space.category].noSubcategory.push(space);
          }
        }
      });

      // Add each category
      Object.values(categoriesMap).forEach(categoryObject => {
        programData.push([categoryObject.categoryName.toUpperCase()]);
        programData.push([]);  // Empty row to separate category from data
        programData.push(['Space Name', 'Qty', shortNetUnitOfMeasurement, shortUsableUnitOfMeasurement, shortRentableUnitOfMeasurement]);

        let categoryTotalNet = 0;
        let categoryTotalUsable = 0;
        let categoryTotalRentable = 0;

        // Add spaces without subcategories
        if (categoryObject.noSubcategory && categoryObject.noSubcategory.length > 0) {
          categoryObject.noSubcategory.forEach(space => {
            categoryTotalNet += space.areas.net;
            categoryTotalUsable += space.areas.usable;
            categoryTotalRentable += space.areas.rentable;

            let displayName = space.name;
            if (space.size) {
              displayName += ` - ${space.size.toLocaleString()} ${shortNetUnitOfMeasurement}`;
            }
            if (space.seats && space.seats > 0) {
              displayName += ` (${space.seats} seats)`;
            }

            programData.push([
              displayName,
              space.finalQty,
              Math.round(space.areas.net),
              Math.round(space.areas.usable),
              Math.round(space.areas.rentable)
            ]);
          });
        }

        // Add subcategories
        if (categoryObject.subcategories && Object.keys(categoryObject.subcategories).length > 0) {
          Object.entries(categoryObject.subcategories).forEach(([subcategoryName, spaces]) => {
            programData.push([`  ${subcategoryName}`]);
            spaces.forEach(space => {
              categoryTotalNet += space.areas.net;
              categoryTotalUsable += space.areas.usable;
              categoryTotalRentable += space.areas.rentable;

              let displayName = space.name;
              if (space.size) {
                displayName += ` - ${space.size.toLocaleString()} ${shortNetUnitOfMeasurement}`;
              }
              if (space.seats && space.seats > 0) {
                displayName += ` (${space.seats} seats)`;
              }

              programData.push([
                `    ${displayName}`,
                space.finalQty,
                Math.round(space.areas.net),
                Math.round(space.areas.usable),
                Math.round(space.areas.rentable)
              ]);
            });
          });
        }

        // Add category subtotal
        programData.push([`${categoryObject.categoryName} Subtotal`, '', Math.round(categoryTotalNet), Math.round(categoryTotalUsable), Math.round(categoryTotalRentable)]);
        programData.push([]);
      });
    }

    // Create main program worksheet
    const programWs = XLSX.utils.aoa_to_sheet(programData);

    // Apply numeric formatting to the Space Program sheet
    applyNumericFormatting(programWs, programData);

    XLSX.utils.book_append_sheet(wb, programWs, 'Space Program');

    // ========== SUMMARY STATS SHEET ==========
    const summaryData = [];
    summaryData.push(['SUMMARY STATISTICS']);
    summaryData.push([]);

    // Main metrics
    summaryData.push(['Total Headcount:', totals.headcount]);
    summaryData.push(['Individual Seats:', totals.individualSeats.workstations.total + totals.individualSeats.offices.total]);
    summaryData.push(['Collaboration Seats:', totals.collaboration.seats.total]);
    summaryData.push([]);

    // Individual seats breakdown
    summaryData.push(['Individual Seats Breakdown']);
    summaryData.push(['Workstations - Assigned:', totals.individualSeats.workstations.assigned]);
    summaryData.push(['Workstations - Shared:', totals.individualSeats.workstations.shared]);
    summaryData.push(['Workstations - Total:', totals.individualSeats.workstations.total]);
    summaryData.push(['Offices - Assigned:', totals.individualSeats.offices.assigned]);
    summaryData.push(['Offices - Shared:', totals.individualSeats.offices.shared]);
    summaryData.push(['Offices - Total:', totals.individualSeats.offices.total]);
    summaryData.push([]);

    // Collaboration breakdown
    summaryData.push(['Collaboration Breakdown']);
    summaryData.push(['Seats - Enclosed:', totals.collaboration.seats.enclosed]);
    summaryData.push(['Seats - Open:', totals.collaboration.seats.open]);
    summaryData.push(['Seats - Total:', totals.collaboration.seats.total]);
    summaryData.push(['Settings - Enclosed:', totals.collaboration.settings.enclosed]);
    summaryData.push(['Settings - Open:', totals.collaboration.settings.open]);
    summaryData.push(['Settings - Total:', totals.collaboration.settings.total]);

    // Create summary worksheet
    const summaryWs = XLSX.utils.aoa_to_sheet(summaryData);

    // Apply numeric formatting to the Summary Stats sheet
    applyNumericFormatting(summaryWs, summaryData);

    XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary Stats');

    // ========== NOTES SHEET (if notes exist) ==========
    if (notes && notes.length > 0) {
      const notesData = [];
      notesData.push(['NOTES']);
      notesData.push([]);
      notesData.push([notes]);

      const notesWs = XLSX.utils.aoa_to_sheet(notesData);
      XLSX.utils.book_append_sheet(wb, notesWs, 'Notes');
    }

    // Write the workbook
    XLSX.writeFile(wb, `${testFit.name}_TestFit.xlsx`);

    showAlert('Excel export complete', 'success');
  } catch (error) {
    console.error('Error exporting test fit to Excel:', error);
    showAlert('Error generating Excel file', 'danger');
  }
}
