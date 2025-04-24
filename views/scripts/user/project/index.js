const shareProjectModal = document.getElementById("shareProjectModal");
const myShareProjectModal = new bootstrap.Modal(shareProjectModal);
let projectId;

function getCurrentSection() {
    const path = window.location.pathname;
    
    if (path.includes('/user/projects/construction')) {
      return 'construction';
    } else if (path.includes('/user/projects/completed')) {
      return 'completed';
    } else if (path.includes('/user/projects')) {
      return 'planning';
    }
    
    // Default case if none of the paths match
    return null;
}
  
// Usage example
const currentSection = getCurrentSection();


document.addEventListener("DOMContentLoaded", () => {
    // Sharing Projects between users:
    document.querySelectorAll(".shareProject").forEach(project => {
        project.addEventListener("click", async () => {
            const projectId = project.getAttribute("project-id");
            shareProjectModal.setAttribute("project-id", projectId);

            // Set form action
            const form = shareProjectModal.querySelector("#shareProjectForm");
            form.setAttribute("action", `/user/projects/${projectId}/updateProjectAccess?_method=PUT`);

            // Clear the modal body
            const modalBody = shareProjectModal.querySelector(".modal-body");
            modalBody.innerHTML = "";

            try {
                // Fetch user details
                const response = await fetch(`/user/projects/${projectId}/getUserDetails`);
                const data = await response.json();
                
                // Create checkboxes for users associated with the project
                data.usersAssociatedWithProject.forEach(user => {
                    const disabled = user.owner ? 'disabled' : '';
                    const checked = 'checked';
                    modalBody.innerHTML += `
                        <div class="form-check">
                            <input class="form-check-input" type="checkbox" name="userIds[]" value="${user._id}" id="user-${user._id}" ${checked} ${disabled}>
                            <label class="form-check-label" for="user-${user._id}">
                                ${user.fullName} (${user.email})
                            </label>
                        </div>
                    `;
                });

                // Create checkboxes for users not associated with the project
                data.usersNotAssociatedWithProject.forEach(user => {
                    const disabled = user.owner ? 'disabled' : '';
                    modalBody.innerHTML += `
                        <div class="form-check">
                            <input class="form-check-input" type="checkbox" name="userIds[]" value="${user._id}" id="user-${user._id}" ${disabled}>
                            <label class="form-check-label" for="user-${user._id}">
                                ${user.fullName} (${user.email})
                            </label>
                        </div>
                    `;
                });

                myShareProjectModal.show();
            } catch (error) {
                console.error("An error occurred while fetching user details:", error);
            }
        });
    });

    // Change phase of the project:
    document.querySelectorAll(".phaseButton").forEach(button => {
        button.addEventListener("click", async () => {
            const projectId = button.getAttribute("projectId");
            const phase = button.getAttribute("value");

            if (phase === currentSection) {
                showAlert("Project is already in this phase", 'warning');
                return;
            }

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
                const projectCard = document.querySelector(`.projects[projectId="${projectId}"]`);
                projectCard.classList.add("d-none");
            })
            .catch(error => {
                showAlert("Couldn't update project", 'danger')   
            });
        })
    });
})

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

// Search project 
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
            .then((projects) => {
                console.log("Search Results:", projects);
                resultsContainer.innerHTML = "";
                if (projects.length === 0) {
                    resultsContainer.innerHTML = '<div style="padding: 10px;">No results</div>';
                } else {
                    projects.forEach((project) => {
                        const resultDiv = document.createElement("div");
                        resultDiv.style.padding = "10px";
                        resultDiv.style.cursor = "pointer";
                        resultDiv.style.borderBottom = "1px solid #eee"; // Divider
                        
                        // Display project name and category (if available)
                        let displayText = project.name;
                        if (project.category) {
                            displayText += ` (${project.category})`;
                        }
                        
                        resultDiv.innerHTML = `
                            <span style="float: left;">${displayText}</span>
                            <div style="clear: both;"></div>
                        `;
                        resultDiv.addEventListener("click", () => {
                            window.location.href = `/user/projects/${project._id}`;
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



document.getElementById('helpButton').addEventListener('click', function() {
    let videoContainer = document.getElementById('videoContainer');
    
    // Toggle video display logic
    if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
      const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/Hl8BUCODBQ8?si=kyvQCA2X7lrz9fSi"   title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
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

// Project Category Stuff
const projectCategoryModal = document.getElementById("projectCategoryModal");
const myProjectCategoryModal = new bootstrap.Modal(projectCategoryModal);
let currentUpdateFunction = null; // Store the current update function

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".projectCategory").forEach(cat => {
        cat.addEventListener("click", () => {
            const projectId = cat.getAttribute("project-id");
            console.log(projectId)
            const confirmCategoryButton = document.getElementById("confirmCategoryButton");

            // Remove the previously assigned event listener if there is one
            if (currentUpdateFunction) {
                confirmCategoryButton.removeEventListener("click", currentUpdateFunction);
            }

            // Create a new update function and assign it
            currentUpdateFunction = () => updateProjectCategory(projectId);
            confirmCategoryButton.addEventListener("click", currentUpdateFunction);

            myProjectCategoryModal.show();
        });
    });

    // Get references to the input field and button
    const categoryField = document.getElementById('categoryField');
    const confirmCategoryButton = document.getElementById('confirmCategoryButton');
    
    // Add an event listener for input changes
    categoryField.addEventListener('input', function() {
        // Check if the input has a value (is not empty)
        if (categoryField.value.trim() !== '') {
        // Enable the button
        confirmCategoryButton.disabled = false;
        } else {
        // Disable the button if the input is empty
        confirmCategoryButton.disabled = true;
        }
    });
    
    // Also handle the case when the user selects from the datalist
    categoryField.addEventListener('change', function() {
        if (categoryField.value.trim() !== '') {
        confirmCategoryButton.disabled = false;
        } else {
        confirmCategoryButton.disabled = true;
        }
    });
});

const updateProjectCategory = async (projectId) => {
    console.log(projectId);
    myProjectCategoryModal.hide();
    const newCategoryInput = document.getElementById("categoryField");

    const url = `/user/projects/${projectId}/updateProjectCategory`;
    
    try {
        const response = await fetch(url, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify({ projectCategory: newCategoryInput.value })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || 'Error updating project category');
        }
        
        const data = await response.json();
        console.log("Project Category Updated");
        showAlert('Project Category Updated', 'success');

        const projectCategory = document.querySelector(`.projectCategory[project-id="${projectId}"]`);
        projectCategory.innerText = newCategoryInput.value;
    } catch (error) {
        console.error("Error:", error);
        showAlert(`Error updating project category: ${error.message}`, 'danger');
    }
};