const projectId = document.getElementById("data").getAttribute("data-project-id");
const scenarioId = document.getElementById("data").getAttribute("data-scenario-id");
const timeHorizon = document.getElementById("data").getAttribute("data-timeHorizon");
let planningPopulation = document.getElementById("data").getAttribute("data-planningPopulation");
let currentPopulation = document.getElementById("data").getAttribute("data-currentPopulation");
const populationPlusMinus = document.getElementById("data").getAttribute("data-populationPlusMinus");

const bottomNavigation = document.getElementById("bottomNavigation");

let navButtonsAlreadyVisible = false;

const pageId = "headcountSetup"

// Scroll to bottom of table on load
document.addEventListener("DOMContentLoaded", () => {
    const tableBody = document.getElementById("headcountTableBody");
    if (tableBody) {
        const tableContainer = tableBody.closest("div[style*='overflow-y']");
        if (tableContainer) {
            tableContainer.scrollTo({
                top: tableContainer.scrollHeight,
                behavior: "smooth"
            });
        }
    }
})

// Prevent Negative Number
document.addEventListener('DOMContentLoaded', function() {
  const growthRateInput = document.getElementById('growthRate');

  growthRateInput.addEventListener('input', function() {
      let value = parseFloat(this.value);
      if (value < 0) {
          this.value = 0;
      }
  });

  const currentHeadcountInput = document.getElementById('currentHC');

  currentHeadcountInput.addEventListener('input', function() {
    let value = parseInt(this.value);
    if (value < 0) {
        this.value = 1;
    }
  });
});



// Update the planning population header text
function updatePlanningPopulationHeader() {
    const planningPopulationHeader = document.getElementById("planningPopulationHeader");
    planningPopulationHeader.textContent = `Planning Population: ${planningPopulation}`;
}

function updateGrowthRateUnit() {
    const growthType = document.getElementById("growthType").value;
    const unitElement = document.getElementById("growthRateUnit");
    if (growthType === "Manual") {
        unitElement.textContent = "ppl";
    } else {
        unitElement.textContent = "%";
    }
}

const youMayContinue = (planningPopulation) => {
    // Show the floating nav action buttons when user has entered headcount
    if (planningPopulation > 0 && !navButtonsAlreadyVisible) {
        // Use the floating nav's showActionButtons function if available
        if (window.floatingNav && window.floatingNav.showActionButtons) {
            window.floatingNav.showActionButtons();
        }
        navButtonsAlreadyVisible = true;
    }
}



// Function to update form fields with department data
function updateFormFields(departmentData) {
    document.getElementById('departmentName').value = departmentData.name || '';
    document.getElementById('titleRole').value = departmentData.role || '';
    document.getElementById('currentHC').value = departmentData.currentHeadcount || '';
    document.getElementById('growthType').value = departmentData.growthType || 'No Growth';
    document.getElementById('growthRate').value = departmentData.growthRate || '';
    
    const growthType = departmentData.growthType;

    if (growthType === 'Compounding' || growthType === 'Straight-Line') {
        document.getElementById("yearRoundingCol").classList.remove("d-none")
    } else {
        document.getElementById("yearRoundingCol").classList.add("d-none")
    }

    if (growthType !== "No Growth") {
        document.getElementById("growthRateCol").classList.remove("d-none")
        document.getElementById("growthRate").setAttribute('required', 'required');
    } else {
        document.getElementById("growthRateCol").classList.add("d-none")
        document.getElementById("growthRate").removeAttribute('required');
    }
    
    updateGrowthRateUnit();
}


if (document.getElementById("populateHeadcountButton")) {
    document.getElementById("populateHeadcountButton").addEventListener("click", () => {
        const populateHeadcountForm = document.getElementById("populateHeadcountForm");
    
        if (populateHeadcountForm) {
            disableAndSpin(populateHeadcountForm);
            populateHeadcountForm.submit(); // Manually submit the form
        } else {
            console.error("Form not found in the DOM.");
        }
    });
}

document.getElementById("submitDepartmentButton").addEventListener("click", (event) => {
    const newDepartmentForm = document.getElementById("newDepartmentForm");

    if (newDepartmentForm) {
        // Check if the form is valid
        if (newDepartmentForm.checkValidity()) {
            disableAndSpin(newDepartmentForm);
            newDepartmentForm.submit();
        } else {
            // If invalid, prevent submission and show Bootstrap validation
            event.preventDefault();
            event.stopPropagation();
            newDepartmentForm.classList.add("was-validated");
        }
    } else {
        console.error("Form not found in the DOM.");
    }
});

