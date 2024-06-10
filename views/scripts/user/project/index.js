const shareProjectModal = document.getElementById("shareProjectModal");
const myShareProjectModal = new bootstrap.Modal(shareProjectModal);

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("shareProjectForm");
    const emailInput = document.getElementById("email");  
    let formUrl;

    document.querySelectorAll(".shareProject").forEach(project => {
        project.addEventListener("click", () => {
            const projectId = project.getAttribute("project-id")
            console.log("Length of emailInput: ", emailInput.value.length)
            if (emailInput.value.length > 0) {
                formUrl = `/user/projects/${projectId}/inviteUser/${emailInput.value}?_method=PUT`
                form.setAttribute("action", formUrl);
            }
            
            myShareProjectModal.show();

            document.getElementById("email").addEventListener("input", (event) => {
                let emailAddress = event.target.value;
                formUrl = `/user/projects/${projectId}/inviteUser/${emailAddress}?_method=PUT`;
                console.log(formUrl);
                form.setAttribute("action", formUrl);
            })
            
        });
    })
})


document.addEventListener("DOMContentLoaded", () => {
    const filterButtonPlanning = document.getElementById("filterButtonPlanning");
    const filterButtonConstruction = document.getElementById("filterButtonConstruction");
    const filterButtonCompleted = document.getElementById("filterButtonCompleted");

    filterButtonPlanning.addEventListener("click", () => {        
        const filterStatus = filterButtonPlanning.getAttribute("filterStatus")
        toggleButton(filterButtonPlanning, filterStatus);
        filterStuff();
    })

    filterButtonConstruction.addEventListener("click", () => {        
        const filterStatus = filterButtonConstruction.getAttribute("filterStatus")
        toggleButton(filterButtonConstruction, filterStatus);
        filterStuff();
    })

    filterButtonCompleted.addEventListener("click", () => {        
        const filterStatus = filterButtonCompleted.getAttribute("filterStatus")
        toggleButton(filterButtonCompleted, filterStatus);
        filterStuff();
    })

    // Phase Dropdown on each project card:
    document.querySelectorAll(".phaseButton").forEach(button => {
        button.addEventListener("click", async () => {
            const projectId = button.getAttribute("projectId");
            const phase = button.getAttribute("value");

            const url = `/user/projects/${projectId}/updateStatus`;

            fetch(url, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify({ phase }), // Updated to match the Content-Type
            })
            .then(response => {
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                console.log("Phase Updated Successfully");
                showAlert("Success: Project Phase Updated", 'success')   
                return response.json();
            })
            .then(data => {
                const buttons = document.querySelectorAll('.phaseButtonTop');
                const targetButton = Array.from(buttons).find(button => button.getAttribute('projectId') === projectId);
                targetButton.innerText = phase.charAt(0).toUpperCase() + phase.slice(1);

                const projects = document.querySelectorAll('.projects');
                const affectedProject = Array.from(projects).find(project => project.getAttribute('projectId') === projectId);
                affectedProject.setAttribute("projectPhase", phase)

                filterStuff();
            })
            .catch(error => {
                showAlert("Failure: Project Phase Not Updated", 'danger')   
            });
        })
    });
})


const toggleButton = (button, filterStatus) => {
    console.log(filterStatus);
    if (filterStatus === 'true') {
        button.classList.remove("btn-secondary")
        button.classList.add("btn-outline-secondary")
        button.setAttribute("filterStatus", "false");
    } else {
        button.classList.remove("btn-outline-secondary")
        button.classList.add("btn-secondary")
        button.setAttribute("filterStatus", "true");
    }
}

const filterStuff = () => {
    const filterButtonPlanning = document.getElementById("filterButtonPlanning");
    const includePlanning = filterButtonPlanning.getAttribute("filterStatus") === 'true'

    const filterButtonConstruction = document.getElementById("filterButtonConstruction");
    const includeConstruction = filterButtonConstruction.getAttribute("filterStatus") === 'true'

    const filterButtonCompleted = document.getElementById("filterButtonCompleted");
    const includeCompleted = filterButtonCompleted.getAttribute("filterStatus") === 'true'

    console.log("includePlanning", includePlanning)
    console.log("includeConstruction", includeConstruction)
    console.log("includeCompleted", includeCompleted)

    document.querySelectorAll(".projects").forEach(project => {
        const phase = project.getAttribute('projectPhase');
        console.log("Phase: ", phase)

        if (phase === 'planning') {
            if (includePlanning === true) {
                project.classList.remove("d-none")
            } else {
                project.classList.add("d-none");
            }
        } else if (phase === 'construction') {
            if (includeConstruction === true) {
                project.classList.remove("d-none")
            } else {
                project.classList.add("d-none");
            }
        } else if (phase === 'completed') {
            if (includeCompleted === true) {
                project.classList.remove("d-none")
            } else {
                project.classList.add("d-none");
            }
        }
    })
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

document.addEventListener("DOMContentLoaded", function () {
    const searchInput = document.getElementById("searchForProject");
    const resultsContainer = document.createElement("div");

    // Positioning changes
    resultsContainer.style.top = `${searchInput.offsetTop + searchInput.offsetHeight}px`;
    resultsContainer.style.left = `${searchInput.offsetLeft}px`;
    resultsContainer.style.width = `${searchInput.offsetWidth}px`; // Set width to match the input

    resultsContainer.id = "searchResults";
    resultsContainer.style.position = "absolute";
    resultsContainer.style.backgroundColor = "white";
    resultsContainer.style.maxHeight = "200px";
    resultsContainer.style.overflowY = "auto";
    resultsContainer.style.border = "1px solid #ccc";
    resultsContainer.style.display = "none";
    resultsContainer.style.zIndex = "1000"; // Ensure it's on top of other elements
    searchInput.parentNode.insertBefore(resultsContainer, searchInput.nextSibling);

    searchInput.addEventListener("input", function (e) {
        const searchTerm = e.target.value;
        if (searchTerm.length < 3) {
            resultsContainer.style.display = "none";
            return;
        }
        fetch(`/searchProjects?term=${searchTerm}`)
            .then((response) => response.json())
            .then((spaces) => {
                resultsContainer.innerHTML = "";
                if (spaces.length === 0) {
                    resultsContainer.innerHTML = '<div style="padding: 10px;">No results</div>';
                } else {
                    spaces.forEach((space) => {
                        const resultDiv = document.createElement("div");
                        resultDiv.style.padding = "10px";
                        resultDiv.style.cursor = "pointer";
                        resultDiv.style.borderBottom = "1px solid #eee"; // Divider
                        resultDiv.innerHTML = `
                            <span style="float: left;">${space.name}</span>
                            <div style="clear: both;"></div>
                        `;
                        resultDiv.addEventListener("click", () => {
                            
                            window.location.href = `/user/projects/${space._id}`;
                        });
                        
                        resultsContainer.appendChild(resultDiv);
                    });
                }
                resultsContainer.style.display = "block";
            });
    });

    document.addEventListener("click", function (e) {
        if (!searchInput.contains(e.target) && !resultsContainer.contains(e.target)) {
            resultsContainer.style.display = "none";
        }
    });

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
            resultsContainer.style.display = "none";
        }
    });

    window.addEventListener("resize", function() {
        resultsContainer.style.top = `${searchInput.getBoundingClientRect().bottom}px`;
        resultsContainer.style.left = `${searchInput.getBoundingClientRect().left}px`;
    });
    
});
