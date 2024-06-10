function toggleOnByDefault(spaceId) {
    if (!beginOperation()) {
      // If beginOperation returns false, it means an operation is already in progress.
      return;
    }
    console.log("Hit remove space from scenario **********");
    let collaborationAllocation = '';
    fetch(`/api/projects/${projectId}/scenarios/${scenarioId}/spaces/${spaceId}/removeSpaceFromScenario`, {
        method: 'PUT'
    })
    .then(response => {
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
      return response.json();
    })
    .then(data => {
        showAlert('Scenario assumption updated successfully', 'success');
        console.log("First get")
        // Initial fetch to potentially allow backend processes to complete
        const urlGet = `/api/user/projects/${projectId}/scenarios/${scenarioId}/area`;
        return fetch(urlGet, {
            method: 'GET',
            headers: {
                'X-Requested-With': 'XMLHttpRequest' // Ensure AJAX request for proper handling on server-side
            }
        });
    })
    .then(response => response.json()) // Assuming this fetch is successful but might not get the latest
    .then(data => {
        // Optional: process or log the first GET request data
        console.log("Second get")
        // Second fetch, hoping backend processing has completed
        return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/area`, {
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
    .then(areaData => {

      console.log("AREA DATA RECEIVED", areaData);
      document.getElementById('actualAreaDisplay').textContent = `${Math.round(areaData.dynamicArea).toLocaleString("en-US")} ${areaData.unitOfMeasurement === "Square Feet" ? 'RSF' : 'RSqM'}`;
      document.getElementById('projectedHeadcountDisplay').textContent = `${areaData.dynamicHeadcount} people | ${areaData.totalSeats} Seats`;
      
      collaborationAllocation = areaData.collaborationAllocation;

      if (collaborationAllocation === "Target Collaboration Ratio") {
      
        // Recreate Tables
        updateMeetingRoomsTable(areaData.meetingRooms)
        updateOpenCollabTable(areaData.openCollab)

        // Add the event listeners back to new table
        updateInputEventListeners();
      }
    })
    .then(data => {
      console.log("Getting Space Info")
      
      return fetch(`/api/user/projects/${projectId}/scenarios/${scenarioId}/categorySpaces/${spaceId}`, {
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
    .then(categorySpaces => {
      console.log("Category Spaces Data:")
      console.log(categorySpaces)
      
      const space = categorySpaces.space
      const spaces = categorySpaces.spaces    
      
      // Update Category Total for Card
      let categoryTotalId = `categoryTotal-${space.category.replace(/\s+/g, '-')}`;
      let categoryTotalElement = document.getElementById(categoryTotalId);
      if (categoryTotalElement) {
        categoryTotalElement.innerText = categorySpaces.categoryTotal.toLocaleString("en-us");
      }

      if (space.onByDefault === true) {
        
        // Find the list group for said category
        let olId = `list-group-${space.category.replace(/\s+/g, '-')}`;
        let olElement = document.getElementById(olId);

        // If category card doesn't exist, then this olElement won't exist
        if (olElement) {
          console.log("Found category card. Emptying it so we can update")
          olElement.innerHTML = '';
        } else {
          console.log("Need to create a category card")
          // Remove accordion section for this category from turnedOffSpaces
          const turnedOffAccordion = document.getElementById(`turnedOffAccordion-${categorySpaces.category.replace(/\s+/g, '-')}`)
          turnedOffAccordion.remove();

          let newCategoryCard = document.createElement('div');
          newCategoryCard.className = 'col-md-6 col-12';
          newCategoryCard.id = `parentCategoryCard-${categorySpaces.category.replace(/\s+/g, '-')}`
          newCategoryCard.innerHTML = `
            <div class="card mb-4" id="card-${categorySpaces.category.replace(/\s+/g, '-')}">
              <div class="card-header color-cycle-header">
                <div class="row">
                  <div class="col-10">
                    <span class="h4 m-0 p-0">${categorySpaces.category} </span> <span id="categoryTotal-${categorySpaces.category.replace(/\s+/g, '-')}">${categorySpaces.categoryTotal.toLocaleString("en-us")}</span> ${space.size.unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"} 
                  </div>
                  <div class="col-2 d-flex justify-content-end">
                  </div>
                </div>
              </div>  
              <ol class="list-group" id="list-group-${categorySpaces.category.replace(/\s+/g, '-')}" style="overflow-y: auto; min-height: 350px; max-height: 350px">
                
              </ol>
              
              <a 
              data-bs-toggle="collapse"
              href="#collapse-${categorySpaces.category.replace(/\s+/g, '-')}" 
              role="button" 
              aria-expanded="false" 
              data-category-id="${categorySpaces.category.replace(/\s+/g, '-')}"
              class="card-footer custom-link color-cycle-footer text-center text-body-secondary show-off-spaces-link">
              <span class="">Show turned off spaces</span> 
              </a>
              
              <div class="collapse" id="collapse-${categorySpaces.category.replace(/\s+/g, '-')}">
                  <ol class="list-group" id="turnedOffSpaces-${categorySpaces.category.replace(/\s+/g, '-')}" style="overflow-y: auto; min-height: 200px; max-height: 200px">
                    
                  </ol>
              </div>

            </div>
            `;

          categoryRow.appendChild(newCategoryCard);
          olElement = document.getElementById(olId);

          const turnedOffSpaceCollapse = document.getElementById(`turnedOffSpaces-${categorySpaces.category.replace(/\s+/g, '-')}`)
          
          if (categorySpaces.turnedOffSpaces.length > 0) {
            categorySpaces.turnedOffSpaces.forEach(space => {
              const newTurnedOffSpace = document.createElement('li');
              newTurnedOffSpace.classList = "list-group-item"
              newTurnedOffSpace.id = `space-${space.id}`;
              newTurnedOffSpace.innerHTML = `
                <div class="ms-2">
                  <div class="row">
                    <div class="col-10">
                      <a class="h6 fw-bold" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space.id}">${space.name}</a>
                      <span>${space.size && space.size.size ? space.size.size.toLocaleString("en-US") : "N/A"} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? "| " + space.seats + " seats" : ''}</span>
                      <div class="mt-0 mb-1">
                        ${space.subcategory ? `
                          <span class="badge text-bg-light">${space.subcategory.length > 0 ? space.subcategory : ''}</span>
                        ` : ''}
                        ${space.style ? `
                          <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                        ` : ''}
                        ${space.size.dimension ? `
                          <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>  
                        ` : ''}
                      </div>
                    </div>
                    <div class="col-2 d-flex justify-content-end align-items-center">
                      <i class="fa-solid fa-circle-plus removeSpace" data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title="Add space to scenario" data-space-id="${space.id}"></i>
                    </div>
                  </div>
                </div>
              `;             
              turnedOffSpaceCollapse.appendChild(newTurnedOffSpace)
            })
          }

          
          turnedOffCategories.remove();
          categoryRow.appendChild(turnedOffCategories)
        }

        if (spaces.noSubcategory) {
          console.log("Iterating through spaces with noSubcategory")
          const noSubcategory = spaces.noSubcategory
          noSubcategory.forEach(space => {
            console.log(space)
            // const spaceDetailsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space._id}`;
            const spaceElementId = `space-${space._id}`
            let spaceElement = document.getElementById(spaceElementId);
            if (spaceElement) {
              spaceElement.parentNode.removeChild(spaceElement);
            }
            
            let newSpaceElement = document.createElement('li');
            newSpaceElement.className = 'list-group-item justify-content-between align-items-start';
            newSpaceElement.id = spaceElementId;
            newSpaceElement.innerHTML = `
                <div class="ms-2 me-auto">
                <div class="row d-flex">
                  <div class="col-9">
                    <div class="row">
                      <div class="col-12">
                        <p id="pointNineRem" class="mb-0"><span class="h6 fw-bold">${space.name}</span> ${space.size.size.toLocaleString("en-US")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? `| ${space.seats} seats` : ''}</p>
                        ${space.style && space.size.dimension ? `
                          <div class="additional-info mt-0 mb-1">
                            <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                            <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>
                          </div>
                        ` : space.style ? `
                          <div class="additional-info mt-0 mb-1">
                            <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                          </div>
                        ` : space.size.dimension ? `
                          <div class="additional-info mt-0 mb-1">
                            <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>
                          </div>
                        ` : ''}
                        ${space.category === "Collaboration" && categorySpaces.collaborationAllocation === "Target Collaboration Ratio" ? space.composition != null ? `
                          ${space.composition}% of <u>${space.subcategory} seats</u> will be a${['a', 'e', 'i', 'o', 'u'].includes(space.name[0].toLowerCase()) ? 'n' : ''} ${space.name}
                        ` : `
                          <span class='btn btn-danger btn-sm m-0 p-1'>Missing Composition Info</span>
                        ` : space.usePrimary ? `
                          <span class="allocationDescription">${space.primaryAllocationDescription}</span>
                        ` : `
                          <span class="allocationDescription">${space.alternativeAllocationDescription}</span>
                        `}
                      </div>  
                      <div class="col-12">
                        <!-- Additional Info (hidden initially) -->
                        <div class="additional-info">
                          <div class="row">
                            ${space.usePrimary ? space.alternativeAllocation && space.alternativeAllocation.x > 0 && space.alternativeAllocation.y > 0 && space.alternativeAllocation.allocationUnit.length > 0 ? `
                              <hr class="mt-1 mb-0">
                              <p id="pointNineRem" class="text-secondary">Or: <span class="otherAllocationDescription">${space.alternativeAllocationDescription}</span> <i class="fa-solid fa-shuffle toggleAllocation" data-bs-toggle="tooltip" data-bs-title="Switch to this allocation" data-space-id="${space._id}"></i></p>
                            ` : '' : space.primaryAllocation && space.primaryAllocation.x > 0 && space.primaryAllocation.y > 0 && space.primaryAllocation.allocationUnit.length > 0 ? `
                              <hr class="mt-1 mb-0">
                              <p id="pointNineRem" class="text-secondary">Or: <span class="otherAllocationDescription">${space.primaryAllocationDescription}</span> <i class="fa-solid fa-shuffle toggleAllocation" data-bs-toggle="tooltip" data-bs-title="Switch to this allocation" data-space-id="${space._id}"></i></p>
                            ` : ''}
                          </div>
                          
                          <a data-bs-toggle="tooltip" title="View Space Details" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space._id}" style="text-decoration: none" class="badge text-bg-secondary">View</a>
                          
                            ${!(space.category === "Collaboration") || !((space.openEnclosed === "Enclosed" && space.onByDefault === true && categorySpaces.numMeetingRoomsOn === 1) || (space.openEnclosed === "Open" && space.onByDefault === true && categorySpaces.numOpenCollabsOn === 1)) ? `
                            <span class="badge btn text-bg-danger removeSpace" data-space-id="${space._id}" data-bs-toggle="tooltip" title="Turn off space">Remove</span>
                            ` : ''}  
                          
                        </div>
                      </div>
                    </div>  
                  </div>  
                  <div class="col-3">
                    <div class="row align-items-center">
                      <div class="col-12 badge-container">
                        <i style="color: #4A90E2" class="fa-solid fa-circle-minus icon-left decrement" data-space-id="${space._id}" data-bs-toggle="tooltip" title="Reduce quantity by 1" data-bs-placement="left"></i>
                        <span class="badge bg-primary rounded-pill qty-badge" ${Math.abs(space.qty.escalations) > 0 ? 'data-bs-toggle="tooltip"' : ''} title="${space.qty.initialQty} ${space.qty.escalations > 0 ? ' + ' : ' '}${space.qty.escalations} = ${space.finalQty}" data-bs-placement="bottom">Qty: ${space.finalQty}</span>
                        <i style="color: #4A90E2" class="fa-solid fa-circle-plus icon-right increment" data-space-id="${space._id}" data-bs-toggle="tooltip" title="Increase quantity by 1" data-bs-placement="right"></i>
                      </div>
                      <div class="col-12 ">
                        <span 
                        class="badge bg-secondary rounded-pill rsf-badge"
                        data-bs-toggle="tooltip" 
                        title="${space.usableArea.toLocaleString("en-us")} ${space.size.unitOfMeasurement === "Square Feet" ? "USF" : "USqM"} | ${space.netArea.toLocaleString("en-us")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"}" 
                        data-bs-placement="right">${space.rentableArea.toLocaleString("en-us")} ${space.size.unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
          
            `
            olElement.appendChild(newSpaceElement);

            const decrementButton = newSpaceElement.querySelector('.decrement');
            if (decrementButton) {
                decrementButton.addEventListener('click', function() {
                    const spaceId = this.getAttribute('data-space-id');
                    showAlert('Updating quantity...', 'primary', true);
                    updateEscalations(projectId, scenarioId, spaceId, -1);
                });
            }

            const incrementButton = newSpaceElement.querySelector('.increment');
            if (incrementButton) {
                incrementButton.addEventListener('click', function() {
                    const spaceId = this.getAttribute('data-space-id');
                    showAlert('Updating quantity...', 'primary', true);
                    updateEscalations(projectId, scenarioId, spaceId, 1);
                });
            }

            const toggleButton = newSpaceElement.querySelector('.toggleAllocation');
            if (toggleButton) {
                toggleButton.addEventListener('click', function() {
                    const spaceId = this.getAttribute('data-space-id');
                    showAlert('Updating allocation...', 'primary', true);
                    togglePrimaryUse(spaceId);
                });
            }

            const removeSpace = newSpaceElement.querySelector('.removeSpace');
            if (removeSpace) {
              removeSpace.addEventListener('click', function() {
                    const spaceId = this.getAttribute('data-space-id');
                    showAlert('Updating space...', 'primary', true);
                    toggleOnByDefault(spaceId);
                });
            }
          })
        }

        // Do any spaces in space category have subcategories?
        let hasSubcategories = false;
        // Iterate over the keys of the output object
        Object.keys(spaces).forEach(key => {
          // Check if the current key is not 'noSubcategory'
          if (key !== 'noSubcategory') {
            hasSubcategories = true;
          }
        });

        if (hasSubcategories) {
          Object.entries(spaces).forEach(([subcategory, spaces]) => {
            if (subcategory !== 'noSubcategory'){
              // Create Subcategory Header
              let newSpaceElement = document.createElement('h5');
              newSpaceElement.className = 'ms-4 mt-3';
              newSpaceElement.innerHTML = subcategory
              
              olElement.appendChild(newSpaceElement);
            }
            spaces.forEach(space => {
              const spaceElementId = `space-${space._id}`
              let spaceElement = document.getElementById(spaceElementId);
              if (spaceElement) {
                spaceElement.parentNode.removeChild(spaceElement);
              }
            
              let newSpaceElement = document.createElement('li');
              newSpaceElement.className = 'list-group-item justify-content-between align-items-start';
              newSpaceElement.id = spaceElementId;
              newSpaceElement.innerHTML = `
                  <div class="ms-2 me-auto">
                  <div class="row d-flex">
                    <div class="col-9">
                      <div class="row">
                        <div class="col-12">
                          <p id="pointNineRem" class="mb-0"><span class="h6 fw-bold">${space.name}</span> ${space.size.size.toLocaleString("en-US")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? `| ${space.seats} seats` : ''}</p>
                          ${space.style && space.size.dimension ? `
                            <div class="additional-info mt-0 mb-1">
                              <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                              <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>
                            </div>
                          ` : space.style ? `
                            <div class="additional-info mt-0 mb-1">
                              <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                            </div>
                          ` : space.size.dimension ? `
                            <div class="additional-info mt-0 mb-1">
                              <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>
                            </div>
                          ` : ''}
                          ${space.category === "Collaboration" && categorySpaces.collaborationAllocation === "Target Collaboration Ratio" ? space.composition != null ? `
                            ${space.composition}% of <u>${space.subcategory} seats</u> will be a${['a', 'e', 'i', 'o', 'u'].includes(space.name[0].toLowerCase()) ? 'n' : ''} ${space.name}
                          ` : `
                            <span class='btn btn-danger btn-sm m-0 p-1'>Missing Composition Info</span>
                          ` : space.usePrimary ? `
                            <span class="allocationDescription">${space.primaryAllocationDescription}</span>
                          ` : `
                            <span class="allocationDescription">${space.alternativeAllocationDescription}</span>
                          `}
                        </div>  
                        <div class="col-12">
                          <!-- Additional Info (hidden initially) -->
                          <div class="additional-info">
                            <div class="row">
                              ${space.usePrimary ? space.alternativeAllocation && space.alternativeAllocation.x > 0 && space.alternativeAllocation.y > 0 && space.alternativeAllocation.allocationUnit.length > 0 ? `
                                <hr class="mt-1 mb-0">
                                <p id="pointNineRem" class="text-secondary">Or: <span class="otherAllocationDescription">${space.alternativeAllocationDescription}</span> <i class="fa-solid fa-shuffle toggleAllocation" data-bs-toggle="tooltip" data-bs-title="Switch to this allocation" data-space-id="${space._id}"></i></p>
                              ` : '' : space.primaryAllocation && space.primaryAllocation.x > 0 && space.primaryAllocation.y > 0 && space.primaryAllocation.allocationUnit.length > 0 ? `
                                <hr class="mt-1 mb-0">
                                <p id="pointNineRem" class="text-secondary">Or: <span class="otherAllocationDescription">${space.primaryAllocationDescription}</span> <i class="fa-solid fa-shuffle toggleAllocation" data-bs-toggle="tooltip" data-bs-title="Switch to this allocation" data-space-id="${space._id}"></i></p>
                              ` : ''}
                            </div>
                            
                            <a data-bs-toggle="tooltip" title="View Space Details" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space._id}" style="text-decoration: none" class="badge text-bg-secondary">View</a>
                            
                              ${!(space.category === "Collaboration") || !((space.openEnclosed === "Enclosed" && space.onByDefault === true && categorySpaces.numMeetingRoomsOn === 1) || (space.openEnclosed === "Open" && space.onByDefault === true && categorySpaces.numOpenCollabsOn === 1)) ? `
                              <span class="badge btn text-bg-danger removeSpace" data-space-id="${space._id}" data-bs-toggle="tooltip" title="Turn off space">Remove</span>
                              ` : ''}  
                            
                          </div>
                        </div>
                      </div>  
                    </div>  
                    <div class="col-3">
                      <div class="row align-items-center">
                        <div class="col-12 badge-container">
                          <i style="color: #4A90E2" class="fa-solid fa-circle-minus icon-left decrement" data-space-id="${space._id}" data-bs-toggle="tooltip" title="Reduce quantity by 1" data-bs-placement="left"></i>
                          <span class="badge bg-primary rounded-pill qty-badge" ${Math.abs(space.qty.escalations) > 0 ? 'data-bs-toggle="tooltip"' : ''} title="${space.qty.initialQty} ${space.qty.escalations > 0 ? ' + ' : ' '}${space.qty.escalations} = ${space.finalQty}" data-bs-placement="bottom">Qty: ${space.finalQty}</span>
                          <i style="color: #4A90E2" class="fa-solid fa-circle-plus icon-right increment" data-space-id="${space._id}" data-bs-toggle="tooltip" title="Increase quantity by 1" data-bs-placement="right"></i>
                        </div>
                        <div class="col-12 ">
                          <span 
                          class="badge bg-secondary rounded-pill rsf-badge"
                          data-bs-toggle="tooltip" 
                          title="${space.usableArea.toLocaleString("en-us")} ${space.size.unitOfMeasurement === "Square Feet" ? "USF" : "USqM"} | ${space.netArea.toLocaleString("en-us")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"}" 
                          data-bs-placement="right">${space.rentableArea.toLocaleString("en-us")} ${space.size.unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
            
              `
              olElement.appendChild(newSpaceElement);

              const decrementButton = newSpaceElement.querySelector('.decrement');
              if (decrementButton) {
                  decrementButton.addEventListener('click', function() {
                      const spaceId = this.getAttribute('data-space-id');
                      showAlert('Updating quantity...', 'primary', true);
                      updateEscalations(projectId, scenarioId, spaceId, -1);
                  });
              }

              const incrementButton = newSpaceElement.querySelector('.increment');
              if (incrementButton) {
                  incrementButton.addEventListener('click', function() {
                      const spaceId = this.getAttribute('data-space-id');
                      showAlert('Updating quantity...', 'primary', true);
                      updateEscalations(projectId, scenarioId, spaceId, 1);
                  });
              }

              const toggleButton = newSpaceElement.querySelector('.toggleAllocation');
              if (toggleButton) {
                  toggleButton.addEventListener('click', function() {
                      const spaceId = this.getAttribute('data-space-id');
                      showAlert('Updating allocation...', 'primary', true);
                      togglePrimaryUse(spaceId);
                  });
              }

              const removeSpace = newSpaceElement.querySelector('.removeSpace');
              if (removeSpace) {
                removeSpace.addEventListener('click', function() {
                      const spaceId = this.getAttribute('data-space-id');
                      showAlert('Updating space...', 'primary', true);
                      toggleOnByDefault(spaceId);
                  });
              }
            })
          });      
        }
      } else {
        // If all spaces are turned off, we need to add the category to the turned off spaces collapse containers
        if (categorySpaces.allOff === true) {
          const parentCategoryCard = document.getElementById(`parentCategoryCard-${categorySpaces.category}`)
          parentCategoryCard.remove()
          
          // Make sure the turned off categories card is visible
          turnedOffCategories.classList.remove('d-none');
          const categoryAccordion = document.getElementById('categoryAccordion')

          // Create the accordion item for the new turned off category
          const newAccordionItem = document.createElement('div')
          newAccordionItem.classList = 'accordion-item'
          newAccordionItem.id = `turnedOffAccordion-${categorySpaces.category.replace(/\s+/g, '-')}`
          newAccordionItem.innerHTML = `
            <h2 class="accordion-header">
                <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}" aria-expanded="false" aria-controls="flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}">
                  ${categorySpaces.category}
                </button>
            </h2>
            <div id="flush-collapse-${categorySpaces.category.replace(/\s+/g, '-')}" class="accordion-collapse collapse" data-bs-parent="#accordionFlushExample">
                <div class="accordion-body p-0">
                  <ol class="list-group" style="overflow-y: auto; min-height: 200px; max-height: 335px" id="turned-off-list-group-${categorySpaces.category.replace(/\s+/g, '-')}">
                    
                  </ol>
                </div>
            </div>
          `
          // Add the new accordion item to the turned off category accordion
          categoryAccordion.appendChild(newAccordionItem)

          // Make sure we can access this accordion item... this may be redundant
          const accordionItem = document.getElementById(`turned-off-list-group-${categorySpaces.category.replace(/\s+/g, '-')}`)

          // For each space in this category, add a li for it
          categorySpaces.turnedOffSpaces.forEach(space => {
            const turnedOffSpace = document.createElement('li') 
            turnedOffSpace.classList = "list-group-item"
            turnedOffSpace.id = `space-${space.id}`
            turnedOffSpace.innerHTML = `
              <div class="ms-2">
                <div class="row">
                  <div class="col-10">
                    <span class="h6 fw-bold">${space.name}</span>
                    <span>${space.size.size.toLocaleString("en-US")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? "| " + space.seats + " seats" : ''}</span>
                    ${space.style && space.size.dimension ? `
                        <div class="mt-0 mb-1">
                          <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                          <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>
                        </div>
                      ` : space.style ? `
                        <div class="mt-0 mb-1">
                          <span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>
                        </div>
                      ` : space.size.dimension ? `
                        <div class="mt-0 mb-1">
                          <span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>
                        </div>
                      ` : ``
                    }
                  </div>  
                  <div class="col-2 d-flex justify-content-end align-items-center">
                    <i class="fa-solid fa-circle-plus removeSpace" data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title="Add space to scenario" data-space-id="${space.id}"></i>
                  </div>
                  
                </div>
              </div>
            `
            // Append each of these spaces to accordionItem
            accordionItem.appendChild(turnedOffSpace);

            const removeSpace = turnedOffSpace.querySelector('.removeSpace');
            if (removeSpace) {
              removeSpace.addEventListener('click', function() {
                showAlert('Updating space...', 'primary', true);
                toggleOnByDefault(spaceId);
              });
            }
            
          })
        } else {
          const spaceElementId = `space-${space._id}`;
          let spaceElement = document.getElementById(spaceElementId);
    
          if (spaceElement) {
            spaceElement.parentNode.removeChild(spaceElement);
          }
    
          let newSpaceElement = document.createElement('li');
          newSpaceElement.className = 'list-group-item';
          newSpaceElement.id = spaceElementId;
    
          newSpaceElement.innerHTML = `
                <div class="ms-2">
                    <div class="row">
                        <div class="col-10">
                            <a class="h6 fw-bold" href="/user/projects/${projectId}/scenarios/${scenarioId}/spaces/${space._id}">${space.name}</a>
                            <span>${space.size.size.toLocaleString("en-US")} ${space.size.unitOfMeasurement === "Square Feet" ? "NSF" : "NSqM"} ${space.seats && space.seats > 0 ? "| " + space.seats + " seats" : ''}</span>
                            <div class="mt-0 mb-1">
                                ${space.subcategory ? `<span class="badge text-bg-light">${space.subcategory.length > 0 ? space.subcategory : ''}</span>` : ''}
                                ${space.style ? `<span class="badge text-bg-light">${space.style.length > 0 ? space.style : ''}</span>` : ''}
                                ${space.size.dimension ? `<span class="badge text-bg-light">${space.size.dimension.length > 0 ? space.size.dimension : ''}</span>` : ''}  
                            </div>
                        </div>
                        <div class="col-2 d-flex justify-content-end align-items-center">
                            <i class="fa-solid fa-circle-plus removeSpace" data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title="Add space to scenario" data-space-id="${space._id}"></i>
                        </div>
                    </div>
                </div>
            `;
    
          // Append the new space element to the "Show turned off spaces" section for the respective category
          let turnedOffSpacesList = document.getElementById(`turnedOffSpaces-${space.category.replace(/\s+/g, '-')}`);
          turnedOffSpacesList.appendChild(newSpaceElement);
    
          const removeSpace = newSpaceElement.querySelector('.removeSpace');
          if (removeSpace) {
            removeSpace.addEventListener('click', function() {
              showAlert('Updating space...', 'primary', true);
              toggleOnByDefault(spaceId);
            });
          }
        }

        
      }

      letThereBeColor();

      // Don't forget to add event listeners !!!!!!!!!!!!!!!!!
      const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
      const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
    
      showAlert(`Space updated`, 'success');
    })
    .catch(error => {
      showAlert(`Error updating space`, 'danger');
      console.log(error)
      // 'Error updating collaboration space: '
    })
    .finally(() => {
      endOperation();
    });
  }