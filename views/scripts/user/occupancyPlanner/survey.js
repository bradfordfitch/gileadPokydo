// const projectId = document.getElementById("data").getAttribute("project-id");
const scenarioId = document.getElementById("data").getAttribute("scenario-id");
const currentSelectedPolicy = document.getElementById("data").getAttribute("current-selected-policy");
let operationInProgress = false;

const pageId = "occupancyPlanner";

document.addEventListener("DOMContentLoaded", () => {
    
    if (currentSelectedPolicy.length > 0) {
        retrieveCalculationMethods();
    }
    
})

document.querySelectorAll(".policies").forEach((policy) => {
    policy.addEventListener("click", () => {
        
        if (currentSelectedPolicy.length === 0) {
            document.querySelectorAll('.calculationHrs').forEach(hrs => {
                hrs.classList.remove("d-none")
            })
        }

        if (policy.classList.contains("btn-outline-dark")) {
            const shorthand = policy.getAttribute("shorthand")
            console.log("Shorthand: ", shorthand)
            savePolicy(shorthand)
            retrieveCalculationMethods();
            turnOffSelected();
            policy.classList.remove("btn-outline-dark")
            policy.classList.add("btn-dark")
            policy.classList.add("selected")
            policy.innerHTML = 'Selected <i class="bi bi-check-circle"></i>'

            console.log("Shorthand: ", shorthand)
            document.getElementById(`card-${shorthand}`).classList.add('selectedCard')
        } else {
            // policy.classList.remove("btn-dark")
            // policy.classList.remove("selectedCard")
            // policy.classList.add("btn-outline-dark")
            // policy.innerHTML = 'Select'
            turnOffSelected();
        }
    })
})

const turnOffSelected = () => {
    const selected = document.querySelector(".selectedCard")

    if (selected) {
        selected.classList.remove("selectedCard")
        
        const button = selected.querySelector('.selected')
        console.log("Found one selected...turning it off")
        
        button.classList.remove("btn-dark")
        button.classList.add("btn-outline-dark")
        button.innerHTML = 'Select'
     
        // const shorthand = button.getAttribute("shorthand")
        // console.log("Shorthand: ", shorthand)
        // document.getElementById(`card-${shorthand}`).classList.remove('selectedCard')
    }
}

const savePolicy = (shorthand) => {
    if (!beginOperation()) {
        // If beginOperation returns false, it means an operation is already in progress.
        return;
    }
    showAlert('Updating', 'primary', true);
    data = {shorthand: shorthand}
    fetch(`/user/scenarios/${scenarioId}/occupancyPlanner`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          // If you're using token-based authentication include the Authorization header
          // 'Authorization': 'Bearer your_token_here',
        },
        body: JSON.stringify(data)
    })
    .then(response => {
        if (!response.ok) {
          throw new Error('Network response was not ok');
        }
        showAlert("Updated", 'success')        
    })
    .catch(error => {
        showAlert(`Error updating`, 'danger');
    })
    .finally(() => {
        endOperation();
    });
}

const retrieveCalculationMethods = () => {
    console.log("retrieving calculation methods")
    const loadingMessage = document.getElementById("loadingMessage")
    loadingMessage.classList.remove("d-none")
    
    fetch(`/user/scenarios/${scenarioId}/occupancyPlanner/retrieveCalculationMethods`, {
        method: 'GET',
        headers: {
            'X-Requested-With': 'XMLHttpRequest'
        }
    })
    .then(response => response.json())
    .then(data => {
        // Second fetch, hoping backend processing has completed
        return fetch(`/user/scenarios/${scenarioId}/occupancyPlanner/retrieveCalculationMethods`, {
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
    .then(calculationMethods => {
        loadingMessage.classList.add("d-none")
        // console.log(calculationMethods)
        displayCalculationMethods(calculationMethods);
        addMethodEventListeners();
    })
}

const addMethodEventListeners = () => {
    if (document.querySelectorAll('.methods').length > 0) {
        console.log("I see methods")

        document.querySelectorAll('.methods').forEach(method => {
            method.addEventListener('click', function(event) {
                
                showSpinner();
                
            });
        });
    }
}

const displayCalculationMethods = (calculationMethods) => {
    console.log("Calculation methods: ", calculationMethods)
    const { viableMethods } = calculationMethods

    document.querySelectorAll('.calculationMethodHeaders').forEach(header => {
        if (header.classList.contains("d-none")) {
            header.classList.remove("d-none")
        }
    })

    document.getElementById("recommendedMethods").innerHTML=''
    document.getElementById("notRecommendedMethods").innerHTML=''

    // document.getElementById("recommendedOptionsBadge").classList.add("d-none")
    document.getElementById("otherOptionsBadge").classList.add("d-none")

    if (viableMethods.recommended) {
        document.getElementById("recommendedOptionsBadge").classList.remove("d-none")

        console.log("Here are recommended: ")
        viableMethods.recommended.forEach(method => {
            createCalculationMethodCard(method, true);
        })
    }

    if (viableMethods.notRecommended && viableMethods.notRecommended.length > 0) {
        document.getElementById("otherOptionsBadge").classList.remove("d-none")
     
        console.log("Here are not recommended: ")
        viableMethods.notRecommended.forEach(method => {
            createCalculationMethodCard(method, false);
        })
    }
}

const createCalculationMethodCard = (method, isRecommended) => {
    const {shortName, sharing, description, needsMoreData, dataRequirements, pros, cons, url } = method;

    const card = document.createElement('div')
    card.className = 'col-12 mb-3'

    let actionButtonHtml;

    if (shortName === '100% Assigned') {
        actionButtonHtml = `
            <form action="${url}" method="POST">
                <button type="submit" class="btn methods btn-outline-dark">Select</button>
            </form>
        `;
    } else {
        actionButtonHtml = `
            <a class="button btn methods btn-outline-dark" href="${url}" class="btn policies">Select</a>
        `;
    }

    card.innerHTML = `
        <div class="card">
            <div class="card-body">
                <h4 class="card-title"><u>${shortName}</u></h4>
                <p class="card-text">${description}</p>
                <hr>
                <div class="row">
                    <div class="col-12 col-xxl-4 dataRequirements d-none">
                    </div>
                    <div class="col-6 col-xxl-4">
                        <h6>Pros</h6>
                        <ul class="pros">
                        </ul>
                    </div>
                    <div class="col-6 col-xxl-4">
                        <h6>Cons</h6>
                        <ul class="cons">
                        </ul>
                    </div>
                </div>
                ${actionButtonHtml}
            </div>
        </div>
    `;

    const prosSection = card.querySelector('.pros')
    pros.forEach(pro => {
        const bullet = document.createElement('li')
        bullet.innerText = `${pro}`
        prosSection.appendChild(bullet)
    })

    const consSection = card.querySelector('.cons')
    cons.forEach(con => {
        const bullet = document.createElement('li')
        bullet.innerText = `${con}`
        consSection.appendChild(bullet)
    })

    if (needsMoreData === true) {
        const dataRequirementsSection = card.querySelector(".dataRequirements")
        dataRequirementsSection.classList.remove("d-none");
        
        dataRequirementsSection.innerHTML = `
        <h6>Data Requirements</h6>
        <p>${dataRequirements}</p>

        <hr class="d-xxl-none">
        
        `
    }

    if (isRecommended === true) {
        document.getElementById("recommendedMethods").appendChild(card)
    } else {
        document.getElementById("notRecommendedMethods").appendChild(card)
    }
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