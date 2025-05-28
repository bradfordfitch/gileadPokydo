const projectId = document.getElementById("data").getAttribute("data-project-id");
const scenarioId = document.getElementById("data").getAttribute("data-scenario-id");
const advancedSeating = document.getElementById("data").getAttribute("advanced-seating")

const departmentModalElement = document.getElementById("customizeDepartmentModal");
const insertDepartmentName = document.getElementById("insertDepartmentName");
const departmentModal = new bootstrap.Modal(departmentModalElement);

const resetDepartmentButton = document.getElementById("resetDepartmentButton"); 
const saveDepartmentButton = document.getElementById("saveDepartmentButton");
const backToDefaultButton = document.getElementById("backToDefaultButton");

const pageId = "headcountSeatsByGroup";

const planningHeadcount = document.getElementById("planningHeadcount");
const percentAssigned = document.getElementById("percentAssigned");
const assignedPopulation = document.getElementById("assignedPopulation");
const unassignedPopulation = document.getElementById("unassignedPopulation");
const sharingRatio = document.getElementById("sharingRatio");
const totalAssignedSeats = document.getElementById("totalAssignedSeats");
const totalUnassignedSeats = document.getElementById("totalUnassignedSeats");
const defaultOffice = document.getElementById("defaultOffice");
const percentAssignedOffices = document.getElementById("percentAssignedOffices");
const percentUnassignedOffices = document.getElementById("percentUnassignedOffices");
const defaultWorkstation = document.getElementById("defaultWorkstation");
const percentAssignedWorkstations = document.getElementById("percentAssignedWorkstations");
const percentUnassignedWorkstations = document.getElementById("percentUnassignedWorkstations");
const assignedOfficeCount = document.getElementById("assignedOfficeCount");
const unassignedOfficeCount = document.getElementById("unassignedOfficeCount");
const assignedWorkstationCount = document.getElementById("assignedWorkstationCount");
const unassignedWorkstationCount = document.getElementById("unassignedWorkstationCount");

// Breadcrumb Stuff
const projectName = document.getElementById("data").getAttribute("projectName");
const scenarioName = document.getElementById("data").getAttribute("scenarioName");
const projectUrl = `/user/projects/${projectId}`
// const scenarioUrl = `/user/projects/${projectId}/scenarios/${scenarioId}`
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

  document.querySelectorAll(".breadcrumb").forEach(crumb => {
    crumb.classList.remove('d-none')
  })
})

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".customizeButton").forEach(department => {
        const nameWithHyphens = department.getAttribute("departmentName")
        const name = nameWithHyphens.replace(/-/g, ' ');
        const id = department.getAttribute("departmentId")
        department.addEventListener("click", async () => {
            showAlert("Grabbing department data", "primary", true)
            departmentModalElement.setAttribute('departmentId', id);
            await getDepartmentModalInfo(id);
            displayModal(name, id);
            showAlert("", "success", false, true)
            calculateSeatTotals();
            setTimeout(populateExplainer, 3000)
        })
    })

    percentAssignedOffices.addEventListener("input", () => {
      const percentAssignedOffices = document.getElementById("percentAssignedOffices");
      if (Number(percentAssignedOffices.value) > 100) {
          percentAssignedOffices.value = 100;
      }
      balanceAssignedCompositionOfficeToWorkstation(percentAssignedOffices.value);  
    })

    percentAssignedWorkstations.addEventListener("input", () => {
      const percentAssignedWorkstations = document.getElementById("percentAssignedWorkstations");
      if (Number(percentAssignedWorkstations.value) > 100) {
          percentAssignedWorkstations.value = 100;
      }
      balanceAssignedCompositionWorkstationToOffice(percentAssignedWorkstations.value);
    })

    percentUnassignedOffices.addEventListener("input", () => {
      const percentUnassignedOffices = document.getElementById("percentUnassignedOffices");
      if (Number(percentUnassignedOffices.value) > 100) {
          percentUnassignedOffices.value = 100;
      }
      balanceUnassignedCompositionOfficeToWorkstation(percentUnassignedOffices.value);
    })

    percentUnassignedWorkstations.addEventListener("input", () => {
      const percentUnassignedWorkstations = document.getElementById("percentUnassignedWorkstations");
      if (Number(percentUnassignedWorkstations.value) > 100) {
          percentUnassignedWorkstations.value = 100;
      }
      balanceUnassignedCompositionWorkstationToOffice(percentUnassignedWorkstations.value);
    })

    planningHeadcount.addEventListener("input", () => {
        headcountOrAssignmentChange();
    })

    percentAssigned.addEventListener("input", () => {
      if (Number(percentAssigned.value) > 100) {
          percentAssigned.value = 100;
      }
      headcountOrAssignmentChange();
    })

    document.querySelectorAll(".counts").forEach(c => {
        c.addEventListener("input", () => {
            countChange();
        })
    })

    resetDepartmentButton.addEventListener("click", async () => {
        const id = departmentModalElement.getAttribute('departmentId');
        await getDepartmentModalInfo(id);
        calculateSeatTotals();
        setTimeout(populateExplainer, 3000)
        resetInputBackgrounds();
    })

    backToDefaultButton.addEventListener("click", async () => {
        departmentModal.hide();
        const id = departmentModalElement.getAttribute('departmentId');
        await backToDefault(id);
        await updateSeatTotals();
        // Wrap the call to `flipTeamList(id)` in an anonymous async function
        flipTeamList(id);
        // setTimeout(async () => {
        //     await flipTeamList(id);
        // }, 5000);
        
    });
    

   

    

    assignedPopulation.addEventListener("input", () => {
        subpopulationChange();
    })
    
    unassignedPopulation.addEventListener("input", () => {
        subpopulationChange();
    })

    sharingRatio.addEventListener("input", () => {
        dsrChange();
        flashGreen(totalUnassignedSeats);
        flashGreen(unassignedOfficeCount);
        flashGreen(unassignedWorkstationCount);
        makeWhite(percentUnassignedWorkstations);
        makeWhite(percentUnassignedOffices);
    })
})

