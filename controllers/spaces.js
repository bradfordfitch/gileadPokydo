const mongoose = require('mongoose');

const { Scenario, Project, Space } = require("../models/project");
const calculator = require("./calculator");

module.exports.deleteSpace = async (req, res) => {
  const { projectId, scenarioId, spaceId } = req.params;
  console.log("HIT DELETE");
  try {
    // Find the scenario
    const scenario = await Scenario.findById(scenarioId);
    const project = await Project.findById(projectId)

    if (!scenario) {
      return res.status(404).send("Scenario not found");
    }

    // Find the index of the space in the spaces array
    const spaceIndex = scenario.spaces.findIndex(
      (space) => space._id.toString() === spaceId
    );

    if (spaceIndex === -1) {
      return res.status(404).send("Space not found");
    }

    // Remove the space from the spaces array
    scenario.spaces.splice(spaceIndex, 1);

    // Save the scenario
    await scenario.save();

    await calculator.updateCategoryOrder(scenarioId);

    if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
      console.log("This is an ajax delete of space")
      // Return a JSON response for AJAX request
      return res.json({ success: true });
    } else {
      req.flash('success', 'Space successfully deleted')
      if (project.master) {
        if (scenario.master === true) {
          if (project.unitOfMeasurement === 'Square Feet') {
            return res.redirect(`/user/assumptions/default/squareFeet`);
          }
          if (project.unitOfMeasurement === 'Square Meters') {
            return res.redirect(`/user/assumptions/default/squareMeters`);
          }
        }
        return res.redirect(`/user/assumptions/presets/${scenarioId}`);
      }
      
  
      if (scenario.flow === "Headcount") {
        return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions`);
      } else {
        return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/area`);
      }
    }

  } catch (error) {
    console.error("Error deleting space:", error);
    res.status(500).send("An error occurred while deleting the space");
  }
};

const currentAllocation = (space, scenario) => {
  if (space.usePrimary) {
    return space.primaryAllocation;
  } else {
    return space.alternativeAllocation;
  }
};

const calcRounding = (raw, round) => {
  if (round === "Up") {
    return Math.ceil(raw)
  } else if (round === "Nearest") {
    return Math.round(raw)
  } else if (round === "Down") {
    return Math.floor(raw)
  } else {
    return Math.round(raw)
  }
}

module.exports.calcIndividualSpaceQty = (scenario) => {
  scenario.summaryStats.workstations.assigned = 0;
  scenario.summaryStats.workstations.shared = 0;
  scenario.summaryStats.workstations.all = 0;
  scenario.summaryStats.offices.assigned = 0
  scenario.summaryStats.offices.shared = 0;
  scenario.summaryStats.offices.all = 0;

  const { departments } = scenario;
  departments.forEach(department => {
    scenario.summaryStats.workstations.assigned += department.seats.workstations.assigned
    scenario.summaryStats.workstations.shared += department.seats.workstations.shared
    scenario.summaryStats.workstations.all += department.seats.workstations.total
    scenario.summaryStats.offices.assigned += department.seats.offices.assigned
    scenario.summaryStats.offices.shared += department.seats.offices.shared
    scenario.summaryStats.offices.all += department.seats.offices.total
  })
}

const calculateTotalIndividualSeats = (scenario) => {
  // console.log("*******************************")
  // console.log("Calculating total individual seats:")
  let total = 0;
  scenario.departments.forEach(d => {
    if (d.seats) {
      // console.log("+ ", d.seats.workstations.total, " workstations | +", d.seats.workstations.total, " offices")
      total += (d.seats.workstations.total + d.seats.offices.total)
    } else {
      total += d.qtyIndividualSeats
    }
  })
  // console.log("TOTAL: ", total)
  return total;
}

const calculateSharingPopulation = (scenario) => {
  let total = 0;
  scenario.departments.forEach(d => {
    total += d.sharingPopulation
  })
  return total;
}

const getAllocationUnitValue = (space, scenario) => {
    const totalIndividualSeats = calculateTotalIndividualSeats(scenario);
    const sharingPopulation = calculateSharingPopulation(scenario);
    // const totalIndividualSeats = await scenario.calculateTotalIndividualSeats();
    // const sharingPopulation = await scenario.calculateSharingPopulation();
    let allocationUnitValue;

    const allocationUnit = space.usePrimary
      ? space.primaryAllocation.allocationUnit
      : space.alternativeAllocation.allocationUnit;

    switch (allocationUnit) {
      case "individual seats":
        allocationUnitValue = totalIndividualSeats;
        break;
      case "headcount":
        allocationUnitValue = scenario.planningPopulation;
        break;
      case "sharing population":
        allocationUnitValue = sharingPopulation;
        break;
      case "building":
        allocationUnitValue = 1;
        break;
      case "floors":
        allocationUnitValue = scenario.designAssumptions.numFloors;
        break;
      case "specific departments":
        let specificDepartmentsTotal = 0;
        if (space.usePrimary === true) {
          if (space.primaryAllocation.specificDepartments) {
            if (space.primaryAllocation.specificDepartments.length > 0) {
              const { specificDepartments } = space.primaryAllocation
              specificDepartments.forEach(departmentId => {
                const department = scenario.departments.find(dept => dept.id === departmentId);
                if (department) {
                  specificDepartmentsTotal += department.planningHeadcount
                }
              })
            }
          }         
        } else {
          if (space.alternativeAllocation.specificDepartments) {
            if (space.alternativeAllocation.specificDepartments.length > 0) {
              const { specificDepartments } = space.alternativeAllocation
              specificDepartments.forEach(departmentId => {
                const department = scenario.departments.find(dept => dept.id === departmentId);
                if (department) {
                  specificDepartmentsTotal += department.planningHeadcount
                }
              })
            }
          }  
        }
        allocationUnitValue = specificDepartmentsTotal;
        break;
      default:
        throw new Error(`Unknown allocation unit: ${allocationUnit}`);
    }
    return allocationUnitValue;
};

