console.log("Filter logic working");
function toggleSubCategory(subCategory, btn) {
    event.preventDefault();
    let cards;
    if (subCategory === "No Subcategory") {
        // Filter for spaces with no subcategory or an empty subcategory string
        cards = document.querySelectorAll(`.space-card:not([data-sub-category]), .space-card[data-sub-category=""]`);
    } else {
        // Filter for spaces with the specified subcategory
        cards = document.querySelectorAll(`.space-card[data-sub-category="${subCategory}"]`);
    }

    if (btn.classList.contains("btn-outline-secondary")) {
        cards.forEach((card) => (card.style.display = ""));
        btn.classList.remove("btn-outline-secondary");
        btn.classList.add("btn-secondary");
    } else {
        cards.forEach((card) => (card.style.display = "none"));
        btn.classList.remove("btn-secondary");
        btn.classList.add("btn-outline-secondary");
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

// Toggle On By Default Start

function toggleOnByDefault(switchElement) {
    console.log("HIT TOGGLE ON BY DEFAULT");
    const spaceId = switchElement.getAttribute("data-space-id");
    const projectId = switchElement.getAttribute("data-project-id");
    const scenarioId = switchElement.getAttribute("data-scenario-id");
    const isChecked = switchElement.checked;
    console.log(isChecked)

    // Use fetch to update the 'onByDefault' value in the database
    fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/toggleOnByDefault`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ onByDefault: isChecked }),
    })
    .then(response => {
        if (response.ok) {
            // Adjust the card appearance based on the updated onByDefault status
            const cardElement = document.getElementById(`space-card-${spaceId}`);
            if (cardElement) {
                const cardHeader = cardElement.querySelector('.card-header');
                const cardBody = cardElement.querySelector('.card-body');

                if (isChecked) {
                    // Remove 'greyOut' class if onByDefault is true
                    if (cardHeader) {
                        cardHeader.classList.remove('greyOut');
                    }
                    if (cardBody) {
                        cardBody.classList.remove('greyOut');
                    }
                } else {
                    // Add 'greyOut' class if onByDefault is false
                    if (cardHeader) {
                        cardHeader.classList.add('greyOut');
                    }
                    if (cardBody) {
                        cardBody.classList.add('greyOut');
                    }
                }
            }
            // Call updatePageAfterToggle to refresh the page with updated data
            updatePageAfterToggle();
        } else {
            console.error('Error updating onByDefault status:', response);
        }
    })
    .catch(error => {
        console.error('Fetch error:', error);
    });
}

function updatePageAfterToggle() {
    fetch(`/user/assumptions/${scenarioId}/ajax`)
        .then(response => response.json())
        .then(data => {
            // Use the data to update the page
            updateSpacesList(data.spaces);

            // Update meeting rooms and open collaboration composition tables
            updateCompositionTables(data.spaces);
        })
        .catch(error => console.error('Error fetching updated data:', error));
}

function updateSpacesList(spaces) {
    spaces.sort((a, b) => b.onByDefault - a.onByDefault);
}

function updateCompositionTables(spaces) {
    const meetingRooms = spaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Enclosed' && space.onByDefault === true);
    const openCollaborations = spaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Open' && space.onByDefault === true);

    let missingMeetingRoomData = false;
    for(let i = 0; i < meetingRooms.length; i++) {
        if ((meetingRooms[i].primaryAllocation && meetingRooms[i].primaryAllocation.allocationType === 'Composition') || (meetingRooms[i].alternativeAllocation && meetingRooms[i].alternativeAllocation.allocationType === 'Composition')) {
        missingMeetingRoomData = true 
        }
    }

    let missingOpenCollabData = false;

    for(let i = 0; i < openCollaborations.length; i++) {
        if ((openCollaborations[i].primaryAllocation && openCollaborations[i].primaryAllocation.allocationType === 'Composition') || (openCollaborations[i].alternativeAllocation && openCollaborations[i].alternativeAllocation.allocationType === 'Composition')) {
        missingMeetingRoomData = true 
        }
    }

    
    updateMeetingRoomsTable(meetingRooms, missingMeetingRoomData);
    updateOpenCollaborationTable(openCollaborations, missingOpenCollabData);
}

function updateMeetingRoomsTable(meetingRooms, missingMeetingRoomData) {
    console.log("HIT UPDATE MEETING ROOM TABLE")
    const meetingRoomsTableBody = document.getElementById('meetingRoomsTableBody');
    meetingRoomsTableBody.innerHTML = '';

    const shareRow = meetingRoomsTableBody.insertRow();
    const shareHeaderCell = shareRow.insertCell(0);
    shareHeaderCell.classList.add('col-xl-3', 'col-lg-4', 'col-md-6');
    shareHeaderCell.textContent = '% Share of Meeting Room Seats';

    meetingRooms.forEach((room, i) => {
        const cell = shareRow.insertCell(i + 1);
        cell.classList.add('table-active', 'pb-1', 'leftRightBorder');

        if (missingMeetingRoomData === true) {
            composition = Math.round(100 / meetingRooms.length)
            const inputGroup = createInputGroup(room, composition);
            const paragraph = createParagraph(room, composition);
            cell.appendChild(inputGroup);
            cell.appendChild(paragraph);
        } else {
            let hasComposition = (room.primaryAllocation && room.primaryAllocation.allocationType === 'Composition') || (room.alternativeAllocation && room.alternativeAllocation.allocationType === 'Composition')
            let composition = 0
            let whichAllocation = 'primaryAllocation'
            if (hasComposition) {
                if (room.primaryAllocation.allocationType === 'Composition') {
                    composition = room.primaryAllocation.x 
                } else {
                    composition = room.alternativeAllocation.x
                    whichAllocation = 'alternativeAllocation'
                } 
            } 

            const inputGroup = createInputGroup(room, composition);
            const paragraph = createParagraph(room, composition);
            cell.appendChild(inputGroup);
            cell.appendChild(paragraph);
        }
        
        
    });

    // Update the headers for the meeting rooms
    function updateMeetingRoomHeaders() {
        // Get the thead element
        const thead = document.getElementById('meetingRoomHeaders');
      
        // Clear the existing content
        thead.innerHTML = '';
      
        // Create the first row
        const row1 = document.createElement('tr');
        const th1 = document.createElement('th');
        th1.setAttribute('scope', 'col');
        row1.appendChild(th1);
      
        const th2 = document.createElement('th');
        th2.setAttribute('scope', 'col');
        th2.setAttribute('colspan', meetingRooms.length);
        th2.className = 'mb-0 pb-0 lead fs-6 text-center';
        th2.innerHTML = 'Showing all meeting rooms that are currently turned on in your <u>space library</u>.';
        row1.appendChild(th2);
        thead.appendChild(row1);
      
        // Create the second row
        const row2 = document.createElement('tr');
        const th3 = document.createElement('th');
        th3.className = 'py-0';
        th3.setAttribute('scope', 'col');
        row2.appendChild(th3);
      
        let missingMeetingRoomData = false;
        meetingRooms.forEach(room => {
          if ((room.primaryAllocation && room.primaryAllocation.allocationType === 'Composition') ||
              (room.alternativeAllocation && room.alternativeAllocation.allocationType === 'Composition')) {
            missingMeetingRoomData = true;
          }
      
          const th = document.createElement('th');
          th.id = 'bottomBorder';
          th.className = 'py-0 text-center';
          th.setAttribute('scope', 'col');
          th.innerHTML = `${room.fullName} <div id="p" class="lead">(${room.seats} seats per room)</div>`;
          row2.appendChild(th);
        });
      
        thead.appendChild(row2);
      }
      
      // Call the function to update the headers
      updateMeetingRoomHeaders();
}

function updateOpenCollaborationTable(openCollaborations, missingOpenCollabData) {
    const openCollabTableBody = document.getElementById('openCollabTableBody');
    openCollabTableBody.innerHTML = '';

    const shareRow = openCollabTableBody.insertRow();
    const shareHeaderCell = shareRow.insertCell(0);
    shareHeaderCell.classList.add('col-xl-3', 'col-lg-4', 'col-md-6');
    shareHeaderCell.textContent = '% Share of Open Collaboration Seats';

    openCollaborations.forEach((room, i) => {
        const cell = shareRow.insertCell(i + 1);
        cell.classList.add('table-active', 'pb-1', 'leftRightBorder');

        if (missingOpenCollabData === true) {
            composition = Math.round(100 / openCollaborations.length)
            const inputGroup = createInputGroup(room, composition);
            const paragraph = createParagraph(room, composition);
            cell.appendChild(inputGroup);
            cell.appendChild(paragraph);
        } else {
            let hasComposition = (room.primaryAllocation && room.primaryAllocation.allocationType === 'Composition') || (room.alternativeAllocation && room.alternativeAllocation.allocationType === 'Composition')
            let composition = 0
            let whichAllocation = 'primaryAllocation'
            if (hasComposition) {
                if (room.primaryAllocation.allocationType === 'Composition') {
                    composition = room.primaryAllocation.x 
                } else {
                    composition = room.alternativeAllocation.x
                    whichAllocation = 'alternativeAllocation'
                } 
            } 

            const inputGroup = createInputGroup(room, composition);
            const paragraph = createParagraph(room, composition);
            cell.appendChild(inputGroup);
            cell.appendChild(paragraph);
        }
        
        
    });

    // Update the headers for the meeting rooms
    function updateOpenCollabHeaders() {
        // Get the thead element
        const thead = document.getElementById('openCollabHeaders');
      
        // Clear the existing content
        thead.innerHTML = '';
      
        // Create the first row
        const row1 = document.createElement('tr');
        const th1 = document.createElement('th');
        th1.setAttribute('scope', 'col');
        row1.appendChild(th1);
      
        const th2 = document.createElement('th');
        th2.setAttribute('scope', 'col');
        th2.setAttribute('colspan', openCollaborations.length);
        th2.className = 'mb-0 pb-0 lead fs-6 text-center';
        th2.innerHTML = 'Showing all open collaboration spaces that are currently turned on in your <u>space library</u>.';
        row1.appendChild(th2);
        thead.appendChild(row1);
      
        // Create the second row
        const row2 = document.createElement('tr');
        const th3 = document.createElement('th');
        th3.className = 'py-0';
        th3.setAttribute('scope', 'col');
        row2.appendChild(th3);
      
        let missingOpenCollabData = false;
        openCollaborations.forEach(room => {
          if ((room.primaryAllocation && room.primaryAllocation.allocationType === 'Composition') ||
              (room.alternativeAllocation && room.alternativeAllocation.allocationType === 'Composition')) {
            missingMeetingRoomData = true;
          }
      
          const th = document.createElement('th');
          th.id = 'bottomBorder';
          th.className = 'py-0 text-center';
          th.setAttribute('scope', 'col');
          th.innerHTML = `${room.fullName} <div id="p" class="lead">(${room.seats} seats per space)</div>`;
          row2.appendChild(th);
        });
      
        thead.appendChild(row2);
      }
      
      // Call the function to update the headers
      updateOpenCollabHeaders();
}

function createInputGroup(room, composition) {
    const inputGroup = document.createElement('div');
    inputGroup.classList.add('input-group');

    const input = document.createElement('input');
    input.type = 'number';
    input.name = `spaces[${room._id}][x]`; // Adjust based on your allocation logic
    input.value = composition;
    input.classList.add('form-control', 'text-end');
    inputGroup.appendChild(input);

    const inputGroupText = document.createElement('span');
    inputGroupText.classList.add('input-group-text');
    inputGroupText.textContent = '%';
    inputGroup.appendChild(inputGroupText);

    return inputGroup;
}

function createParagraph(room, composition) {
    const paragraph = document.createElement('p');
    paragraph.classList.add('my-0', 'text-center', 'halfP');
    paragraph.innerHTML = `${composition}% of <u>meeting room seats</u> will be a ${room.fullName}`;
    return paragraph;
}






// .then((response) => {
//     if (response.ok) {
//         $("#notificationModal").modal("show");
//         setTimeout(() => {
//             $("#notificationModal").modal("hide");
//         }, 1000);
//     } else {
//         console.error("Failed to update onByDefault status.");
//     }
// });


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

function filterOnByDefault(isChecked) {
    const cards = document.querySelectorAll('.space-card');
  
    cards.forEach(card => {
      // Find the checkbox, or return null if not found
      const checkbox = card.querySelector('[type="checkbox"]');

      // If the checkbox is not present, we assume the space is 'protected' and should always be shown
      if (!checkbox) {
        card.style.display = '';
        return;
      }

      const onByDefault = checkbox.checked;
      if (isChecked && !onByDefault) {
        card.style.display = 'none';
      } else {
        card.style.display = '';
      }
    });
}

  