const resetInputBackgrounds = () => {
    document.querySelectorAll("input").forEach(inputElement => {
        inputElement.style.backgroundColor = "#FFFFFF";
    });    
}

async function saveDepartment() {
    departmentModal.hide();
    showAlert('Updating Department...', 'primary', true); 
    const id = departmentModalElement.getAttribute("departmentId")
    const data = createPutObjects();
    await updateDepartment(id, data);
    await updateSeatTotals();
    await flipTeamList(id);
    showAlert('', 'success', false, true); 
}


const displayModal = (name, id) => {
    insertDepartmentName.innerText = name;
    // Remove any existing listeners to prevent duplicates
    saveDepartmentButton.removeEventListener("click", saveDepartment);
    // Add the event listener
    saveDepartmentButton.addEventListener("click", saveDepartment);

    removeGreyAll();

    departmentModal.show();
}




// IF you change headcount or % assigned:
// Re-run subpop, Total Seats, Office ct, workstation Ct
const headcountOrAssignmentChange = () => {
    calculateSubpopulations();
    calculateSeatCounts();
    calculateSeatTotals();
    populateExplainer();

    flashGreen(planningHeadcount);
    flashGreen(percentAssigned);
    flashGreen(assignedPopulation);
    flashGreen(unassignedPopulation);
    flashGreen(totalAssignedSeats);
    flashGreen(totalUnassignedSeats);
    flashGreen(assignedWorkstationCount);
    flashGreen(assignedOfficeCount);
    flashGreen(unassignedWorkstationCount);
    flashGreen(unassignedOfficeCount);
}

const subpopulationChange = () => {
    calculateSeatCounts();
    calculateSeatTotals();
    populateExplainer();
    makeGrey(planningHeadcount);
    makeGrey(percentAssigned);
}

const totalSeatsChange = () => {
    calculateSeatCounts();
    calculateSeatTotals();
    populateExplainer();
}

const dsrChange = () => {
    calculateSeatCounts();
    calculateSeatTotals();
    populateExplainer();
}

const calculateSubpopulations = () => {
    const planningHeadcount = document.getElementById("planningHeadcount").value;
    const percentAssigned = document.getElementById("percentAssigned").value;
    const assigned = Math.round(planningHeadcount * percentAssigned / 100);
    const unassigned = planningHeadcount - assigned;

    assignedPopulation.value = assigned;
    unassignedPopulation.value = unassigned;
}