const calcCollabSpace = (space, individualSeats, targetCollaborationRatio, percentEnclosedCollaboration, collaborationAllocation, scenario) => {
  if (collaborationAllocation === "Target Collaboration Ratio") {
    const composition  = space.composition > 0 ? space.composition : 0;
    const percentOpenCollaboration = (1 - percentEnclosedCollaboration / 100);
    if (space.openEnclosed === "Enclosed") {
      return Math.max(1,Math.round(individualSeats * targetCollaborationRatio * (percentEnclosedCollaboration/100) * (composition / 100) / space.seats))
    } else {
      return Math.max(1,Math.round(individualSeats * targetCollaborationRatio * percentOpenCollaboration * (composition / 100) / space.seats))
    }
  } else {
    const allocation = currentAllocation(space, scenario); // Determine which allocation to use
    const allocationUnitValue = getAllocationUnitValue(space, scenario); // Pass scenarioId if needed
    let initialQty = calcRounding(allocation.multiplier * allocationUnitValue, allocation.round);
    if (initialQty === 0) {
      initialQty = 1;
    }
    return initialQty;
  }
}

module.exports.getInitialQty = async (spaces, scenario) => {
  // if (spaces.length < 10) {

  //   const scenarioSpaces = scenario.spaces.filter(space => {
  //     return space.category === spaces[0].category
  //   })
    
  // } 
  
  const individualSeats = calculateTotalIndividualSeats(scenario);
  
  scenario.collaborationInfo.meetingRooms.targeting = Math.round(individualSeats * scenario.designAssumptions.targetCollaborationRatio * (scenario.designAssumptions.percentEnclosedCollaboration / 100));
  scenario.collaborationInfo.openCollaboration.targeting = Math.round(individualSeats * scenario.designAssumptions.targetCollaborationRatio * (1 - scenario.designAssumptions.percentEnclosedCollaboration / 100));
  scenario.collaborationInfo.total.targeting = scenario.collaborationInfo.meetingRooms.targeting + scenario.collaborationInfo.openCollaboration.targeting; 
  
  // Calculate collaboration space quantities after individual space quantities calculations
  const collaborationSpace = spaces.filter((space) => {
    return space.category === "Collaboration"  && space.onByDefault === true;
  });

  collaborationSpace.forEach((space) => {
    space.qty.initialQty = calcCollabSpace(space,
      individualSeats,
      scenario.designAssumptions.targetCollaborationRatio,
      scenario.designAssumptions.percentEnclosedCollaboration,
      scenario.designAssumptions.collaborationAllocation, 
      scenario)

    if (space.openEnclosed === "Enclosed") {
      scenario.collaborationInfo.meetingRooms.actual += space.finalQty * space.seats
      scenario.collaborationInfo.total.actual += space.finalQty * space.seats
      scenario.summaryStats.meetingRooms.settings += space.finalQty
      scenario.summaryStats.meetingRooms.seats += space.finalQty * space.seats
    } else {
      scenario.collaborationInfo.openCollaboration.actual += space.qty.initialQty * space.seats
      scenario.collaborationInfo.total.actual += space.qty.initialQty * space.seats
      scenario.summaryStats.openCollabs.settings += space.finalQty
      scenario.summaryStats.openCollabs.seats += space.finalQty * space.seats
    }
  }) 

  for (const space of spaces) {
    space.qty = space.qty || {}; // Ensure that the qty object exists
    if (space.category !== "Individual" && space.category !== "Collaboration" && space.onByDefault) {
      const allocation = currentAllocation(space); // Determine which allocation to use
      const allocationUnitValue = getAllocationUnitValue(space, scenario); 
      space.qty.initialQty = calcRounding(allocation.multiplier * allocationUnitValue, allocation.round);
    } else if (space.category !== "Individual" && space.category !== "Collaboration") {
      space.qty.initialQty = 0;
      space.qty.escalations = 0; 
    }
    
  }
  

  // scenario.markModified("spaces");
  // await scenario.save();
  const MAX_RETRIES = 5; // Max number of retry attempts
  let attempt = 0;

  const retryDelay = (attempt) => new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 100)); // Exponential backoff

  while (attempt < MAX_RETRIES) {
    try {
      console.log("Trying to save")
      scenario.markModified("spaces");
      await scenario.save(); // Attempt to save the scenario
      console.log("Saved")
      break; // Exit loop if save is successful
    } catch (error) {
      if (error instanceof mongoose.Error.VersionError && attempt < MAX_RETRIES - 1) {
        console.log(`Retrying after delay... Attempt ${attempt + 1}`);
        await retryDelay(attempt); // Wait before retrying
        console.log(`Reloading document: ${scenario._id}`);
        scenario = await Scenario.findById(scenario._id); // Reload the document
        console.log('Document reloaded');
        // Reapply any necessary transformations to the scenario object here
      } else {
        // Handle other errors or if max retry attempts are reached
        throw error;
      }
    }
    attempt++;
  }

};
