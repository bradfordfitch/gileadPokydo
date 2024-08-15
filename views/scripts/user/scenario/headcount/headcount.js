const projectId = document.getElementById("data").getAttribute("data-project-id");
const scenarioId = document.getElementById("data").getAttribute("data-scenario-id");
const timeHorizon = document.getElementById("data").getAttribute("data-timeHorizon");
let planningPopulation = document.getElementById("data").getAttribute("data-planningPopulation");
let currentPopulation = document.getElementById("data").getAttribute("data-currentPopulation");
const populationPlusMinus = document.getElementById("data").getAttribute("data-populationPlusMinus");

const bottomNavigation = document.getElementById("bottomNavigation");

// Breadcrumb Stuff
const projectName = document.getElementById("data").getAttribute("projectName");
const scenarioName = document.getElementById("data").getAttribute("scenarioName");
const projectUrl = `/user/projects/${projectId}`
// const scenarioUrl = `/user/projects/${projectId}/scenarios/${scenarioId}`
const headcountUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount`
const seatsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats`
const assumptionsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions`
const programUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program`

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
      let value = parseFloat(this.value);
      if (value < 0) {
          this.value = 1;
      }
  });
});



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

  document.getElementById("crumbHeadcount").classList.add("fw-bolder")

  document.querySelectorAll(".breadcrumb").forEach(crumb => {
    crumb.classList.remove('d-none')
  })
})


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

//  Update Time Horizon
$(document).ready(function(){
   $('#updateTimeHorizonForm').on('submit', function(e){
    e.preventDefault(); // Prevent the default form submission
    const formData = $(this).serialize(); // Serialize the form data
    const formAction = $(this).attr('action');
    
    $.ajax({
        type: 'POST',
        url: formAction, // The URL to which the request is sent
        data: formData, // Data to be sent to the server
        success: function(response) {
            // Redirect to the GET route after successful PUT operation
            window.location.href = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount`;
        },
        error: function(xhr, status, error) {
            // Handle error
            console.error('Error:', status, error);
            alert('An error occurred while updating the time horizon.');
        }
    });
   });
 });

 const youMayContinue = (planningPopulation) => {
    if (planningPopulation > 0) {
        const seatAllocationButton = document.createElement('div');
        seatAllocationButton.className = 'col';
        seatAllocationButton.innerHTML = `
        <a class="btn btn-primary d-flex justify-content-center text-center" href="/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats">Continue to Seat Allocation</a>
        `
        bottomNavigation.appendChild(seatAllocationButton)

        const skipToProgramButton = document.createElement('div');
        skipToProgramButton.className = 'col';
        skipToProgramButton.innerHTML = `
            <a class="btn btn-success d-flex justify-content-center text-center" href="/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program">Skip to View Program</a>
        `
        bottomNavigation.appendChild(skipToProgramButton);
    }
 }

document.addEventListener('DOMContentLoaded', function() {
    const clearButton = document.querySelector('.btn-outline-danger');
    const form = document.getElementById('scenarioForm');
    const tableBody = document.querySelector("#teamTable tbody");
 
    updateGrowthRateUnit()

    youMayContinue(planningPopulation)
    
    const growthType = document.getElementById("growthType");
    growthType.addEventListener('change', function() {
        updateGrowthRateUnit()
    })



    clearButton.addEventListener('click', function() {
        form.reset();
    });
 
    tableBody.addEventListener('click', function(e) {
        // Check if the click is on a delete button or inside a delete button
        if (e.target.matches('.delete-button') || e.target.closest('.delete-button')) {
            // Handle delete action here or do nothing to let the form be submitted normally
            return; // Stop the function from continuing
        }

        // If the click is not on a delete button, then handle the row click
        const row = e.target.closest('tr');
        if (row && !e.target.matches('.delete-button')) {
            onRowClick(row);
        }
    });  

    // Function to update form fields with department data
    function updateFormFields(departmentData) {
        document.getElementById('departmentName').value = departmentData.name || '';
        document.getElementById('titleRole').value = departmentData.role || '';
        document.getElementById('currentHC').value = departmentData.currentHeadcount || '';
        document.getElementById('growthType').value = departmentData.growthType || 'No Growth';
        document.getElementById('growthRate').value = departmentData.growthRate || '';
        updateGrowthRateUnit(); // This function should be already defined elsewhere in your scripts
    }


    // Function to handle row click event
    function onRowClick(row) {
        const departmentData = {
        name: row.getAttribute('data-name'),
        role: row.getAttribute('data-role'),
        currentHeadcount: row.getAttribute('data-current-headcount'),
        growthType: row.getAttribute('data-growth-type'),
        growthRate: row.getAttribute('data-growth-rate')
        };
        updateFormFields(departmentData);
    }


    // Add click event listener to the table body for event delegation
    tableBody.addEventListener('click', function(e) {
        // Check if the click is on a delete button or a child of a delete button
        if (e.target.closest('.delete-button')) {
            // If it's a delete button, do the delete action or nothing
            // You can call your delete function here if needed
            return;
        }

        // If the click is not on a delete button, then handle the row click
        const row = e.target.closest('tr');
        if (row) {
            onRowClick(row);
        }
    });


 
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
 
    // Function to update form action and button
    function updateFormActionAndButton(isDuplicate) {
        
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
 
    // Function to check for duplicates and update form
    function checkAndUpdateForm(departmentName, titleRole) {
        const isDuplicate = checkForDuplicate(departmentName, titleRole);
        updateFormActionAndButton(isDuplicate);
    }
 
    // Event listeners for input fields
    const departmentNameInput = document.getElementById('departmentName');
    const titleRoleInput = document.getElementById('titleRole');

    departmentNameInput.addEventListener('input', function() {
        checkAndUpdateForm(departmentNameInput.value, titleRoleInput.value);
    });

    titleRoleInput.addEventListener('input', function() {
        checkAndUpdateForm(departmentNameInput.value, titleRoleInput.value);
    });
 
    // Event listener for table row click
    tableBody.addEventListener('click', function(e) {
        const row = e.target.closest('tr');
        if (row) {
        const departmentName = row.getAttribute('data-name');
        const titleRole = row.getAttribute('data-role');
        // Populate the form fields with the clicked row's data
        departmentNameInput.value = departmentName;
        titleRoleInput.value = titleRole;
        // Check for duplicates and update form
        checkAndUpdateForm(departmentName, titleRole);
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