document.addEventListener('DOMContentLoaded', function() {
    const clearButton = document.querySelector('.btn-outline-danger');
    const form = document.getElementById('newDepartmentForm');
    const tableBody = document.querySelector("#teamTable tbody");
 
    updateGrowthRateUnit()

    youMayContinue(planningPopulation, navButtonsAlreadyVisible)
    
    const growthType = document.getElementById("growthType");
    growthType.addEventListener('change', function() {
        updateGrowthRateUnit()

        if (growthType.value === 'Compounding' || growthType.value === 'Straight-Line') {
            document.getElementById("yearRoundingCol").classList.remove("d-none")
        } else {
            document.getElementById("yearRoundingCol").classList.add("d-none")
        }

        if (growthType.value !== "No Growth") {
            document.getElementById("growthRateCol").classList.remove("d-none")
            document.getElementById("growthRate").setAttribute('required', 'required');
        } else {
            document.getElementById("growthRateCol").classList.add("d-none")
            document.getElementById("growthRate").removeAttribute('required');
        }
    })

    clearButton.addEventListener('click', function() {
        form.reset();
    });
 
    
    // Event listeners for input fields
    const departmentNameInput = document.getElementById('departmentName');
    const titleRoleInput = document.getElementById('titleRole');

    departmentNameInput.addEventListener('input', function() {
        checkAndUpdateForm(departmentNameInput.value, titleRoleInput.value);
    });

    titleRoleInput.addEventListener('input', function() {
        checkAndUpdateForm(departmentNameInput.value, titleRoleInput.value);
    });

    // Function to populate department info on row click
    function onRowClick(row) {
        console.log("Row clicked")
        const departmentData = {
            name: row.getAttribute('data-name'),
            role: row.getAttribute('data-role'),
            currentHeadcount: row.getAttribute('data-current-headcount'),
            growthType: row.getAttribute('data-growth-type'),
            growthRate: row.getAttribute('data-growth-rate')
        };
        updateFormFields(departmentData);
        checkAndUpdateForm(departmentData.name, departmentData.role)
    }
 
    // Event listener for table row click
    tableBody.addEventListener('click', function(e) {
        const row = e.target.closest('tr');
        if (row) {
            onRowClick(row);
        }
    });

    const submitButton = form.querySelector('button[type="submit"]');

    clearButton.addEventListener('click', function() {
        form.reset();

        // Reset the form action back to the POST route
        form.action = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount`;
        
        // Reset the button to indicate "Add Department" and change its class back
        submitButton.textContent = 'Add Department';
        submitButton.classList.remove('btn-warning');
        submitButton.classList.add('btn-success');
    });
});

// Function to update form action and button
function updateFormActionAndButton(isDuplicate) {
    const form = document.getElementById('newDepartmentForm');
    const submitButton = form.querySelector('button[type="submit"]');

    if (isDuplicate) {
        // Update form action to the PUT route
        form.action = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount?_method=PUT`; 
        // Change button to a warning button
        submitButton.classList.remove('btn-success');
        submitButton.classList.add('btn-warning');
        submitButton.textContent = 'Update Department';
    } else {
        // Update form action to the original POST route
        form.action = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount`;
        // Change button to a success button
        submitButton.classList.remove('btn-warning');
        submitButton.classList.add('btn-success');
        submitButton.textContent = 'Add Department';
    }
}

// Function to check for duplicates
function checkForDuplicate(departmentName, titleRole) {
    const rows = document.querySelectorAll("#teamTable tbody tr");
    for (const row of rows) {
        const existingName = row.getAttribute('data-name');
        const existingRole = row.getAttribute('data-role');
        if (departmentName === existingName && titleRole === existingRole) {
            return true; // Duplicate found
        }
    }
    return false; // No duplicate
}

// Function to check for duplicates and update form
function checkAndUpdateForm(departmentName, titleRole) {
    const isDuplicate = checkForDuplicate(departmentName, titleRole);
    updateFormActionAndButton(isDuplicate);
}

// Bootstrap Client-Side Validation
(() => {
    'use strict'

    // Fetch all the forms we want to apply custom Bootstrap validation styles to
    const forms = document.querySelectorAll('.needs-validation')

    // Loop over them and prevent submission
    Array.from(forms).forEach(form => {
        form.addEventListener('submit', event => {
        if (!form.checkValidity()) {
            event.preventDefault()
            event.stopPropagation()
            console.log("INVALID")
        }
        
        form.classList.add('was-validated')
        }, false)
    })
})()



// Help Videos
document.getElementById('helpButton').addEventListener('click', function() {
    
    let videoContainer = document.getElementById('videoContainer');
    
    // Toggle video display logic
    if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
      const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/MSZtjKwFtCw?si=Iipw-K8OGrtaoUKp"   title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
      videoContainer.style.display = 'block';
      videoContainer.innerHTML = videoHTML + videoContainer.innerHTML; // Prepend to keep close button
    } else {
        console.log("video container already visible")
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
