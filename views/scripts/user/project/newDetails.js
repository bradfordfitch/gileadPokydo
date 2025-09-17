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
  const { programHelper, workstations, offices, unitOfMeasurement } = scenario;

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
  const { programHelper, combinedWorkstations, combinedOffices, unitOfMeasurement } = scenario;
  let content = '';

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