const getDepartmentModalInfo = async (departmentId) => {
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/departments/${departmentId}`;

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
        return response.json(); // This fetch should have the latest data
    })
    .then(data => {
        console.log("Hit headcount get")
        return fetch(url, {
            method: 'GET',
            headers: {
                'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
            }
        }); 
      })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        return response.json(); // This fetch should have the latest data
    })
    .then(department => {
        console.log(department.individualWorkSeating.useDefault)
        planningHeadcount.value = department.planningHeadcount;
        percentAssigned.value = department.individualWorkSeating.percentAssigned;
        const assignedPeeps = Math.round(department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100);
        assignedPopulation.value = assignedPeeps;
        unassignedPopulation.value = department.planningHeadcount - assignedPeeps;
        sharingRatio.value = department.individualWorkSeating.dsr;

        // defaultOffice.value = ''
        // defaultWorkstation.value = ''
        console.log("Default Workstation: ", department.individualWorkSeating.defaultWorkstation)
        const workstationId = department.individualWorkSeating.defaultWorkstation._id;
        const officeId = department.individualWorkSeating.defaultOffice._id;

        // Access the <select> element by its id
        const workstationDropdown = document.getElementById('defaultWorkstation');
        const officeDropdown = document.getElementById('defaultOffice');

        // Iterate over the <option> elements to find the matching workstationId
        for (const option of workstationDropdown.options) {
            if (option.value === workstationId) {
                // Set the matching option as selected
                option.selected = true;
                break; // Exit the loop once the matching option is found
            }
        }

        for (const option of officeDropdown.options) {
            if (option.value === officeId) {
                // Set the matching option as selected
                option.selected = true;
                break; // Exit the loop once the matching option is found
            }
        }

        percentAssignedOffices.value = department.individualWorkSeating.assignedPercentEnclosed;
        percentUnassignedOffices.value = department.individualWorkSeating.sharedPercentEnclosed;
        percentAssignedWorkstations.value = 100 - department.individualWorkSeating.assignedPercentEnclosed;
        percentUnassignedWorkstations.value = 100 - department.individualWorkSeating.sharedPercentEnclosed;
        
        assignedOfficeCount.value = department.seats.offices.assigned;
        unassignedOfficeCount.value = department.seats.offices.shared;
        assignedWorkstationCount.value = department.seats.workstations.assigned;
        unassignedWorkstationCount.value = department.seats.workstations.shared;

        totalAssignedSeats.value = department.seats.offices.assigned + department.seats.workstations.assigned;
        totalUnassignedSeats.value = department.seats.offices.shared + department.seats.workstations.shared;

        totalOffices.innerText = department.seats.offices.assigned + department.seats.offices.shared;
        totalWorkstations.innerText = department.seats.workstations.assigned + department.seats.workstations.shared;
    })
}

const populateExplainer = () => {
    const percentAssigned = document.getElementById("percentAssigned").value;
    const percentUnassigned = 100 - percentAssigned;

    const percentAssignedOffices = document.getElementById("percentAssignedOffices");
    const assignedOfficeCount = document.getElementById("assignedOfficeCount");
    const percentAssignedWorkstations = document.getElementById("percentAssignedWorkstations");
    const assignedWorkstationCount = document.getElementById("assignedWorkstationCount");
    const sharingRatio = document.getElementById("sharingRatio");
    const totalUnassignedSeats = document.getElementById("totalUnassignedSeats");
    const percentUnassignedOffices = document.getElementById("percentUnassignedOffices");
    const unassignedOfficeCount = document.getElementById("unassignedOfficeCount");
    const percentUnassignedWorkstations = document.getElementById("percentUnassignedWorkstations");
    const unassignedWorkstationCount = document.getElementById("unassignedWorkstationCount");

    // Blurb Id's
    const explainerAssigned = document.getElementById("explainerAssigned");
    const explainerUnassigned = document.getElementById("explainerUnassigned");
    const explainerAssignedPercentOffice = document.getElementById("explainerAssignedPercentOffice");
    const explainerAssignedCountOffice = document.getElementById("explainerAssignedCountOffice");
    const explainerAssignedPercentWorkstation = document.getElementById("explainerAssignedPercentWorkstation");
    const explainerAssignedCountWorkstation = document.getElementById("explainerAssignedCountWorkstation");
    const explainerSharingRatio = document.getElementById("explainerSharingRatio");
    const explainerSharedSeats = document.getElementById("explainerSharedSeats");
    const explainerUnassignedPercentOffice = document.getElementById("explainerUnassignedPercentOffice");
    const explainerUnassignedCountOffice = document.getElementById("explainerUnassignedCountOffice");
    const explainerUnassignedPercentWorkstation = document.getElementById("explainerUnassignedPercentWorkstation");
    const explainerUnassignedCountWorkstation = document.getElementById("explainerUnassignedCountWorkstation");

    // console.log("Percent Assigned: ",percentAssigned);
    explainerAssigned.innerText = percentAssigned;
    explainerUnassigned.innerText = percentUnassigned;
    explainerAssignedPercentOffice.innerText = percentAssignedOffices.value;
    explainerAssignedCountOffice.innerText = assignedOfficeCount.value;
    explainerAssignedPercentWorkstation.innerText = percentAssignedWorkstations.value;
    explainerAssignedCountWorkstation.innerText = assignedWorkstationCount.value;
    explainerSharingRatio.innerText = sharingRatio.value;
    explainerSharedSeats.innerText = totalUnassignedSeats.value;
    explainerUnassignedPercentOffice.innerText = percentUnassignedOffices.value;
    explainerUnassignedCountOffice.innerText = unassignedOfficeCount.value;
    explainerUnassignedPercentWorkstation.innerText = percentUnassignedWorkstations.value;
    explainerUnassignedCountWorkstation.innerText = unassignedWorkstationCount.value;
}

const countChange = () => {
    
    calculateSeatTotals();
    greyAll();
}

// 
const greyAll = () => {
    planningHeadcount.style.backgroundColor = "#D3D3D3";
    percentAssigned.style.backgroundColor = "#D3D3D3";
    assignedPopulation.style.backgroundColor = "#D3D3D3";
    unassignedPopulation.style.backgroundColor = "#D3D3D3";
    sharingRatio.style.backgroundColor = "#D3D3D3";
    totalAssignedSeats.style.backgroundColor = "#D3D3D3";
    totalUnassignedSeats.style.backgroundColor = "#D3D3D3";
    // defaultOffice.style.backgroundColor = "#D3D3D3";
    percentAssignedOffices.style.backgroundColor = "#D3D3D3";
    percentUnassignedOffices.style.backgroundColor = "#D3D3D3";
    // defaultWorkstation.style.backgroundColor = "#D3D3D3";
    percentAssignedWorkstations.style.backgroundColor = "#D3D3D3";
    percentUnassignedWorkstations.style.backgroundColor = "#D3D3D3";

}

const removeGreyAll = () => {
    planningHeadcount.style.backgroundColor = "#FFFFFF";
    percentAssigned.style.backgroundColor = "#FFFFFF";
    assignedPopulation.style.backgroundColor = "#FFFFFF";
    unassignedPopulation.style.backgroundColor = "#FFFFFF";
    sharingRatio.style.backgroundColor = "#FFFFFF";
    totalAssignedSeats.style.backgroundColor = "#FFFFFF";
    totalUnassignedSeats.style.backgroundColor = "#FFFFFF";
    // defaultOffice.style.backgroundColor = "#D3D3D3";
    percentAssignedOffices.style.backgroundColor = "#FFFFFF";
    percentUnassignedOffices.style.backgroundColor = "#FFFFFF";
    // defaultWorkstation.style.backgroundColor = "#D3D3D3";
    percentAssignedWorkstations.style.backgroundColor = "#FFFFFF";
    percentUnassignedWorkstations.style.backgroundColor = "#FFFFFF";
}

// 

// IF you change subpopulation, update % assigned to nearest whole

// IF headcount or % assigned is updated, 
// THEN recalculate subpopulations (2), DSR (1), Total Seats (2), office counts (2)
// workstation counts (2), total offices (1), total workstations (1)


// IF assigned offices % is updated
// THEN recalculate assigned workstation %
// THEN recalculate office counts, total offices
// THEN recalculate workstations counts, total workstations
const balanceAssignedCompositionOfficeToWorkstation = (percentOffice) => {
    const percentWorkstation = 100 - percentOffice;
    percentAssignedWorkstations.value = percentWorkstation;
    
    calculateSeatCounts();

    // // Change color temporarily to green for complimentary input
    // percentAssignedWorkstations.style.backgroundColor = "#adf095"
    // assignedOfficeCount.style.backgroundColor = "#adf095"
    // assignedWorkstationCount.style.backgroundColor = "#adf095"

    flashGreen(percentAssignedWorkstations);
    flashGreen(assignedOfficeCount);
    flashGreen(assignedWorkstationCount);

    calculateSeatTotals();
    populateExplainer();

    // setTimeout(function() {
    //     percentAssignedWorkstations.style.backgroundColor = "#ffffff"
    //     assignedOfficeCount.style.backgroundColor = "#ffffff"
    //     assignedWorkstationCount.style.backgroundColor = "#ffffff"
    // }, 1500)
}

const balanceAssignedCompositionWorkstationToOffice = (percentWorkstation) => {
    const percentOffice = 100 - percentWorkstation;
    percentAssignedOffices.value = percentOffice;

    calculateSeatCounts();

     // Change color temporarily to green for complimentary input
    // percentAssignedOffices.style.backgroundColor = "#adf095"
    // assignedOfficeCount.style.backgroundColor = "#adf095"
    // assignedWorkstationCount.style.backgroundColor = "#adf095"

    flashGreen(percentAssignedOffices);
    flashGreen(assignedOfficeCount);
    flashGreen(assignedWorkstationCount);

    calculateSeatTotals();
    populateExplainer();

    // setTimeout(function() {
    //     percentAssignedOffices.style.backgroundColor = "#ffffff"
    //     assignedOfficeCount.style.backgroundColor = "#ffffff"
    //     assignedWorkstationCount.style.backgroundColor = "#ffffff"
    // }, 1500)
}

const balanceUnassignedCompositionOfficeToWorkstation = (percentOffice) => {
    const percentWorkstation = 100 - percentOffice;
    percentUnassignedWorkstations.value = percentWorkstation;

    calculateSeatCounts();

    // Change color temporarily to green for complimentary input
    // percentUnassignedWorkstations.style.backgroundColor = "#adf095"
    // unassignedOfficeCount.style.backgroundColor = "#adf095"
    // unassignedWorkstationCount.style.backgroundColor = "#adf095"

    flashGreen(percentUnassignedWorkstations);
    flashGreen(unassignedOfficeCount);
    flashGreen(unassignedWorkstationCount);

    calculateSeatTotals();
    populateExplainer();

    // setTimeout(function() {
    //     percentUnassignedWorkstations.style.backgroundColor = "#ffffff"
    //     unassignedOfficeCount.style.backgroundColor = "#ffffff"
    //     unassignedWorkstationCount.style.backgroundColor = "#ffffff"
    // }, 1500)
}

const balanceUnassignedCompositionWorkstationToOffice = (percentWorkstation) => {
    const percentOffice = 100 - percentWorkstation;
    percentUnassignedOffices.value = percentOffice;

    calculateSeatCounts();
    
     // Change color temporarily to green for complimentary input
    // percentUnassignedOffices.style.backgroundColor = "#adf095"
    // unassignedOfficeCount.style.backgroundColor = "#adf095"
    // unassignedWorkstationCount.style.backgroundColor = "#adf095"

    flashGreen(percentUnassignedOffices);
    flashGreen(unassignedOfficeCount);
    flashGreen(unassignedWorkstationCount);

    calculateSeatTotals();
    populateExplainer();

    // setTimeout(function() {
    //     percentUnassignedOffices.style.backgroundColor = "#ffffff"
    //     unassignedOfficeCount.style.backgroundColor = "#ffffff"
    //     unassignedWorkstationCount.style.backgroundColor = "#ffffff"
    // }, 1500)
}
// IF unassigned offices % is updated
// THEN recalculate unassigned workstations %
// THEN recalculate office counts, total offices
// THEN recalculate workstations counts, total workstations

// Put only happens when you click save
// const updateDepartment = (departmentId, data) => {

// }

const flashGreen = (element) => {
    element.style.backgroundColor = "#adf095";
    setTimeout(function() {
        element.style.backgroundColor = "#ffffff"
    }, 2000)
}

const makeGrey = (element) => {
    element.style.backgroundColor = "#d3d3d3";
    // setTimeout(function() {
    //     element.style.backgroundColor = "#ffffff"
    // }, 1500)
}

const makeWhite = (element) => {
    element.style.backgroundColor = "#ffffff";
}

const calculateSeatCounts = () => {
    const assignedPopulation = document.getElementById("assignedPopulation").value;
    const unassignedPopulation = document.getElementById("unassignedPopulation").value;
    const sharingRatio = document.getElementById("sharingRatio").value;
    const sharedSeats = Math.round(unassignedPopulation / sharingRatio);

    const percentAssignedOffices = document.getElementById("percentAssignedOffices").value;
    const percentAssignedWorkstations = document.getElementById("percentAssignedWorkstations").value;
    const percentUnassignedOffices = document.getElementById("percentUnassignedOffices").value;
    const percentUnassignedWorkstations = document.getElementById("percentUnassignedWorkstations").value;
    
    // Assigned Calcs
    const countAssignedOffices =  Math.round(assignedPopulation * percentAssignedOffices / 100);
    const countAssignedWorkstations = assignedPopulation - countAssignedOffices

    // Unassigned Calcs
    const countUnassignedOffices =  Math.round(sharedSeats * percentUnassignedOffices / 100);
    const countUnassignedWorkstations = sharedSeats - countUnassignedOffices

    // Update Values
    assignedOfficeCount.value = countAssignedOffices
    assignedWorkstationCount.value = countAssignedWorkstations
    unassignedOfficeCount.value = countUnassignedOffices
    unassignedWorkstationCount.value = countUnassignedWorkstations
}

const calculateSeatTotals = () => {
    const totalAssignedSeats = document.getElementById("totalAssignedSeats");
    const totalUnassignedSeats = document.getElementById("totalUnassignedSeats");
    const totalOffices = document.getElementById("totalOffices");
    const totalWorkstations = document.getElementById("totalWorkstations");

    const assignedOfficeCount = document.getElementById("assignedOfficeCount").value;
    const unassignedOfficeCount = document.getElementById("unassignedOfficeCount").value;
    const assignedWorkstationCount = document.getElementById("assignedWorkstationCount").value;
    const unassignedWorkstationCount = document.getElementById("unassignedWorkstationCount").value;

    totalAssignedSeats.value = Number(assignedOfficeCount) + Number(assignedWorkstationCount);
    totalUnassignedSeats.value = Number(unassignedOfficeCount) + Number(unassignedWorkstationCount);
    totalOffices.innerText = Number(assignedOfficeCount) + Number(unassignedOfficeCount);
    totalWorkstations.innerText = Number(assignedWorkstationCount) + Number(unassignedWorkstationCount);
}

const createPutObjects = () => {
    const planningHeadcount = document.getElementById("planningHeadcount");
    const percentAssigned = document.getElementById("percentAssigned");
    const sharingRatio = document.getElementById("sharingRatio");
    const defaultOffice = document.getElementById("defaultOffice");
    const percentAssignedOffices = document.getElementById("percentAssignedOffices");
    const percentUnassignedOffices = document.getElementById("percentUnassignedOffices");
    const defaultWorkstation = document.getElementById("defaultWorkstation");
    const assignedOfficeCount = document.getElementById("assignedOfficeCount");
    const unassignedOfficeCount = document.getElementById("unassignedOfficeCount");
    const assignedWorkstationCount = document.getElementById("assignedWorkstationCount");
    const unassignedWorkstationCount = document.getElementById("unassignedWorkstationCount");
    return {
        planningHeadcount: planningHeadcount.value,
        defaultWorkstation: defaultWorkstation.value,
        defaultOffice: defaultOffice.value,
        individualWorkSeating: {
            useDefault: false,
            dsr: Number(sharingRatio.value),
            percentAssigned: Number(percentAssigned.value),
            assignedPercentEnclosed: Number(percentAssignedOffices.value),
            sharedPercentEnclosed: Number(percentUnassignedOffices.value),
            defaultWorkstation: '',
            defaultOffice: ''
        },
        seats: {
            workstations : {
                assigned: Number(assignedWorkstationCount.value),
                shared: Number(unassignedWorkstationCount.value),
                total: Number(assignedWorkstationCount.value) + Number(unassignedWorkstationCount.value)
              },
              offices: {
                assigned: Number(assignedOfficeCount.value),
                shared: Number(unassignedOfficeCount.value),
                total: Number(assignedOfficeCount.value) + Number(unassignedOfficeCount.value)
              }
        }
    }
}

const updateDepartment = async (id, data) => {
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/customizeDepartment/${id}`
  
    fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({ data }) 
    })
    .then(response => {
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
        //   console.log("Department tied to specialty space")
        showAlert('', 'success', false, true);  
        return response.json();
      
    })
    .catch(error => {
      showAlert('Error updating department', 'danger');
    });
}

