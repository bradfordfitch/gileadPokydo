const workpointActionNeededSpan = document.getElementById("workpointActionNeeded")
let planningMethodology = document.getElementById("data").getAttribute("planningMethodology");

document.addEventListener("DOMContentLoaded", () => {
    const disableSharingAndCollabRatio = (disable = true) => {
        const sharingRatioInput = document.getElementById("levelOfSharingInput")
        const collaborationRatioInput = document.getElementById("targetCollaborationRatio")
      
        if (disable) {
          sharingRatioInput.disabled = true
          document.getElementById("levelOfSharingSlider").disabled = true
          document.getElementById("iWantToAdjustDeskSharing").classList.remove("d-none")
          collaborationRatioInput.disabled = true
          document.getElementById("iWantToAdjustCollaborationRatio").classList.remove("d-none")
        } else {
          sharingRatioInput.disabled = false
          document.getElementById("levelOfSharingSlider").disabled = false
          document.getElementById("iWantToAdjustDeskSharing").classList.add("d-none")
          collaborationRatioInput.disabled = false
          document.getElementById("iWantToAdjustCollaborationRatio").classList.add("d-none")
        }
    }

    function rotateIcon(element) {
      const icon = element.querySelector("i");
      console.log(icon)
      icon.classList.toggle('rotated-90');
    }
  
    function updateToggleStatus(element) {
      const oldStatus = element.getAttribute("status");
      const newStatus = oldStatus === "open" ? "closed" : "open";
      const category = element.getAttribute("space-category");
      console.log("Category: ", category);
      element.setAttribute("status", newStatus);
  
      // if (oldStatus === "open") {
      //   document.querySelector(`.workpointCategoryCollapse[category="${category}"]`).classList.add("d-none");
      // } else {
      //   document.querySelector(`.workpointCategoryCollapse[category="${category}"]`).classList.remove("d-none");
      // }
    }
  
    document.querySelectorAll(".toggles").forEach(toggle => {
        toggle.addEventListener("click", () => {
            // console.log("toggle clicked")
            rotateIcon(toggle);
            updateToggleStatus(toggle);
        });
    });
  
    const getNewSharingAndCollabRatios = () => {
      const workpointCoverageIndividual = document.querySelector(".workpointCoverage[category='Individual']").value / 100
      const efficiencyIndividual = document.querySelector(".workpointEfficiency[category='Individual']").value / 100
      const adjustedWorkpointCoverageIndividual = workpointCoverageIndividual / efficiencyIndividual
      
      const workpointCoverageCollaboration = document.querySelector(".workpointCoverage[category='Collaboration']").value / 100
      const efficiencyCollaboration = document.querySelector(".workpointEfficiency[category='Collaboration']").value / 100
      const adjustedWorkpointCoverageCollaboration = workpointCoverageCollaboration / efficiencyCollaboration
  
      const planningShowUpRate = document.getElementById("planningShowUpRateInput").value / 100
      const percentAssigned = document.getElementById("seatAssignmentInput").value / 100
  
      // console.log("Adjusted Workpoint Coverage Individual: ", adjustedWorkpointCoverageIndividual)
      // console.log("Adjusted Workpoint Coverage Collaboration: ", adjustedWorkpointCoverageCollaboration)
  
      const sharingRatioSharingPop = (1 / (adjustedWorkpointCoverageIndividual * planningShowUpRate)).toFixed(2);
      const sharingRatioEntirePop = (1 / (percentAssigned + (1 - percentAssigned) / sharingRatioSharingPop)).toFixed(2);
  
      const collaborationRatio = ((adjustedWorkpointCoverageCollaboration * planningShowUpRate) / (percentAssigned + adjustedWorkpointCoverageIndividual * (1 - percentAssigned) * planningShowUpRate)).toFixed(2)
  
      document.getElementById("levelOfSharingInput").value = parseFloat(sharingRatioSharingPop);
      document.getElementById("levelOfSharingSlider").value = parseFloat(sharingRatioSharingPop);
      document.getElementById("sharingRatioText").innerText = `${sharingRatioSharingPop} people for every 1 individual seat (workstations + offices)`;
  
      document.getElementById("targetCollaborationRatioRadio").checked = true
      document.getElementById("targetCollaborationRatio").value = parseFloat(collaborationRatio); // Update the collaboration ratio input as well
  
      // console.log("Sharing Ratio Sharing Pop: ", sharingRatioSharingPop);
      // console.log("Sharing Ratio Entire Pop: ", sharingRatioEntirePop);
      // console.log("Collaboration Ratio: ", collaborationRatio);
  
      let individualText;
  
      if (percentAssigned < 1) {
        individualText = `Sharing Ratio (Sharing Population): ${sharingRatioSharingPop} | Sharing Ratio (Entire Population): ${sharingRatioEntirePop}` 
        document.getElementById("individualCategoryWorkpointExplainer").classList.remove("d-none"); // Hide the explainer for individual workpoints when 100% assigned
        document.getElementById("individualCategoryWorkpointExplainer").innerText = `There will be ${(adjustedWorkpointCoverageIndividual).toFixed(2)} individual workpoints for every person expected to show-up on a given day (${Math.round(planningShowUpRate * 100)}% of the total population).`
      } else {
        individualText = 'Seating is 100% assigned so seats will be allocated on a 1:1 basis per employee.'
        document.getElementById("individualCategoryWorkpointExplainer").classList.add("d-none"); // Hide the explainer for individual workpoints when 100% assigned
      }
  
      document.getElementById("individualCategoryInfo").innerText = individualText
  
      document.getElementById("collaborationCategoryInfo").innerText = `Collaboration Ratio: ${collaborationRatio} : 1.00`
  
      return {sharingRatioSharingPop, collaborationRatio};
    }
  
    document.querySelectorAll(".planningMethodologyButton").forEach(button => {
      button.addEventListener("click", async () => {
        if (!beginOperation()) {
          // If beginOperation returns false, it means an operation is already in progress.
          return;
        }
  
        document.querySelectorAll(".planningMethodologyButton").forEach(b => {
          b.disabled = true
        })
  
        showAlert('Updating planning methodology...', 'primary', true);
        button.querySelector(".spinner-border").classList.remove("d-none")
  
        const methodology = button.getAttribute("methodology")
  
        console.log("Methodology: ", methodology)
  
        const otherButton = methodology === "Standard" ? document.querySelector('.planningMethodologyButton[methodology="Advanced"]') : document.querySelector('.planningMethodologyButton[methodology="Standard"]')
  
        let newCard;
        let oldCard;
  
        let ratios;
  
        planningMethodology = methodology;
  
        if (methodology === 'Standard'){
          planningMethodology = 'Standard'
          console.log("Methodology standard")
          newCard = document.getElementById("standardMethodologyCard")
          oldCard = document.getElementById("advancedMethodologyCard")
          disableSharingAndCollabRatio(false)
          document.getElementById("advancedWorkpointSection").classList.add("d-none");
          document.getElementById("standardWorkpointSection").classList.remove("d-none");
        } else {
          planningMethodology = 'Advanced'
          console.log("Methodology Advanced")
          newCard = document.getElementById("advancedMethodologyCard")
          oldCard = document.getElementById("standardMethodologyCard")
          disableSharingAndCollabRatio(true)
          document.getElementById("standardWorkpointSection").classList.add("d-none");
          document.getElementById("advancedWorkpointSection").classList.remove("d-none");
          document.getElementById("targetCollaborationRatioRadio").checked = true
          const contentToHide = document.getElementById('contentToHide').style = 'block';
  
          ratios = getNewSharingAndCollabRatios();
        }
        
        otherButton.classList.remove('btn-primary')
        otherButton.classList.add('btn-outline-primary')
        otherButton.querySelector('.select').innerText = 'Select'
  
        oldCard.querySelector('.card-header').classList.remove("text-bg-primary", "border-primary")
        oldCard.classList.remove("border-primary")
  
        button.classList.remove('btn-outline-primary')
        button.classList.add('btn-primary')
        button.querySelector('.select').innerText = 'Selected'
        
        newCard.querySelector('.card-header').classList.add("text-bg-primary", "border-primary")
        newCard.classList.add("border-primary")
  
        try {
            const value = { methodology }; // Store as an object
            console.log("Value: ", value);
  
            const url = `/user/updateAssumptions/planningMethodology/${scenarioId}`;
            let requestBody;
            if (methodology === 'Advanced' && ratios) {
                requestBody = { methodology, ...ratios };  // Combine the objects
            } else {
                requestBody = { methodology };  // Just use methodology
            }
  
            const options = { 
                method: 'PUT', 
                body: JSON.stringify(requestBody), 
                headers: { 
                    'Content-Type': 'application/json', 
                    'X-Requested-With': 'XMLHttpRequest'
                } 
            };
  
            const response = await fetch(url, options);
            const data = await response.json(); // Parse response
  
            if (!response.ok) {
                throw new Error(data.message || "Something went wrong.");
            } else {
                showAlert('Planning methodology updated', 'success');
              
                // Add setTimeout to call updateQuantitiesAndTotals after PUT request
                setTimeout(() => {
                    updateQuantitiesAndTotals(areaPerFloor);
                }, 500);
            }
        } catch (error) {
            showAlert('Something went wrong updating planning methodology', 'danger');
            console.error(`Fetch error: ${error.message}`);
        } finally {
          endOperation();
          button.querySelector(".spinner-border").classList.add("d-none")
          document.querySelectorAll(".planningMethodologyButton").forEach(b => {
            b.disabled = false
          })
          location.reload();
        }
      });
    });
  
    document.getElementById("seatAssignmentInput").addEventListener("input", function() {
      getNewSharingAndCollabRatios();
    })
  
    document.getElementById("seatAssignmentSlider").addEventListener("input", function() {
      getNewSharingAndCollabRatios();
    })
  
    document.getElementById("planningShowUpRateInput").addEventListener("input", function() {
      getNewSharingAndCollabRatios();
    })
  
  // Update Adjusted Workpoing Coverage in Real Time 
  
    function updateAdjustedCoverage(index) {
      let workpointCoverageInput = document.getElementById(`workpointCoverage${index}`);
      let efficiencyInput = document.getElementById(`efficiency${index}`);
      let adjustedWorkpointCoverageInput = document.getElementById(`adjustedWorkpointCoverage${index}`);
  
      let workpointCoverage = parseFloat(workpointCoverageInput.value) || 0;
      let efficiency = parseFloat(efficiencyInput.value) || 0;
  
      let adjustedCoverage = efficiency !== 0 
        ? Math.round((workpointCoverage / 100) / (efficiency / 100) * 100) 
        : "N/A";
  
        adjustedWorkpointCoverageInput.textContent = adjustedCoverage + "%";
    }
  
    // Attach event listeners to all input fields
    document.querySelectorAll(".workpointCoverage, .workpointEfficiency").forEach(input => {
      input.addEventListener("input", function () {
        let index = this.getAttribute("data-index");
        updateAdjustedCoverage(index);
  
        if (input.getAttribute("category") === 'Individual' || input.getAttribute("category") === 'Collaboration') {
          console.log("You changed workpoint coverage or efficiency for category: ", input.getAttribute("category"));
          getNewSharingAndCollabRatios();
        }
      });
    });
  
    // document.querySelectorAll(".workpointCategoryCollapses").forEach(cat => {
    //   cat.addEventListener("click", () => {
    //     const status = cat.getAttribute("status")
    //     console.log("Status: ", status)
  
    //     if (status === 'closed') {
    //       console.log("Now opening")
    //       const category = cat.getAttribute("space-category")
    //       const index = cat.getAttribute("data-index")
    //       console.log("Index: ", index)
      
    //       if (category === 'Individual') {
    //         const planningShowUprate = parseFloat(document.getElementById("planningShowUpRateInput").value) / 100
    //         console.log("planningShowUpRate: ", planningShowUprate)
    //         const workpointCoverage = parseFloat(document.getElementById(`workpointCoverage${index}`).value) / 100
    //         const efficiency = parseFloat(document.getElementById(`efficiency${index}`).value) / 100
    //         const adjustedWorkpointCoverage = workpointCoverage / efficiency
    //         console.log("Workpoint Coverage: ", adjustedWorkpointCoverage)
    //         const sharingRatio = (1 / (planningShowUprate * adjustedWorkpointCoverage)).toFixed(2)
    //         document.getElementById(`collapsedRowDetails${index}`).innerHTML = `<strong>Sharing Ratio (Sharing Population Only): </strong>${sharingRatio} : 1.00`
    //       }
  
    //       if (category === 'Collaboration') {
    //         // Look at chatgpt thread...it's complicated
    //       }
  
    //       cat.setAttribute("status", "open")
    //     } else {
    //       cat.setAttribute("status", "closed")
    //     }   
    //   })
    // })
  
    // Declare a debounce timer variable outside of the loop
    let debounceTimer;
  
    document.querySelectorAll(".advancedWorkpoints").forEach(input => {
      input.addEventListener("input", () => {
        // Clear any previous timer
        clearTimeout(debounceTimer);
        
        // Set a new timer that will execute your code after 3000ms
        debounceTimer = setTimeout(async () => {
          lockInputs("advancedWorkpoints");
          const planningShowUp = document.getElementById("planningShowUpRateInput").value;
          
          let workpointCategories = [];
          let turnedOffWorkpointCategories = [];
          document.querySelectorAll(".workpointCategoryRow").forEach(cat => {
            const category = cat.getAttribute("category");
            const useCoverage = cat.querySelector(".useCoverage").checked;
            if (useCoverage === false) {
              turnedOffWorkpointCategories.push(category)
            } else {
              showCollapse(category)
            }
            const workpointCoverage = cat.querySelector(".workpointCoverage").value;
            const workpointEfficiency = cat.querySelector(".workpointEfficiency").value;
      
            workpointCategories.push({ category, useCoverage, workpointCoverage, workpointEfficiency });
          });

          if (turnedOffWorkpointCategories.length > 0) {
            turnedOffWorkpointCategories.forEach(cat => {
              makeAllStandard(cat)
              showCollapse(cat, false)
            })
          }
          
          if (!validateInputs("advancedWorkpoints")) {
            console.log("Invalid inputs, not saving workpoints")
            unlockInputs("advancedWorkpoints")
            disableAdvancedWorkpointInputs();
            return
          } else {
            await saveAdvancedWorkpoints(workpointCategories, planningShowUp);
            disableAdvancedWorkpointInputs();
          }
        }, 3000);
      });
    });
  
  
    const saveAdvancedWorkpoints = async (categories, planningShowUp) => {
      showAlert("Saving advanced workpoint assumptions...", "primary", true);
    
      try {
        const response = await fetch(`/api/scenarios/${scenarioId}/updateWorkpointCoverages`, {
          method: 'PUT',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({categories, planningShowUp})
        })
  
        const data = await response.json();
  
        if (data.status === "error") {
          throw new Error(data.message || "Something went wrong.");
        }

        // Add setTimeout to call updateQuantitiesAndTotals after PUT request
        setTimeout(() => {
          updateQuantitiesAndTotals(areaPerFloor);
        }, 500);

        updateCompositionTotals();

        // Enable the allocation type switches in standard, if necessary
        categories.forEach(cat => {
          const category = cat.category;
          const useCoverage = cat.useCoverage;

          if (useCoverage === true) {
            const standardContainer = document.querySelector(`.standardContainer[category="${category}"]`);
      
            if (standardContainer) {
              standardContainer.querySelectorAll('li').forEach(listItem => {
                const switchInput = listItem.querySelector('.allocationTypeSwitch');
                switchInput.disabled = false;
              })
            }

            if (category !== "Individual" && category !== "Collaboration") {
              document.querySelector(`.cumulativeComposition[category="${category}"]`).classList.remove("d-none")
            }
          }
        })
  
        // const { dsr, dsrTotalPop, collaborationRatio } = data;
  
        // document.getElementById("levelOfSharingInput").value = dsr
        // document.getElementById('sharingRatioText').innerText = `${dsr} people for every 1 individual seat (workstations + offices)`;
        // document.getElementById("targetCollaborationRatioRadio").checked = true
        // document.getElementById('contentToHide').style.display = 'block';
        // document.getElementById("targetCollaborationRatio").value = collaborationRatio
        // console.log("DSR: ", dsr)
        // console.log("DSR Total Pop: ", dsrTotalPop)
        // console.log("Collaboration Ratio: ", collaborationRatio)
  
        
  
        showAlert("Advanced workpoints assumptions saved", "success")
      } catch (error) {
        console.error('Error:', error);
        showAlert('Error saving advanced workpoint assumptions', 'danger');
      } finally {
        // unlockInputs("advancedWorkpoints")
        unlockInputs("advancedWorkpoints")
      }
      
    }
  
    const disableAdvancedWorkpointInputs = (disable = true) => {
      document.querySelectorAll(".workpointCategoryRow").forEach(cat => {
        const useCoverage = cat.querySelector(".useCoverage").checked
        const category = cat.getAttribute("category");
        
        if (category !== 'Individual' && category !== 'Collaboration') {
          if (!useCoverage) {
            cat.querySelector(".workpointCoverage").disabled = true
            cat.querySelector(".workpointEfficiency").disabled = true
            cat.querySelector(".adjustedWorkpointCoverage").style.color = "grey"
          } else {
            cat.querySelector(".workpointCoverage").disabled = false
            cat.querySelector(".workpointEfficiency").disabled = false
            cat.querySelector(".adjustedWorkpointCoverage").style.color = "black"
          }
        } else {
          cat.querySelector(".useCoverage").disabled = true
        }

      })
    }
  
    disableAdvancedWorkpointInputs();
  
    // Correct way to trigger a Bootstrap tab
    // Trigger the workpoints tab
    const workpointsTab = document.getElementById('workpoints-tab');
  
    document.getElementById("iWantToAdjustDeskSharing").addEventListener("click", () => {
      // Use the show() method to activate the tab
      new bootstrap.Tab(workpointsTab).show();
      showAlert("Adjust the workpoint coverage index and/or efficiency % for individual space and the sharing ratio will adjust accordingly. If you would prefer the sharing ratio to be an input, go to the 'Methodology' tab and select 'Standard.'", "primary", false, true)
    });
  
    document.getElementById("iWantToAdjustCollaborationRatio").addEventListener("click", () => {
      // Use the show() method to activate the tab
      new bootstrap.Tab(workpointsTab).show();
      showAlert("Adjust the workpoint coverage index and/or efficiency % for collaboration space and the sharing ratio will adjust accordingly. If you would prefer the collaboration ratio to be an input, go to the 'Methodology' tab and select 'Standard.'", "primary", false, true)
    })
  
    const saveWorkpoints = async () => {
      const data = []
      document.querySelectorAll(".workpoint").forEach(category => {
        const name = category.getAttribute("category-name")
        data.push({ name, efficiency: category.value})
      })
    
      showAlert("Saving workpoint data...", "primary", true);
    
      try {
        const response = await fetch(`/users/scenarios/${scenarioId}/saveWorkpointEfficiencies`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({data})
        })
    
        if(!response.ok) {
          throw new Error('Network response was not ok');
        }
  
      } catch (error) {
        console.error('Error:', error);
        showAlert('Error saving workpoint data', 'danger');
      } finally {
        unlockInputs("workpoint")
        showAlert("Workpoint data saved", "success")
      }
    }
  
    document.querySelectorAll(".workpoint").forEach(input => {
      input.addEventListener("input", () => {
        // Clear any previous timer
        clearTimeout(debounceTimer);
        
        // Set a new timer that will execute your code after 3000ms
        debounceTimer = setTimeout(async () => {
          lockInputs("workpoint");
          
          showAlert('Saving workpoint data...', 'primary', true);
  
          await saveWorkpoints();
        }, 3000);
      });
    });
  
  });
  
  
  ///////////////
  
  // Global variables for tracking state
  // Global variables for tracking state
  let compositionChangeQueue = [];
  let allocationSwitchQueue = [];
  let isProcessingQueue = false;
  let processingSpaceIds = new Set(); // Track spaces currently being processed
  
  document.addEventListener('DOMContentLoaded', () => {
    // Set up event listeners for allocation type switches
    setupAllocationSwitchListeners();
    
    // Set up event listeners for composition inputs
    setupCompositionInputListeners();
    
    // Initialize the UI state
    updateCompositionTotals();
    checkEmptyContainers();

  });
  
  function setupAllocationSwitchListeners() {
    // Use event delegation for switch changes
    document.addEventListener('change', function(event) {
      if (event.target.classList.contains('allocationTypeSwitch')) {
        handleSwitchChange(event);
      }
    });
  }
  
  function setupCompositionInputListeners() {
    // Use event delegation for composition inputs
    document.addEventListener('input', function(event) {
      if (event.target.classList.contains('composition-input')) {
        handleCompositionInput(event);
      }
    });
  }
  
  function handleCompositionInput(event) {
    const input = event.target;
    // Find the closest list item and then the switch input within it
    const listItem = input.closest('li');
    const switchInput = listItem.querySelector('.form-check-input.allocationTypeSwitch');
    const spaceId = switchInput.getAttribute('space-id');
    const category = input.getAttribute('category');
    const value = parseInt(input.value) || 0;
    
    // Clear existing timeout
    clearTimeout(debounceTimer);
    
    // Add to composition change queue
    const existingIndex = compositionChangeQueue.findIndex(item => item.spaceId === spaceId);
    if (existingIndex !== -1) {
      // Update existing entry
      compositionChangeQueue[existingIndex].value = value;
    } else {
      // Add new entry
      compositionChangeQueue.push({
        spaceId,
        category,
        value,
        input
      });
    }
    
    // Set timeout to process the queue
    debounceTimer = setTimeout(() => {
      if (!isProcessingQueue) {
        processQueues();
      }
    }, 1500);
  }
  
  function handleSwitchChange(event) {
    const switchInput = event.target;
    const spaceId = switchInput.getAttribute('space-id');
    const category = switchInput.getAttribute('category');
    const currentStatus = switchInput.getAttribute('status');
    
    // Prevent duplicate processing
    if (processingSpaceIds.has(spaceId)) {
      return;
    }
    
    // Determine target status and container
    const newStatus = currentStatus === 'advanced' ? 'standard' : 'advanced';
    const targetContainer = document.querySelector(`.${newStatus}Container[category="${category}"]`);
    const sourceContainer = document.querySelector(`.${currentStatus}Container[category="${category}"]`);
    
    if (targetContainer && sourceContainer) {
      const listItem = switchInput.closest('li');
      
      // Mark this space as being processed
      processingSpaceIds.add(spaceId);
      
      // Immediately move the element for better UX
      // Remove from source container
      sourceContainer.removeChild(listItem);
      
      // Update switch attributes before moving
      switchInput.setAttribute('status', newStatus);
      
      // Transform the list item structure
      if (newStatus === 'advanced') {
        transformToAdvancedListItem(listItem);
      } else {
        transformToStandardListItem(listItem);
      }
      
      // Add to target container
      targetContainer.appendChild(listItem);
      
      // Update the UI state
      updateCompositionTotals();
      checkEmptyContainers();
      
      // Queue the API call without visual delay
      allocationSwitchQueue.push({
        spaceId,
        category,
        newStatus,
        switchInput,
        completed: true // Mark as already visually completed
      });
      
      // Trigger the API call after a short delay
      setTimeout(() => {
        if (!isProcessingQueue) {
          processQueues();
        }
      }, 300);
    }
  }
  
  async function processQueues() {
    if (isProcessingQueue || (compositionChangeQueue.length === 0 && allocationSwitchQueue.length === 0)) {
      return;
    }
    
    isProcessingQueue = true;
    const updatedSpaceIds = new Set(); // Track which spaces were updated
    
    try {
      // Process allocation switches first if any
      if (allocationSwitchQueue.length > 0) {
        // Keep track of spaces that will be updated
        allocationSwitchQueue.forEach(item => {
          updatedSpaceIds.add(item.spaceId);
        });
        
        await processAllocationSwitches();
      }
      
      // Process composition changes if any
      if (compositionChangeQueue.length > 0) {
        // Keep track of spaces that will be updated
        compositionChangeQueue.forEach(item => {
          updatedSpaceIds.add(item.spaceId);
        });
        
        // Lock composition inputs while processing
        lockInputs('composition-input');
        await processCompositionChanges();
        unlockInputs('composition-input');
      }
      
      // Now that all updates are complete, update the space cards
      // Add a small delay to ensure the server has processed everything
      setTimeout(async () => {
        for (const spaceId of updatedSpaceIds) {
          await updateSpaceCardAllocationInfo(spaceId);
        }
      }, 500); // 500ms delay should be enough for server-side processing
      
    } catch (error) {
      console.error('Error processing changes:', error);
      showAlert('Error updating allocation settings', 'danger');
    } finally {
      // Clear processing state
      isProcessingQueue = false;
      
      // Check if new items were added to queues while processing
      if (compositionChangeQueue.length > 0 || allocationSwitchQueue.length > 0) {
        setTimeout(processQueues, 100); // Process remaining items
      }
    }
  }
  
  async function processAllocationSwitches() {
    const switchesToProcess = [...allocationSwitchQueue];
    allocationSwitchQueue = []; // Clear the queue
    
    // Prepare batch data for API call
    const batchData = switchesToProcess.map(item => ({
      spaceId: item.spaceId,
      category: item.category,
      allocationType: item.newStatus === 'advanced' ? 'Advanced' : 'Standard'
    }));
    
    // Show alert
    showAlert('Updating allocation types...', 'primary', true);
    
    try {
      // Make the actual API call
      const response = await fetch(`/api/scenarios/${scenarioId}/updateAllocationTypes`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({ changes: batchData })
      });
      
      if (!response.ok) {
        throw new Error(`Server returned ${response.status}: ${response.statusText}`);
      }
      
      const result = await response.json();
      
      if (result.success) {
        showAlert('Allocation types updated successfully', 'success');
        
        // Add setTimeout to call updateQuantitiesAndTotals after PUT request
        setTimeout(() => {
          updateQuantitiesAndTotals(areaPerFloor);
        }, 500);
      } else {
        throw new Error(result.message || 'Unknown error');
      }
    } catch (error) {
      console.error('Error updating allocation types:', error);
      showAlert('Error updating allocation types: ' + error.message, 'danger');
      throw error; // Re-throw to be caught by the caller
    } finally {
      // Clear processing flags for these spaces
      switchesToProcess.forEach(item => {
        processingSpaceIds.delete(item.spaceId);
      });
    }
  }
  
  function transformToAdvancedListItem(listItem) {
    // Get necessary attributes
    const spaceName = listItem.querySelector('.twoThirdP').textContent.trim();
    const spaceId = listItem.getAttribute('space-id');
    const category = listItem.getAttribute('category');
    
    // Get the current structure of the allocation display element
    const allocationDisplay = listItem.querySelector('.row.halfP, .col-6');
    
    // Create the composition input structure
    const compositionColumn = document.createElement('div');
    compositionColumn.className = 'col-xxl-3 col-lg-4 col-5';
    compositionColumn.innerHTML = `
      <div class="input-group mx-auto">
        <input min="0" max="100" step="1" type="number" 
               class="form-control text-end composition-input"
               value="0"
               aria-label="Composition Percentage"
               category="${category}">
        <span class="input-group-text px-2">%</span>
      </div>
    `;
    
    // Replace the allocation display with the composition input
    if (allocationDisplay) {
      allocationDisplay.parentNode.replaceChild(compositionColumn, allocationDisplay);
    } else {
      // If structure is different, recreate the entire content
      const rowDiv = listItem.querySelector('.row.align-items-center');
      if (rowDiv) {
        rowDiv.innerHTML = `
          <div class="col-auto pe-0">
            <div class="form-check form-switch">
              <input class="form-check-input allocationTypeSwitch" type="checkbox" role="switch" 
                     status="advanced" space-id="${spaceId}" category="${category}" checked>
            </div>
          </div>
          <div class="col ps-2 my-auto twoThirdP">${spaceName}</div>
          <div class="col-xxl-3 col-lg-4 col-5">
            <div class="input-group mx-auto">
              <input min="0" max="100" step="1" type="number" 
                     class="form-control text-end composition-input"
                     value="0"
                     aria-label="Composition Percentage"
                     category="${category}">
              <span class="input-group-text px-2">%</span>
            </div>
          </div>
        `;
      }
    }
  }
  
  function transformToStandardListItem(listItem) {
    // Get necessary attributes
    const spaceName = listItem.querySelector('.twoThirdP').textContent.trim();
    const spaceId = listItem.getAttribute('space-id');
    const category = listItem.getAttribute('category');
    const allocationInfo = listItem.getAttribute('allocation-info') || "Missing allocation info";
    
    // Get the composition input column
    const compositionColumn = listItem.querySelector('.col-xxl-3, .col-lg-4, .col-5');
    
    // Create allocation description display
    const allocationDisplay = document.createElement('div');
    allocationDisplay.className = 'col-6';
    allocationDisplay.innerHTML = `
      <div class="row halfP text-end me-1">
        <div class="px-0"><strong>Primary:</strong> ${allocationInfo}</div>
      </div>
    `;
    
    // Replace the composition input with the allocation display
    if (compositionColumn) {
      compositionColumn.parentNode.replaceChild(allocationDisplay, compositionColumn);
    } else {
      // If structure is different, recreate the entire content
      const rowDiv = listItem.querySelector('.row.align-items-center');
      if (rowDiv) {
        rowDiv.innerHTML = `
          <div class="col-auto pe-0">
            <div class="form-check form-switch">
              <input class="form-check-input allocationTypeSwitch" type="checkbox" role="switch" 
                     status="standard" space-id="${spaceId}" category="${category}">
            </div>
          </div>
          <div class="col ps-2 my-auto twoThirdP">${spaceName}</div>
          <div class="col-6">
            <div class="row halfP text-end me-1">
              <div class="px-0"><strong>Primary:</strong> ${primaryAllocation}</div>
            </div>
          </div>
        `;
      }
    }
  }
  
  async function processCompositionChanges() {
    // Validate composition inputs before processing
    if (!validateInputs('composition-input')) {
      // If validation fails, don't proceed with the PUT request
      compositionChangeQueue = []; // Clear the queue anyway
      unlockInputs("composition-input");
      return; // Exit the function early
    }

    const compositionsToProcess = [...compositionChangeQueue];
    compositionChangeQueue = []; // Clear the queue
    
    // Group by category for batch updates
    const compositionsByCategory = {};
    compositionsToProcess.forEach(item => {
      if (!compositionsByCategory[item.category]) {
        compositionsByCategory[item.category] = [];
      }
      compositionsByCategory[item.category].push({
        spaceId: item.spaceId,
        value: item.value
      });
    });
    
    // Show alert
    showAlert('Updating composition values...', 'primary', true);
    
    try {
      // Process each category batch
      for (const [category, compositions] of Object.entries(compositionsByCategory)) {
        // Make the actual API call
        const response = await fetch(`/api/scenarios/${scenarioId}/updateCompositions`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest'
          },
          body: JSON.stringify({ 
            category,
            compositions
          })
        });
        
        if (!response.ok) {
          throw new Error(`Server returned ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        
        if (!result.success) {
          throw new Error(result.message || 'Unknown error');
        } else {
          // Add setTimeout to call updateQuantitiesAndTotals after PUT request
          setTimeout(() => {
            updateQuantitiesAndTotals(areaPerFloor);
          }, 500);
        }
      }
      
      // Update the cumulative composition totals in the UI
      updateCompositionTotals();
      
      showAlert('Composition values updated successfully', 'success');
    } catch (error) {
      console.error('Error updating composition values:', error);
      showAlert('Error updating compositions: ' + error.message, 'danger');
      throw error; // Re-throw to be caught by the caller
    }
  }
  
  function updateCompositionTotals() {
    const warning = document.getElementById("workpointActionNeeded")
    let needsWarning = false;
    
    // For each category, recalculate the cumulative composition total
    document.querySelectorAll('.cumulativeComposition').forEach(totalElement => {
      const category = totalElement.getAttribute('category');
      const inputs = document.querySelectorAll(`.composition-input[category="${category}"]`);
      
      const numInputs = inputs.length;

      let total = 0;
      inputs.forEach(input => {
        total += parseInt(input.value) || 0;
      });
      
      totalElement.textContent = `Total: ${total}%`;
      


      // Highlight if not 100%
      if (total !== 100 && planningMethodology === 'Advanced' && numInputs > 0) {
        console.log("Action needed!")
        totalElement.classList.add('text-danger');

        needsWarning = true;
      } else {
        totalElement.classList.remove('text-danger');
        warning.classList.add("d-none")
      }
    });

    if (needsWarning) {
      warning.classList.remove("d-none")
    } else {
      warning.classList.add("d-none")
    }
  }
  
  function checkEmptyContainers() {
    document.querySelectorAll('.advancedContainer').forEach(container => {
      const category = container.getAttribute('category');
      const totalElement = document.querySelector(`.cumulativeComposition[category="${category}"]`);
      
      // Check if there are any items in the container
      const hasItems = container.querySelectorAll('li').length > 0;
      
      // Hide/show the total based on whether there are items
      if (totalElement) {
        if (hasItems) {
          totalElement.style.display = '';
        } else {
          totalElement.style.display = 'none';
        }
      }
    });
  }

  const updateAllocationInfo = (space) => {
    const spaceCard = document.getElementById(`space-${space._id}`);
  
    const allocationMethod = space.allocationMethod
    const allocationInfoSection = spaceCard.querySelector(".allocationDescription")
  
    if (allocationMethod === 'Advanced') {
      allocationInfoSection.innerText = `${space.composition}% of ${space.category} workpoints will be a ${space.name}`
    } else {
      if (space.usePrimary === true) {
        allocationInfoSection.innerHTML = `${space.primaryAllocationDescription}`
      } else {
        allocationInfoSection.innerHTML = `${space.alternativeAllocationDescription}`
      }
    }
  
    // console.log("Allocation Type: ", space.allocationMethod)
  
    // console.log("Space Card: ", spaceCard);
  }
  
  const grabSpace = async (spaceId) => {
    const response = await fetch(`/api/${scenarioId}/spaces/${spaceId}`);
    const space = await response.json();
    return space;
  }
  
  const updateSpaceCardAllocationInfo = async (spaceId) => {
    const space = await grabSpace(spaceId);
    updateAllocationInfo(space);
  }
  
  // Function to validate numeric input fields and set defaults if blank
  function validateInputs(inputSelector) {
    let isValid = true;
    const inputs = document.querySelectorAll(`.${inputSelector}`);
    
    inputs.forEach(input => {
      // Check if input is empty or NaN
      if (input.type === "number") {
        if (input.value.trim() === '' || isNaN(parseFloat(input.value))) {
          // Set default value to 100
          input.style.backgroundColor = "#ED4337"
          input.style.color = "white"
          isValid = false;
        } else {
          // Set default value to 100
          input.style.backgroundColor = "white"
          input.style.color = "black"
        }
      }       
    });
    
    // Show alert if any inputs were invalid
    if (!isValid) {
      showAlert("Empty inputs were set to default value (100).", "warning");
    }
    
    return isValid;
  }

  // Make all spaces for a category standard
  function makeAllStandard(category) {
    const advancedContainer = document.querySelector(`.advancedContainer[category="${category}"]`);
    const standardContainer = document.querySelector(`.standardContainer[category="${category}"]`);

    advancedContainer.querySelectorAll('li').forEach(listItem => {
      const switchInput = listItem.querySelector('.allocationTypeSwitch');
     
      // Change Switch Itself
      switchInput.checked = false;
      
      // Set status of switch
      switchInput.setAttribute('status', 'standard');

      // Disable
      switchInput.disabled = true

      advancedContainer.removeChild(listItem);      
       
      // Transform the list item structure to standard
      transformToStandardListItem(listItem);      

      standardContainer.appendChild(listItem); 
    })

    document.querySelector(`.cumulativeComposition[category="${category}"]`).classList.add("d-none")
  }
  
  function showCollapse(category, show = true) {
    console.log("Hit show collapse")

    const toggles = document.querySelector(`.toggles[space-category="${category}"]`);
    const collapse = document.querySelector(`.collapse[category="${category}"]`)
    const icon = toggles.querySelector(".toggle-icon")

    if (show === true) {
      toggles.setAttribute("status", "open");
      toggles.setAttribute("area-expanded", "true");
      toggles.classList.remove("collapsed");
      collapse.classList.add("show");
      icon.classList.add("rotated-90")
    } else {
      toggles.setAttribute("status", "closed");
      toggles.setAttribute("area-expanded", "false");
      toggles.classList.add("collapsed");
      collapse.classList.remove("show");
      icon.classList.remove("rotated-90")
    }
  }
 
