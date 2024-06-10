console.log("Filter logic working");
function toggleSubCategory(subCategory, btn) {
    const cards = document.querySelectorAll(`.space-card[data-sub-category="${subCategory}"]`);
    const isIndividualSeating = document.getElementById('individual-tab').classList.contains('active');
  
    if (isIndividualSeating && (subCategory === 'Workstation' || subCategory === 'Office')) {
      if (btn.classList.contains('btn-secondary')) {
        cards.forEach((card) => (card.style.display = 'none'));
        btn.classList.remove('btn-secondary');
        btn.classList.add('btn-outline-secondary');
      } else {
        cards.forEach((card) => (card.style.display = ''));
        btn.classList.remove('btn-outline-secondary');
        btn.classList.add('btn-secondary');
      }
    } else {
      if (btn.classList.contains('btn-outline-secondary')) {
        cards.forEach((card) => (card.style.display = ''));
        btn.classList.remove('btn-outline-secondary');
        btn.classList.add('btn-secondary');
      } else {
        cards.forEach((card) => (card.style.display = 'none'));
        btn.classList.remove('btn-secondary');
        btn.classList.add('btn-outline-secondary');
      }
    }

    if (btn.classList.contains('btn-outline-secondary')) {
        btn.classList.add('btn-off');
        } else {
        btn.classList.remove('btn-off');
    }

  }
  
  
function toggleDimension(dimension, btn) {
    const cards = document.querySelectorAll(`.space-card[data-dimension="${dimension}"]`);
    if (btn.classList.contains("btn-outline-dark")) {
        cards.forEach((card) => (card.style.display = ""));
        btn.classList.remove("btn-outline-dark");
        btn.classList.add("btn-dark");
    } else {
        cards.forEach((card) => (card.style.display = "none"));
        btn.classList.remove("btn-dark");
        btn.classList.add("btn-outline-dark");
    }
}

function toggleOnByDefault(switchElement) {
    const spaceId = switchElement.getAttribute("data-space-id");
    const projectId = switchElement.getAttribute("data-project-id");
    const scenarioId = switchElement.getAttribute("data-scenario-id");
    const isChecked = switchElement.checked;

    // Use fetch to update the 'onByDefault' value in the database
    fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/toggleOnByDefault`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ onByDefault: isChecked }),
    }).then((response) => {
        if (response.ok) {
            $("#notificationModal").modal("show");
            setTimeout(() => {
                $("#notificationModal").modal("hide");
            }, 1000);
        } else {
            console.error("Failed to update onByDefault status.");
        }
    });
}


// ... [rest of the code]

// Accordion functionality
document.querySelectorAll('.accordion-button').forEach(button => {
    button.addEventListener('click', function(event) {
        const targetId = event.target.getAttribute('data-bs-target');
        const targetElement = document.querySelector(targetId);

        // Check if the accordion item is being shown or hidden
        if (!targetElement.classList.contains('show')) {
            // The item is being shown
            setTimeout(() => {
                const yOffset = -100; // Offset for the navbar, adjust based on your navbar's height
                const y = button.getBoundingClientRect().top + window.pageYOffset + yOffset;

                window.scrollTo({ top: y, behavior: 'smooth' });
            }, 300);  // A delay to ensure the accordion has started its animation
        } else {
            // The item is being hidden
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });
});

  
  