const backToDefault = async (id) => {
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/backToDefault/${id}`
  
    fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      }
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        // console.log("Department tied to specialty space")
        showAlert('Department updated successfully', 'success');
        return response.json();
    })
    .catch(error => {
      showAlert('Error updating department', 'danger');
    });
}



const createNewDepartmentListItem = (id, department) => {
    const departmentListItem = document.createElement("li")
    departmentListItem.className = 'list-group-item d-flex justify-content-between align-items-center py-3'
    departmentListItem.setAttribute('departmentId', id);
    departmentListItem.innerHTML = `
        <div class="ms-2 me-auto">
            <div class="fw-bold">
                ${department.name} ${department.role && department.role.length > 0 ? `(${department.role})` : ''}
                <span class="badge text-bg-secondary rounded-pill" data-bs-toggle="tooltip" title="Planning Headcount: ${department.planningHeadcount}">
                    <i class="fa-regular fa-user" style="font-size: 0.9em; position: relative; bottom: 1px;"></i> ${department.planningHeadcount.toLocaleString("en-US")}
                </span>
            </div>
            <!-- Content for list item -->
            ${department.individualWorkSeating.percentAssigned > 0 ? 
                `<span class="badge text-bg-light rounded-pill">
                    ${department.individualWorkSeating.percentAssigned}% assigned: ${department.seats.workstations.assigned} wks | ${department.seats.offices.assigned} off
                </span>` : ''}
            ${(100 - department.individualWorkSeating.percentAssigned) > 0 ? 
                `<span class="badge text-bg-light rounded-pill">
                    ${100 - department.individualWorkSeating.percentAssigned}% shared (@ ${department.individualWorkSeating.dsr} : 1.0${department.individualWorkSeating.dsr.toString().length > 3 ? '0' : ''}): ${department.seats.workstations.shared} wks | ${department.seats.offices.shared} off
                </span>` : ''}
        </div>
        <span class="btn btn-sm btn-success customizeButton" departmentName="${department.name.replace(/\s+/g, '-')}" departmentId="${department.id}" data-bs-toggle="tooltip" title="Customize Seat Assumptions for ${department.name}">
            Customize <i class="fa-regular fa-pen-to-square"></i>
        </span>
    `

    // console.log("useDefault: ", useDefault)
    if (department.individualWorkSeating.useDefault === true) {
        const defaultDepartments = document.getElementById("defaultDepartments");
        defaultDepartments.appendChild(departmentListItem);
    } else {
        const customDepartments = document.getElementById("customDepartments");
        customDepartments.appendChild(departmentListItem);
    }

    const noDefaultDepartments = document.getElementById("noDefaultDepartments");
    if (noDefaultDepartments) {
        noDefaultDepartments.remove();
    }
    
    const noCustomDepartments = document.getElementById("noCustomDepartments");
    if (noCustomDepartments) {
        noCustomDepartments.remove();
    }
    
    document.querySelectorAll(".customizeButton").forEach(department => {
        const nameWithHyphens = department.getAttribute("departmentName")
        const name = nameWithHyphens.replace(/-/g, ' ');
        const id = department.getAttribute("departmentId")
        department.addEventListener("click", async () => {
            showAlert("Grabbing department data", "primary", true)
            departmentModalElement.setAttribute('departmentId', id);
            await getDepartmentModalInfo(id);
            displayModal(name, id);
            showAlert("", "success", false, true)
            calculateSeatTotals();
            setTimeout(populateExplainer, 3000)
        })
    })
}

const flipTeamList = async (departmentId) => {
    // Remove departmentId from where it is currently
    const department = document.querySelector(`li[departmentId='${departmentId}']`);
    department.remove();

    // Get latest info for department
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/departments/${departmentId}`;

    return fetch(url, {
        method: 'GET',
        headers: {
            'X-Requested-With': 'XMLHttpRequest'
        },
    })
    .then(response => response.json()) // Assuming this fetch is successful but might not get the latest
    .then(data => {
        return fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/departments/${departmentId}`, {
            method: 'GET',
            headers: {
                'X-Requested-With': 'XMLHttpRequest'
            }
        });
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        return response.json(); // This fetch should have the latest data
    })
    .then(department => {
        console.log("Department: ", department)
        // const { name, planningheadcount } = department;
        // console.log("Planning headcount: ", planningHeadcount)
        // console.log("useDefault: ", department.individualWorkSeating.useDefault)
        createNewDepartmentListItem(departmentId, department);
    }) 
}


////////////////////////////////////////////////////////////
// Seat Total Stuff
const assignedWks = document.getElementById("assignedWks");
const assignedOff = document.getElementById("assignedOff");
const assignedSeats = document.getElementById("assignedSeats");

const sharedWks = document.getElementById("sharedWks");
const sharedOff = document.getElementById("sharedOff");
const sharedSeats = document.getElementById("sharedSeats");
const totalSeats = document.getElementById("totalSeats");


  
// This function updates the UI with the seat information
function updateSeatInformation(seats) {
    assignedWks.innerText = seats.assigned.workstations;
    assignedOff.innerText = seats.assigned.offices;
    assignedSeats.innerText = seats.assigned.total;

    sharedWks.innerText = seats.shared.workstations;
    sharedOff.innerText = seats.shared.offices;
    sharedSeats.innerText = seats.shared.total;

    totalSeats.innerText = seats.assigned.total + seats.shared.total;
}








// UPDATE
// UPDATE
// UPDATE
// UPDATE
// UPDATE
// UPDATE
// UPDATE
// UPDATE


const updateSeatTotals = async () => {
  fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/getSeatInfo`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      }
  })
  .then(response => response.json())
  .then(data => {
    // Assuming the structure of the response is as described
    return fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/getSeatInfo`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
        }
    })
  })
  .then(response => {
      if (!response.ok) {
          throw new Error('Network response was not ok');
      }
      return response.json();
  })
  .then(data => {
      // Assuming the structure of the response is as described
      //
      console.log("Seats:", data.seats)
      console.log("about to do update seat information")   
      updateSeatInformation(data.seats);
  })
  .catch(error => {
      showAlert('Error updating seat totals', 'danger');
  });
}

const showAlert = (message, type, isLoading = false, showIcon = false) => {
    const alertPlaceholder = document.getElementById('alertPlaceholder');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} fade show`;
    alert.role = 'alert';

    // Add the checkmark icon if `showIcon` is true
    if (showIcon) {
        message = `<i class="fa-solid fa-check"></i> ` + message;
    }

    if (isLoading) {
        message += ` <div class="spinner-border spinner-border-sm" role="status"></div>`;
    }

    alert.innerHTML = `
        ${message}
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



  // Help Videos
document.getElementById('helpButton').addEventListener('click', function() {
    let videoContainer = document.getElementById('videoContainer');
    
    // Toggle video display logic
    if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
      const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/_0ecBuP9-oY?si=TiUFgoJHnxoaMgVu"    title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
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




/////////////////
/////////////////
/////////////////
/////////////////
// AI Testing
// Create Bootstrap modal instance
const pokyAssistantModal = new bootstrap.Modal(document.getElementById('pokyAssistantModal'));

// Show modal when the button is clicked
document.getElementById("pokyButton").addEventListener("click", () => {
    pokyAssistantModal.show();
});

const sendButton = document.getElementById("sendButton");
const messageInput = document.getElementById("messageInput");
const chatMessagesContainer = document.getElementById("chatMessagesContainer");
let chatHistory = [];

function addMessage(content, sender, isHTML = false) {
    const message = document.createElement("div");
    message.classList.add("message", sender === "user" ? "user-message" : "ai-message");
    
    if (isHTML) {
        message.innerHTML = content; // Allows HTML content
    } else {
        message.textContent = content; // Keeps it plain text
    }

    chatMessagesContainer.appendChild(message);
    chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight; // Auto-scroll to the bottom
}



// Abstracted Fetch Handler
const fetchData = async (url, method = "GET", body = null) => {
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

const toggleSpinner = (show) => {
  const aiSpinner = document.getElementById("aiSpinner")
  aiSpinner.classList.toggle("d-none", !show);
  sendButton.classList.toggle("d-none", show);
};


const processUserMessage = () => {
  const message = messageInput.value.trim();
  if (!message) return;

  // Clear input field
  messageInput.value = "";

  toggleSpinner(true);

  // Display user message
  addMessage(message, "user");

  // Save user message to temporary chathistory
  chatHistory.push({ role: "user", content: message });
}

const sortingHat = async () => {
  try {
    const data = await fetchData("/poky/sortingHat", "POST", { chatHistory, pageSpecificPrompt: 'headcountSeatsByGroup' });
    const validTypes = ["action", "question", "misc"];

    if (!data.type || !validTypes.includes(data.type)) {
      addMessage(data.message || "Invalid input. Please try again.", "ai");
      chatHistory.push({ role: "assistant", content: data.message });
      return;
    }

    console.log("Sorting hat thinks this is a(n): ", data.type)

    return { userPromptType: data.type };
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  }
};

// Question layer
const questionIntent = async () => {
  try {
    const data = await fetchData("/poky/question/intent", "POST", { chatHistory, page: "headcountSeatsByGroup" });
    
    console.log("data: ", data)
    
    const validIntents = ["definition/validation", "philosophy", "process/diagnostic"];
    const validContexts = ["page-specific", "general"];

    if (!data.intent || !validIntents.includes(data.intent)) {
      console.log("Not a valid intent")
      addMessage(data.message || "Invalid input. Please try again.", "ai");
      chatHistory.push({ role: "assistant", content: data.message });
      return;
    }

    if (!data.context || !validContexts.includes(data.context)) {
      console.log("Not a valid context")
      addMessage(data.message || "Invalid input. Please try again.", "ai");
      chatHistory.push({ role: "assistant", content: data.message });
      return;
    }

    console.log("Question Intent: ", data.intent)
    console.log("Question Context: ", data.context)

    return { intent: data.intent, context: data.context };
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  }
}

const questionAnswer = async (intent, context = 'general') => {
  try {
    const data = await fetchData("/poky/question/answer", "POST", { chatHistory, intent, context, page: "headcountSeatsByGroup" });

    // Display overall success message
    addMessage(data, "ai", true);
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  }
}

const actions = async () => {
  console.log("**********")
  console.log("Actions Function:")
  try {      
    const data = await fetchData(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seatsByGroup/ai-helper`, "POST", { chatHistory });

    console.log("Data from ai helper route:")
    console.log(data)

    if (!data.valid) {
      console.log("Invalid user prompt")
      // If invalid, display AI's response message in chat
      addMessage(data.message || "Invalid request. Please check your input.", "ai");
      chatHistory.push({ role: "assistant", content: data.message })
      // chatHistory.push({ role: "assistant", content: data.message || "Invalid request. Please check your input." });
      return;
    }

    if (data.departments) {
      for (const department of data.departments) {
        console.log(`Updating UI for department: ${department._id}`);

        // ✅ Refresh seat totals in UI
        await updateSeatTotals();

        // ✅ Update department list (moves department if `useDefault` changed)
        await flipTeamList(department._id);
      }
    }

     // ✅ Display summary messages
     const actionMessage = `${data.message} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
     addMessage(actionMessage, "ai", true);
    // chatHistory.push({ role: "assistant", content: data.message || "All actions completed successfully." });
  } catch (error) {
    console.error("Error:", error);
    addMessage("Something went wrong. Please try again.", "ai");
  } 
}

const chitChat = async () => {
  try {      
    const data = await fetchData(`/poky/chitChat`, "POST", { chatHistory });

    // Display overall success message
    addMessage(data || "Hi I'm hear to help make your life a bit easier. How can I help?", "ai");
        
  } catch (error) {
    console.error("Error:", error);
    addMessage("Something went wrong. Please try again.", "ai");
  } 
}

// Is this potentially a follow-up message to an action?
let followUp = false

// Sorting Hat Version
sendButton.addEventListener("click", async () => {
  try {
    processUserMessage();

    const sortingHatReponse = await sortingHat(chatHistory);
  
    if (!sortingHatReponse.userPromptType) {
      // Display overall success message
      addMessage("Something went wrong.", "ai");
      return
    }
  
    const { userPromptType } = sortingHatReponse;
  
    if (userPromptType === "action") {
      console.log("ACTION type detected!!!!!")
      await actions();
    } else if (userPromptType === "question") {
      // Question
      const {intent, context} = await questionIntent();
      // console.log("Output from quesstion intent: ", xxx)
      await questionAnswer(intent, context);
    } else {
      if (followUp) {
        await actions();
      } else {
        // Misc
        await chitChat();
      }
    }
  } catch (error) {
    console.error("Error:", error);
    addMessage("Something went wrong. Please try again.", "ai");
  } finally {
    toggleSpinner(false);
    // console.log("***************")
    // console.log("***************")
    // console.log("***************")
    // console.log("Chat history after a back and forth:")
    // console.log(chatHistory)
  }
});

// Allow "Enter" to send the message
messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        sendButton.click();
    }
});

const createPutObjectsFromDepartment = (department) => {
  return {
      planningHeadcount: department.planningHeadcount,
      defaultWorkstation: department.individualWorkSeating.defaultWorkstation._id,
      defaultOffice: department.individualWorkSeating.defaultOffice._id,
      individualWorkSeating: {
          useDefault: department.individualWorkSeating.useDefault,
          dsr: Number(department.individualWorkSeating.dsr),
          percentAssigned: Number(department.individualWorkSeating.percentAssigned),
          assignedPercentEnclosed: Number(department.individualWorkSeating.assignedPercentEnclosed),
          sharedPercentEnclosed: Number(department.individualWorkSeating.sharedPercentEnclosed),
          defaultWorkstation: department.individualWorkSeating.defaultWorkstation._id,
          defaultOffice: department.individualWorkSeating.defaultOffice._id
      },
      seats: {
          workstations: {
              assigned: Number(department.seats.workstations.assigned),
              shared: Number(department.seats.workstations.shared),
              total: Number(department.seats.workstations.assigned) + Number(department.seats.workstations.shared)
          },
          offices: {
              assigned: Number(department.seats.offices.assigned),
              shared: Number(department.seats.offices.shared),
              total: Number(department.seats.offices.assigned) + Number(department.seats.offices.shared)
          }
      }
  };
};


// Prevent Over 100 on Percent Inputs
document.addEventListener('DOMContentLoaded', () => {
  const numberInputs = document.querySelectorAll('input[type="number"][max="100"]');
  
  numberInputs.forEach(input => {
    input.addEventListener('input', () => {
      if (Number(input.value) > 100) {
        showAlert("Percent inputs can't be over 100%", "warning")
        input.value = 100;
      }
    });
  });
});