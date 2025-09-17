// Area Controller - Modularized Version
const { Scenario } = require("../models/project");

// ==================== MAIN FUNCTION ====================

const solveForHeadcount = async (scenarioId) => {
  let dynamicHeadcount = 1;
  let dynamicArea = 0;

  const scenario = await Scenario.findById(scenarioId);
  const targetArea = scenario.targetArea.area;

  const { spaces } = scenario;
  const noIndividual = spaces.filter(space => space.category != "Individual");
  const turnedOnSpaces = getSpaces(noIndividual);
  const turnedOffSpaces = getTurnedOffSpaces(spaces);
  const allOtherSpaces = turnedOnSpaces.filter(space => space.category != 'Individual' && space.category != 'Collaboration')
  const { percentAssigned, dsr, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;
  const { designAssumptions } = scenario;

  const planningMethodology = scenario.designAssumptions.planningMethodology;

  // Setup for GUI
  const uniqueCategories = Array.from(new Set(spaces.map(space => space.category)));
  const categoriesWithAllOff = uniqueCategories.filter(category => 
    spaces
      .filter(space => space.category === category)
      .every(space => space.onByDefault === false)
  );

  const meetingRooms = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Enclosed')
  const openCollab = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Open')
  const programHelper = organizeSpaces(turnedOnSpaces);

  // Initialize allocation units
  let allocationUnits = {
    'individual seats': 0,
    'headcount': dynamicHeadcount,
    'sharing population': 0,
    'building': 1,
    'floors': scenario.designAssumptions.numFloors,
    'specific departments': 0
  }

  const workstationSize = defaultWorkstation.size.size;
  const officeSize = defaultOffice.size.size;

  // Find the right headcount
  while (dynamicArea < targetArea) {
    let planningPopulation = planningMethodology === "Advanced" ? 
      Math.round(dynamicHeadcount * scenario.designAssumptions.planningShowUpRate / 100) : 0;

    const spaceCalculation = calculateAllSpaces(
      scenario,
      dynamicHeadcount,
      allocationUnits,
      planningPopulation,
      turnedOnSpaces,
      allOtherSpaces,
      false // not final calculation
    );

    dynamicArea = spaceCalculation.totalRentable;
    allocationUnits = spaceCalculation.allocationUnits;

    if (dynamicArea < targetArea) {
      dynamicHeadcount += 1;
      allocationUnits['headcount'] = dynamicHeadcount;
    }
  }

  // Adjust headcount to not exceed target
  if (dynamicHeadcount > 2) {
    dynamicHeadcount -= 2;
  } else {
    dynamicHeadcount = Math.max(1, dynamicHeadcount - 1);
  }

  // Final calculation with correct headcount
  allocationUnits['headcount'] = dynamicHeadcount;
  let planningPopulation = planningMethodology === "Advanced" ? 
    Math.round(dynamicHeadcount * scenario.designAssumptions.planningShowUpRate / 100) : 0;

  const finalCalculation = calculateAllSpaces(
    scenario,
    dynamicHeadcount,
    allocationUnits,
    planningPopulation,
    turnedOnSpaces,
    allOtherSpaces,
    true // final calculation
  );

  // Update scenario with final results
  await updateScenarioWithFinalResults(
    scenario,
    finalCalculation,
    dynamicHeadcount,
    turnedOnSpaces,
    turnedOffSpaces
  );

  await scenario.save();

  // Return formatted data
  return {
    "turnedOnSpaces": turnedOnSpaces,
    "turnedOffSpaces": turnedOffSpaces,
    "workstations": finalCalculation.workstations,
    "offices": finalCalculation.offices,
    "meetingRooms": {
      "array": meetingRooms,
      "seatTarget": Math.round(finalCalculation.individualSeats * designAssumptions.targetCollaborationRatio * designAssumptions.percentEnclosedCollaboration / 100),
      "qty": finalCalculation.collabResult.meetingRooms.qty,
      "seats": finalCalculation.collabResult.meetingRooms.seats
    },
    "openCollab": {
      "array": openCollab,
      "seatTarget": Math.round(finalCalculation.individualSeats * designAssumptions.targetCollaborationRatio) - Math.round(finalCalculation.individualSeats * designAssumptions.targetCollaborationRatio * designAssumptions.percentEnclosedCollaboration / 100),
      "qty": finalCalculation.collabResult.openCollabs.qty,
      "seats": finalCalculation.collabResult.openCollabs.seats
    },
    "programHelper": programHelper,
    "categoriesWithAllOff": categoriesWithAllOff
  }
}

// ==================== SPACE CALCULATION ORCHESTRATOR ====================

function calculateAllSpaces(scenario, dynamicHeadcount, allocationUnits, planningPopulation, turnedOnSpaces, allOtherSpaces, isFinal) {
  const { designAssumptions, spaces } = scenario;
  
  // Reset totals
  let totalNet = 0;
  let totalUsable = 0;
  let totalRentable = 0;

  // Calculate individual space
  const individualResult = calculateIndividualSpaceComplete(
    scenario,
    dynamicHeadcount,
    isFinal
  );

  totalNet += individualResult.net;
  totalUsable += individualResult.usable;
  totalRentable += individualResult.rentable;

  // Update allocation units with individual results
  allocationUnits['individual seats'] = individualResult.individualSeats;
  allocationUnits['sharing population'] = individualResult.sharingPopulation;

  // Calculate collaboration space
  const collabResult = calcCollabSpaces(
    turnedOnSpaces,
    individualResult.individualSeats,
    designAssumptions,
    allocationUnits,
    scenario
  );

  totalNet += collabResult.net;
  totalUsable += collabResult.usable;
  totalRentable += collabResult.collaborationSpace;

  // Calculate other spaces
  const otherResult = calculateOtherSpaces(
    allOtherSpaces,
    allocationUnits,
    scenario,
    planningPopulation
  );

  totalNet += otherResult.net;
  totalUsable += otherResult.usable;
  totalRentable += otherResult.rentable;

  return {
    individualSeats: individualResult.individualSeats,
    individualNet: individualResult.net,
    individualUsable: individualResult.usable,
    individualRentable: individualResult.rentable,
    workstations: individualResult.workstations,
    offices: individualResult.offices,
    collabResult: collabResult,
    otherResult: otherResult,
    totalNet: totalNet,
    totalUsable: totalUsable,
    totalRentable: totalRentable,
    allocationUnits: allocationUnits
  };
}

// ==================== INDIVIDUAL SPACE CALCULATION ====================

function calculateIndividualSpaceComplete(scenario, dynamicHeadcount, isFinal) {
  const { designAssumptions, spaces } = scenario;
  const { percentAssigned, dsr, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;
  
  let individualSeats = 0;
  let individualSpace = 0;
  let individualNet = 0;
  let individualUsable = 0;
  let sharingPopulation = 0;

  let assignedWorkstationsObject = {totalQty: 0, spaces: []};
  let sharedWorkstationsObject = {totalQty: 0, spaces: []};
  let assignedOfficesObject = {totalQty: 0, spaces: []};
  let sharedOfficesObject = {totalQty: 0, spaces: []};

  if (designAssumptions.individualAllocation === "Standard") {
    const result = calculateStandardIndividual(
      dynamicHeadcount,
      percentAssigned,
      assignedPercentEnclosed,
      dsr,
      sharedPercentEnclosed,
      defaultWorkstation,
      defaultOffice,
      designAssumptions,
      isFinal,
      scenario
    );
    
    individualSeats = result.individualSeats;
    individualSpace = result.individualSpace;
    individualNet = result.individualNet;
    individualUsable = result.individualUsable;
    sharingPopulation = result.sharingPopulation;
    assignedWorkstationsObject = result.assignedWorkstationsObject;
    sharedWorkstationsObject = result.sharedWorkstationsObject;
    assignedOfficesObject = result.assignedOfficesObject;
    sharedOfficesObject = result.sharedOfficesObject;
    
  } else {
    const result = calculateAdvancedIndividual(
      dynamicHeadcount,
      percentAssigned,
      dsr,
      spaces,
      designAssumptions,
      isFinal,
      scenario
    );
    
    individualSeats = result.individualSeats;
    individualSpace = result.individualSpace;
    individualNet = result.individualNet;
    individualUsable = result.individualUsable;
    sharingPopulation = result.sharingPopulation;
    assignedWorkstationsObject = result.assignedWorkstationsObject;
    sharedWorkstationsObject = result.sharedWorkstationsObject;
    assignedOfficesObject = result.assignedOfficesObject;
    sharedOfficesObject = result.sharedOfficesObject;
  }

  return {
    individualSeats,
    net: individualNet,
    usable: individualUsable,
    rentable: individualSpace,
    sharingPopulation,
    workstations: {
      assigned: assignedWorkstationsObject,
      shared: sharedWorkstationsObject
    },
    offices: {
      assigned: assignedOfficesObject,
      shared: sharedOfficesObject
    }
  };
}

function calculateStandardIndividual(dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed, defaultWorkstation, defaultOffice, designAssumptions, isFinal, scenario) {
  const workstationSize = defaultWorkstation.size.size;
  const officeSize = defaultOffice.size.size;
  
  let individualSeatsObject = getIndividualSeats(dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed);
  
  let assignedWorkstations = individualSeatsObject.workstations.assigned;
  let sharedWorkstations = individualSeatsObject.workstations.shared;
  let assignedOffices = individualSeatsObject.offices.assigned;
  let sharedOffices = individualSeatsObject.offices.shared;
  
  let individualSeats = assignedWorkstations + sharedWorkstations + assignedOffices + sharedOffices;
  let sharingPopulation = dynamicHeadcount - assignedWorkstations - assignedOffices;
  
  let assignedWorkstationsObject = {totalQty: assignedWorkstations, spaces: []};
  assignedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: assignedWorkstations });
  
  let sharedWorkstationsObject = {totalQty: sharedWorkstations, spaces: []};
  sharedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: sharedWorkstations });
  
  let assignedOfficesObject = {totalQty: assignedOffices, spaces: []};
  assignedOfficesObject.spaces.push({ object: defaultOffice, qty: assignedOffices });
  
  let sharedOfficesObject = {totalQty: sharedOffices, spaces: []};
  sharedOfficesObject.spaces.push({ object: defaultOffice, qty: sharedOffices });
  
  let individualSpace = 0;
  individualSpace += (assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
  individualSpace += (assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
  
  let individualNet = (assignedWorkstations + sharedWorkstations) * workstationSize + (assignedOffices + sharedOffices) * officeSize;
  let individualUsable = ((assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100)) + 
                        ((assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100));
  
  if (isFinal && scenario) {
    scenario.summaryStats.workstations.assigned = assignedWorkstations;
    scenario.summaryStats.workstations.shared = sharedWorkstations;
    scenario.summaryStats.workstations.all = assignedWorkstations + sharedWorkstations;
    scenario.summaryStats.offices.assigned = assignedOffices;
    scenario.summaryStats.offices.shared = sharedOffices;
    scenario.summaryStats.offices.all = assignedOffices + sharedOffices;
  }
  
  return {
    individualSeats,
    individualSpace,
    individualNet,
    individualUsable,
    sharingPopulation,
    assignedWorkstationsObject,
    sharedWorkstationsObject,
    assignedOfficesObject,
    sharedOfficesObject
  };
}

function calculateAdvancedIndividual(dynamicHeadcount, percentAssigned, dsr, spaces, designAssumptions, isFinal, scenario) {
  let individualSeats = 0;
  let individualSpace = 0;
  let individualNet = 0;
  let individualUsable = 0;
  let sharingPopulation = 0;
  
  let assignedWorkstationsObject = {totalQty: 0, spaces: []};
  let sharedWorkstationsObject = {totalQty: 0, spaces: []};
  let assignedOfficesObject = {totalQty: 0, spaces: []};
  let sharedOfficesObject = {totalQty: 0, spaces: []};
  
  const workstationsWithAssignedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.assignedComposition > 0);
  const workstationsWithSharedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.sharedComposition > 0);
  const officesWithAssignedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.assignedComposition > 0);
  const officesWithSharedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.sharedComposition > 0);
  
  let assignedPopulation, assignedSeats, sharedSeats;
  
  if (percentAssigned === 100) {
    assignedPopulation = dynamicHeadcount;
    assignedSeats = dynamicHeadcount;
    sharingPopulation = 0;
    sharedSeats = 0;
    
    // Process assigned workstations
    workstationsWithAssignedComposition.forEach(space => {
      const composition = space.individualComposition.assignedComposition;
      const qty = Math.round(composition / 100 * assignedSeats);
      
      individualSeats += qty;
      assignedWorkstationsObject.totalQty += qty;
      assignedWorkstationsObject.spaces.push({ object: space, qty: qty });
      
      individualNet += space.size.size * qty;
      individualUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100);
      individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      
      if (isFinal && scenario) {
        scenario.summaryStats.workstations.assigned += qty;
      }
    });
    
    // Process assigned offices
    officesWithAssignedComposition.forEach(space => {
      const composition = space.individualComposition.assignedComposition;
      const qty = Math.round(composition / 100 * assignedSeats);
      
      individualSeats += qty;
      assignedOfficesObject.totalQty += qty;
      assignedOfficesObject.spaces.push({ object: space, qty: qty });
      
      individualNet += space.size.size * qty;
      individualUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100);
      individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      
      if (isFinal && scenario) {
        scenario.summaryStats.offices.assigned += qty;
      }
    });
    
  } else {
    assignedPopulation = Math.ceil(dynamicHeadcount * percentAssigned / 100);
    sharingPopulation = dynamicHeadcount - assignedPopulation;
    assignedSeats = assignedPopulation;
    sharedSeats = Math.round(sharingPopulation / dsr);
    
    // Process all four types
    workstationsWithAssignedComposition.forEach(space => {
      const composition = space.individualComposition.assignedComposition / 100;
      const qty = Math.round(composition * assignedSeats);
      
      individualSeats += qty;
      assignedWorkstationsObject.totalQty += qty;
      assignedWorkstationsObject.spaces.push({ object: space, qty: qty });
      
      individualNet += space.size.size * qty;
      individualUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100);
      individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      
      if (isFinal && scenario) {
        scenario.summaryStats.workstations.assigned += qty;
      }
    });
    
    officesWithAssignedComposition.forEach(space => {
      const composition = space.individualComposition.assignedComposition / 100;
      const qty = Math.round(composition * assignedSeats);
      
      individualSeats += qty;
      assignedOfficesObject.totalQty += qty;
      assignedOfficesObject.spaces.push({ object: space, qty: qty });
      
      individualNet += space.size.size * qty;
      individualUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100);
      individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      
      if (isFinal && scenario) {
        scenario.summaryStats.offices.assigned += qty;
      }
    });
    
    workstationsWithSharedComposition.forEach(space => {
      const composition = space.individualComposition.sharedComposition / 100;
      const qty = Math.round(composition * sharedSeats);
      
      individualSeats += qty;
      sharedWorkstationsObject.totalQty += qty;
      sharedWorkstationsObject.spaces.push({ object: space, qty: qty });
      
      individualNet += space.size.size * qty;
      individualUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100);
      individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      
      if (isFinal && scenario) {
        scenario.summaryStats.workstations.shared += qty;
      }
    });
    
    officesWithSharedComposition.forEach(space => {
      const composition = space.individualComposition.sharedComposition / 100;
      const qty = Math.round(composition * sharedSeats);
      
      individualSeats += qty;
      sharedOfficesObject.totalQty += qty;
      sharedOfficesObject.spaces.push({ object: space, qty: qty });
      
      individualNet += space.size.size * qty;
      individualUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100);
      individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      
      if (isFinal && scenario) {
        scenario.summaryStats.offices.shared += qty;
      }
    });
  }
  
  if (isFinal && scenario) {
    scenario.summaryStats.workstations.all = scenario.summaryStats.workstations.assigned + scenario.summaryStats.workstations.shared;
    scenario.summaryStats.offices.all = scenario.summaryStats.offices.assigned + scenario.summaryStats.offices.shared;
  }
  
  return {
    individualSeats,
    individualSpace,
    individualNet,
    individualUsable,
    sharingPopulation,
    assignedWorkstationsObject,
    sharedWorkstationsObject,
    assignedOfficesObject,
    sharedOfficesObject
  };
}

// ==================== OTHER SPACES CALCULATION ====================

function calculateOtherSpaces(allOtherSpaces, allocationUnits, scenario, planningPopulation) {
  const { designAssumptions } = scenario;
  let net = 0;
  let usable = 0;
  let rentable = 0;
  const categorySeatTotals = new Map();
  
  allOtherSpaces.forEach(space => {
    getQuantity(space, allocationUnits, true, scenario, planningPopulation);
    const finalQty = space.qty.initialQty + space.qty.escalations;
    const size = getSize(space, allocationUnits);
    const circulation = space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation;
    
    net += finalQty * size;
    usable += finalQty * size / (1 - circulation / 100);
    rentable += finalQty * size / (1 - circulation / 100) * (1 + designAssumptions.lossFactor / 100);
    
    if (space.seats) {
      const seatTotal = space.seats * finalQty;
      if (categorySeatTotals.has(space.category)) {
        categorySeatTotals.set(space.category, categorySeatTotals.get(space.category) + seatTotal);
      } else {
        categorySeatTotals.set(space.category, seatTotal);
      }
    }
  });
  
  return { net, usable, rentable, categorySeatTotals };
}

// ==================== UPDATE SCENARIO ====================

async function updateScenarioWithFinalResults(scenario, finalCalculation, dynamicHeadcount, turnedOnSpaces, turnedOffSpaces) {
  scenario.dynamicHeadcount = dynamicHeadcount;
  scenario.dynamicArea = finalCalculation.totalRentable;
  scenario.sharingPopulation = finalCalculation.allocationUnits['sharing population'];
  scenario.dynamicSeats = finalCalculation.individualSeats;
  
  scenario.totalArea.net = finalCalculation.totalNet;
  scenario.totalArea.usable = finalCalculation.totalUsable;
  scenario.totalArea.rentable = finalCalculation.totalRentable;
  
  // Update workpoints
  updateWorkpoints(
    scenario,
    finalCalculation.individualSeats,
    finalCalculation.collabResult,
    finalCalculation.otherResult.categorySeatTotals
  );
  
  // Update category totals
  updateCategoryTotals(
    scenario,
    finalCalculation,
    turnedOnSpaces,
    finalCalculation.allocationUnits
  );
  
  // Process turned off spaces with variable sizes
  turnedOffSpaces.forEach(space => {
    if (space.size.fixed === false) {
      getSize(space, finalCalculation.allocationUnits);
    }
  });
  
  scenario.markModified("spaces");
  scenario.markModified("workpoints");
  scenario.markModified("categoryTotals");
}

function updateWorkpoints(scenario, individualSeats, collabResult, categorySeatTotals) {
  let newWorkpoints = new Map();
  scenario.totalWorkpoints = 0;
  
  // Individual workpoints
  const individualEfficiency = scenario.workpoints.get("Individual")?.efficiency || 100;
  newWorkpoints.set("Individual", {
    totalSeats: individualSeats,
    efficiency: individualEfficiency,
    useCoverage: true,
    workpointCoverageIndex: scenario.workpoints.get("Individual")?.workpointCoverageIndex || 100
  });
  scenario.totalWorkpoints += Math.round(individualSeats * individualEfficiency / 100);
  
  // Collaboration workpoints
  const collaborationTotalSeats = collabResult.meetingRooms.seats + collabResult.openCollabs.seats;
  const collaborationEfficiency = scenario.workpoints.get("Collaboration")?.efficiency || 100;
  newWorkpoints.set("Collaboration", {
    totalSeats: collaborationTotalSeats,
    efficiency: collaborationEfficiency,
    useCoverage: true,
    workpointCoverageIndex: scenario.workpoints.get("Collaboration")?.workpointCoverageIndex || 100
  });
  scenario.totalWorkpoints += Math.round(collaborationTotalSeats * collaborationEfficiency / 100);
  
  // Other category workpoints
  categorySeatTotals.forEach((totalSeats, category) => {
    const existingEfficiency = scenario.workpoints.get(category)?.efficiency || 100;
    let useCoverage = scenario.workpoints.get(category)?.useCoverage ?? true;
    
    newWorkpoints.set(category, {
      totalSeats: totalSeats,
      efficiency: existingEfficiency,
      useCoverage: useCoverage,
      workpointCoverageIndex: scenario.workpoints.get(category)?.workpointCoverageIndex || 100
    });
    
    scenario.totalWorkpoints += Math.round(totalSeats * existingEfficiency / 100);
  });
  
  // Remove categories without active spaces
  const updatedCategories = new Set(categorySeatTotals.keys());
  for (let [category] of newWorkpoints) {
    if (category !== "Individual" && category !== "Collaboration" && !updatedCategories.has(category)) {
      newWorkpoints.delete(category);
    }
  }
  
  scenario.workpoints = newWorkpoints;
}

function updateCategoryTotals(scenario, finalCalculation, turnedOnSpaces, allocationUnits) {
  if (!scenario.categoryTotals || !(scenario.categoryTotals instanceof Map)) {
    scenario.categoryTotals = new Map();
  }
  
  scenario.categoryTotals.clear();
  
  scenario.categoryTotals.set('Individual', {
    netArea: Math.round(finalCalculation.individualNet),
    usableArea: Math.round(finalCalculation.individualUsable),
    rentableArea: Math.round(finalCalculation.individualRentable)
  });
  
  for (let space of turnedOnSpaces) {
    if (!scenario.categoryTotals.has(space.category)) {
      scenario.categoryTotals.set(space.category, {
        netArea: 0,
        usableArea: 0,
        rentableArea: 0
      });
    }
    
    getNetArea(space, allocationUnits);
    getUsableArea(space, scenario);
    getRentableArea(space, scenario);
    
    const categoryTotal = scenario.categoryTotals.get(space.category);
    categoryTotal.netArea += space.netArea;
    categoryTotal.usableArea += space.usableArea;
    categoryTotal.rentableArea += space.rentableArea;
  }
}

// ==================== COLLABORATION SPACE CALCULATION ====================

const calcCollabSpaces = (spaces, individualSeats, designAssumptions, allocationUnits, scenario) => {
  const { targetCollaborationRatio, percentEnclosedCollaboration, collaborationAllocation } = designAssumptions;
  const meetingRooms = spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Enclosed")
  let meetingRoomCount = 0;
  let meetingRoomSeats = 0;
  const openCollabs = spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Open")
  
  let openCollabCount = 0;
  let openCollabSeats = 0 ;
  let collaborationSpace = 0;
  let usable = 0;
  let net = 0;

  if (collaborationAllocation === "Target Collaboration Ratio") {
    // Calc Meeting Rooms
    meetingRooms.forEach(space => {
      let composition = 0;
      const ifMissing = 100 / meetingRooms.length;
      if (space.composition === 0 || space.composition == null) {
        composition = ifMissing
      } else {
        composition = space.composition;
      }
      
      const initialQty = Math.max(1, Math.round(individualSeats * targetCollaborationRatio * (percentEnclosedCollaboration / 100) * (composition / 100) / space.seats))
      space.qty.initialQty = initialQty;
      meetingRoomCount += (initialQty + space.qty.escalations);
      meetingRoomSeats += ((initialQty + space.qty.escalations) * space.seats);
      const size = getSize(space, allocationUnits);
      net += ((space.qty.initialQty + space.qty.escalations) * size);
      usable += ((space.qty.initialQty + space.qty.escalations) * size / (1 - designAssumptions.enclosedCirculation / 100))
      collaborationSpace += ((space.qty.initialQty + space.qty.escalations) * size / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100))
    })
    // Calc Open Collab
    openCollabs.forEach(space => {
      let composition = 0;
      const ifMissing = 100 / openCollabs.length;
      if (space.composition === 0 || space.composition == null) {
        composition = ifMissing
      } else {
        composition = space.composition
      }
      
      const initialQty = Math.max(1, Math.round(individualSeats * targetCollaborationRatio * (1 - percentEnclosedCollaboration / 100) * (composition / 100) / space.seats))
      space.qty.initialQty = initialQty;
      openCollabCount += (initialQty + space.qty.escalations);
      openCollabSeats += ((initialQty + space.qty.escalations) * space.seats);
      const size = getSize(space, allocationUnits);
      net += ((space.qty.initialQty + space.qty.escalations) * size);
      usable += ((space.qty.initialQty + space.qty.escalations) * size / (1 - designAssumptions.openCirculation / 100))
      collaborationSpace += ((space.qty.initialQty + space.qty.escalations) * size / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100))
    })
  } else {
    // If collaboration space is allocated by allocation ratio, calc collab space like any other space
    meetingRooms.forEach(space => {
      getQuantity(space, allocationUnits)
      meetingRoomCount += (space.qty.initialQty + space.qty.escalations)
      meetingRoomSeats += ((space.qty.initialQty + space.qty.escalations) * space.seats);
      const size = getSize(space, allocationUnits);
      net += ((space.qty.initialQty + space.qty.escalations) * size);
      usable += ((space.qty.initialQty + space.qty.escalations) * size / (1 - designAssumptions.enclosedCirculation / 100))
      collaborationSpace += ((space.qty.initialQty + space.qty.escalations) * size / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100))
    })
    openCollabs.forEach(space => {
      getQuantity(space, allocationUnits)
      openCollabCount += (space.qty.initialQty + space.qty.escalations)
      openCollabSeats += ((space.qty.initialQty + space.qty.escalations) * space.seats);
      const size = getSize(space, allocationUnits);
      net += ((space.qty.initialQty + space.qty.escalations) * size);
      usable += ((space.qty.initialQty + space.qty.escalations) * size / (1 - designAssumptions.enclosedCirculation / 100))
      collaborationSpace += ((space.qty.initialQty + space.qty.escalations) * size / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100))
    })
  }

  scenario.summaryStats.meetingRooms.settings = meetingRoomCount
  scenario.summaryStats.meetingRooms.seats = meetingRoomSeats
  scenario.summaryStats.openCollabs.settings = openCollabCount
  scenario.summaryStats.openCollabs.seats = openCollabSeats

  return {"collaborationSpace": collaborationSpace, "meetingRooms": {"qty": meetingRoomCount, "seats": meetingRoomSeats}, "openCollabs": {"qty": openCollabCount, "seats": openCollabSeats}, "net": net, "usable": usable};
}

// ==================== HELPER FUNCTIONS ====================

const getIndividualSeats = (dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed) => {
  let assignedPopulation = 0;
  let sharingPopulation = 0;
  let assignedWorkstations = 0;
  let sharedWorkstations = 0;
  let assignedOffices = 0;
  let sharedOffices = 0;
  
  if (percentAssigned === 100) {
    assignedPopulation = dynamicHeadcount
    assignedOffices = Math.ceil(assignedPopulation * assignedPercentEnclosed / 100);
    assignedWorkstations = assignedPopulation - assignedOffices;
  } else {
    assignedPopulation = Math.ceil(dynamicHeadcount * percentAssigned / 100);
    sharingPopulation = dynamicHeadcount - assignedPopulation;

    assignedOffices = Math.ceil(assignedPopulation * assignedPercentEnclosed / 100);
    assignedWorkstations = assignedPopulation - assignedOffices;

    const sharedSeats = Math.round(sharingPopulation / dsr);
    sharedOffices = Math.ceil(sharedSeats * sharedPercentEnclosed / 100);
    sharedWorkstations = sharedSeats - sharedOffices;
  }

  return { 'workstations': {'assigned': assignedWorkstations, 'shared': sharedWorkstations}, 'offices': {'assigned': assignedOffices, 'shared': sharedOffices}}
}

const getSpaces = (spaces) => {
  return spaces.filter(space => space.onByDefault === true)
}

const getTurnedOffSpaces = (spaces) => {
  return spaces.filter(space => space.onByDefault === false)
} 

const getQuantity = async (space, allocationUnits, checkForAdvancedWorkpoints = false, scenario = null, planningPopulation = 0) => {
  if (checkForAdvancedWorkpoints === true) {
    let useCoverage = false;
    if (scenario.workpoints.get(space.category)) {
      useCoverage = scenario.workpoints.get(space.category).useCoverage;
    }

    if (space.allocationMethod === "Advanced" && scenario.designAssumptions.planningMethodology === "Advanced" && useCoverage === true) {
      const workpointCoverageIndex = scenario.workpoints.get(space.category).workpointCoverageIndex / 100;
      const efficiency = scenario.workpoints.get(space.category).efficiency / 100;
      const adjustedWorkpointCoverage = workpointCoverageIndex / efficiency;

      space.qty.initialQty = Math.max(1, Math.round(planningPopulation * adjustedWorkpointCoverage * space.composition / space.seats / 100));
    } else {
      const allocation = currentAllocation(space);
      const allocationUnit = allocation.allocationUnit;   
      const allocationUnitValue = allocationUnits[allocationUnit];
      space.qty.initialQty = calcRounding(allocation.multiplier * allocationUnitValue, allocation.round) || 0;
    }
  } else {
    const allocation = currentAllocation(space);
    const allocationUnit = allocation.allocationUnit;   
    const allocationUnitValue = allocationUnits[allocationUnit];
    space.qty.initialQty = calcRounding(allocation.multiplier * allocationUnitValue, allocation.round) || 0;
  }
}

const currentAllocation = (space, scenario) => {
  if (space.usePrimary) {
    return space.primaryAllocation;
  } else {
    return space.alternativeAllocation;
  }
};

const getNetArea = (space, allocationUnits) => {
  if (space.size.fixed === false) {
    getDynamicArea(space, allocationUnits)
  } else {
    space.netArea = Math.round(space.finalQty * space.size.size)
  }
}

const getUsableArea = (space, scenario) => {
  let { openEnclosed, netArea } = space;
  const { openCirculation, enclosedCirculation } = scenario.designAssumptions;

  if (openEnclosed === "Open") {
    space.usableArea = Math.round(netArea / (1 - openCirculation / 100));
  } else {
    space.usableArea = Math.round(netArea / (1 - enclosedCirculation / 100));
  }
};

const getRentableArea = (space, scenario) => {
  const { lossFactor } = scenario.designAssumptions;
  space.rentableArea = Math.round(space.usableArea * (1 + lossFactor / 100));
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

const getDynamicArea = (space, allocationUnits) => {
  const hasMin = space.size.min > 0;
  const hasMax = space.size.max > 0;
  const allocationUnitValue = getAllocationUnitValueForVariableSize(space, allocationUnits);
  
  let area = Math.round(space.size.variableSize.multiplier * allocationUnitValue);
  
  if (!area) {
    area = 0;
  }
  if (hasMin && area < space.size.min) {
    area = space.size.min;
  }
  if (hasMax && area > space.size.max) {
    area = space.size.max;
  }

  // Round the number depending on size:
  if (area > 1000) {
    area = Math.round(area / 100) * 100
  } else if (area > 100) {
    area = Math.round(area / 10) * 10
  } else if (area > 25) {
    area = Math.round(area / 5) * 5
  }

  space.size.size = area;
  space.netArea = area * space.finalQty;
};

const getSize = (space, allocationUnits) => {
  if (space.size.fixed === false) {
    getDynamicArea(space, allocationUnits);
  } 
  return space.size.size;
}

const getAllocationUnitValueForVariableSize = (space, allocationUnits) => { 
  const allocationUnit = space.size.variableSize.allocationUnit
  return allocationUnits[allocationUnit]
};

const organizeSpaces = (spacesArray) => {
  const categoryMap = new Map();

  spacesArray.forEach((space) => {
    if (space.category !== 'Individual') {
      if (!categoryMap.has(space.category)) {
        categoryMap.set(space.category, { noSubcategory: [], subcategories: {} });
      }
      const category = categoryMap.get(space.category);

      if (!space.subcategory) {
        category.noSubcategory.push(space);
      } else {
        if (!category.subcategories[space.subcategory]) {
          category.subcategories[space.subcategory] = [];
        }
        category.subcategories[space.subcategory].push(space);
      }
    }
  });

  return Array.from(categoryMap, ([categoryName, categoryData]) => ({
    categoryName,
    ...categoryData,
  }));
};

// ==================== PUBLIC API FUNCTIONS ====================

const grabWorkstationsAndOffices = async (scenarioId) => {
  const scenario = await Scenario.findById(scenarioId);

  const { percentAssigned, dsr, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;
  const { designAssumptions, spaces, dynamicHeadcount } = scenario;

  let assignedWorkstationsObject = {totalQty: 0, spaces: []};
  let sharedWorkstationsObject = {totalQty: 0, spaces: []};
  let assignedOfficesObject = {totalQty: 0, spaces: []};
  let sharedOfficesObject = {totalQty: 0, spaces: []};

  if (scenario.designAssumptions.individualAllocation === "Standard") {
    let individualSeatsObject = getIndividualSeats(dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed)

    let assignedWorkstations = individualSeatsObject.workstations.assigned;
    let sharedWorkstations = individualSeatsObject.workstations.shared;
    let assignedOffices = individualSeatsObject.offices.assigned;
    let sharedOffices = individualSeatsObject.offices.shared
    
    assignedWorkstationsObject.totalQty = assignedWorkstations
    assignedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: assignedWorkstations })

    sharedWorkstationsObject.totalQty = sharedWorkstations
    sharedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: sharedWorkstations })

    assignedOfficesObject.totalQty = assignedOffices
    assignedOfficesObject.spaces.push({ object: defaultOffice, qty: assignedOffices })

    sharedOfficesObject.totalQty = sharedOffices
    sharedOfficesObject.spaces.push({ object: defaultOffice, qty: sharedOffices })

  } else {
    // Advanced Allocation
    let assignedSeats;
    let sharedSeats;
    let sharingPopulation;

    const workstationsWithAssignedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.assignedComposition > 0)
    const workstationsWithSharedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.sharedComposition > 0)
    const officesWithAssignedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.assignedComposition > 0)
    const officesWithSharedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.sharedComposition > 0)

    if (percentAssigned === 100) {
      assignedPopulation = dynamicHeadcount
      assignedSeats = dynamicHeadcount;
      sharingPopulation = 0
      sharedSeats = 0;

      workstationsWithAssignedComposition.forEach(space => {
        const composition = space.individualComposition.assignedComposition
        const qty = Math.round(composition / 100 * assignedSeats)
        assignedWorkstationsObject.totalQty += qty
        assignedWorkstationsObject.spaces.push({ object: space, qty: qty })
      })

      officesWithAssignedComposition.forEach(space => {
        const composition = space.individualComposition.assignedComposition
        const qty = Math.round(composition / 100 * assignedSeats)
        assignedOfficesObject.totalQty += qty
        assignedOfficesObject.spaces.push({ object: space, qty: qty })
      })
    } else {
      assignedPopulation = Math.ceil(dynamicHeadcount * percentAssigned / 100);
      sharingPopulation = dynamicHeadcount - assignedPopulation;

      assignedSeats = assignedPopulation;
      sharedSeats = Math.floor(sharingPopulation / dsr);

      workstationsWithAssignedComposition.forEach(space => {
        const composition = space.individualComposition.assignedComposition / 100
        const qty = Math.round(composition * assignedSeats)

        assignedWorkstationsObject.totalQty += qty
        assignedWorkstationsObject.spaces.push({ object: space, qty: qty })
      })

      officesWithAssignedComposition.forEach(space => {
        const composition = space.individualComposition.assignedComposition / 100
        const qty = Math.round(composition * assignedSeats)

        assignedOfficesObject.totalQty += qty
        assignedOfficesObject.spaces.push({ object: space, qty: qty })
      })

      workstationsWithSharedComposition.forEach(space => {
        const composition = space.individualComposition.sharedComposition / 100
        const qty = Math.round(composition * sharedSeats)

        sharedWorkstationsObject.totalQty += qty
        sharedWorkstationsObject.spaces.push({ object: space, qty: qty })
      })

      officesWithSharedComposition.forEach(space => {
        const composition = space.individualComposition.sharedComposition / 100
        const qty = Math.round(composition * sharedSeats)

        sharedOfficesObject.totalQty += qty
        sharedOfficesObject.spaces.push({ object: space, qty: qty })
      })
    }
  }

  return {
    workstations: {
      assigned: assignedWorkstationsObject,
      shared: sharedWorkstationsObject
    },
    offices: {
      assigned: assignedOfficesObject,
      shared: sharedOfficesObject
    }
  }
}

const calculateProgram = async (scenarioId) => {   
  const comboMombo = await solveForHeadcount(scenarioId)

  const { workstations, offices, meetingRooms, openCollab } = comboMombo;

  const scenario = await Scenario.findById(scenarioId)

  scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
  scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
  scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

  scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
  scenario.summaryStats.offices.shared = offices.shared.totalQty;
  scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

  scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
  scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

  scenario.summaryStats.openCollabs.settings = openCollab.qty
  scenario.summaryStats.openCollabs.seats = openCollab.seats
  
  scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
  await scenario.save();
}

// Test Fit Stuff
// ==================== TEST FIT CALCULATION ====================
// Add this function to the existing area controller

// ==================== TEST FIT CALCULATION ====================
// Add this function to the existing area controller

const calculateTestFitProgram = async (scenarioId) => {
  const scenario = await Scenario.findById(scenarioId);
  
  // Get current allocation units (don't recalculate quantities)
  const allocationUnits = {
    'individual seats': scenario.dynamicSeats || 0,
    'headcount': scenario.dynamicHeadcount || 0,
    'sharing population': scenario.sharingPopulation || 0,
    'building': 1,
    'floors': scenario.designAssumptions.numFloors,
    'specific departments': 0
  };

  const { spaces } = scenario;
  const turnedOnSpaces = getSpaces(spaces.filter(space => space.category !== "Individual"));
  const allOtherSpaces = turnedOnSpaces.filter(space => 
    space.category !== 'Individual' && space.category !== 'Collaboration'
  );

  // Calculate individual spaces - reuse existing logic but account for escalations
  const individualResult = calculateTestFitIndividual(scenario);

  // Calculate collaboration spaces with escalated quantities
  const collaborationSpaces = turnedOnSpaces.filter(space => space.category === 'Collaboration');
  const collabResult = calcCollabSpacesTestFit(collaborationSpaces, scenario.designAssumptions, allocationUnits, scenario);

  // Calculate other spaces with escalated quantities  
  const otherResult = calculateOtherSpacesTestFit(allOtherSpaces, allocationUnits, scenario);

  // Update totals
  const totalNet = individualResult.net + collabResult.net + otherResult.net;
  const totalUsable = individualResult.usable + collabResult.usable + otherResult.usable;
  const totalRentable = individualResult.rentable + collabResult.rentable + otherResult.rentable;

  scenario.totalArea.net = totalNet;
  scenario.totalArea.usable = totalUsable;
  scenario.totalArea.rentable = totalRentable;
  scenario.dynamicArea = totalRentable;

  // Update workpoints and category totals using existing functions
  updateWorkpoints(scenario, individualResult.totalSeats, collabResult, otherResult.categorySeatTotals);
  updateCategoryTotals(scenario, {
    individualNet: individualResult.net,
    individualUsable: individualResult.usable,
    individualRentable: individualResult.rentable,
    otherResult: otherResult
  }, turnedOnSpaces, allocationUnits);

  // Update collaboration summary stats
  scenario.summaryStats.meetingRooms.settings = collabResult.meetingRooms.qty;
  scenario.summaryStats.meetingRooms.seats = collabResult.meetingRooms.seats;
  scenario.summaryStats.openCollabs.settings = collabResult.openCollabs.qty;
  scenario.summaryStats.openCollabs.seats = collabResult.openCollabs.seats;

  scenario.markModified("spaces");
  scenario.markModified("workpoints"); 
  scenario.markModified("categoryTotals");
  scenario.markModified("totalArea");
  
  await scenario.save();
};

// Calculate individual spaces accounting for escalations
function calculateTestFitIndividual(scenario) {
  const { designAssumptions, spaces } = scenario;
  const { percentAssigned, dsr, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;
  
  let individualSeats = 0;
  let individualSpace = 0;
  let individualNet = 0;
  let individualUsable = 0;
  let sharingPopulation = 0;

  if (designAssumptions.individualAllocation === "Standard") {
    // Standard allocation - use existing getIndividualSeats logic
    let individualSeatsObject = getIndividualSeats(scenario.dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed);
    
    let assignedWorkstations = individualSeatsObject.workstations.assigned;
    let sharedWorkstations = individualSeatsObject.workstations.shared;
    let assignedOffices = individualSeatsObject.offices.assigned;
    let sharedOffices = individualSeatsObject.offices.shared;

    // Add any escalations from individual spaces (they would affect the totals but maintain the same calculation approach)
    const individualSpaces = spaces.filter(space => space.category === 'Individual');
    individualSpaces.forEach(space => {
      const escalation = space.qty.escalations || 0;
      if (space.subcategory === 'Workstation') {
        sharedWorkstations += escalation; // Default assumption for standard allocation
      } else if (space.subcategory === 'Office') {
        sharedOffices += escalation;
      }
    });

    individualSeats = assignedWorkstations + sharedWorkstations + assignedOffices + sharedOffices;
    sharingPopulation = scenario.dynamicHeadcount - assignedWorkstations - assignedOffices;
    
    const workstationSize = defaultWorkstation.size.size;
    const officeSize = defaultOffice.size.size;
    
    individualSpace += (assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
    individualSpace += (assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
    
    individualNet = (assignedWorkstations + sharedWorkstations) * workstationSize + (assignedOffices + sharedOffices) * officeSize;
    individualUsable = ((assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100)) + 
                      ((assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100));
    
  } else {
    // Advanced allocation - process individual spaces with escalated quantities
    const workstationsWithAssignedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.assignedComposition > 0);
    const workstationsWithSharedComposition = spaces.filter(s => s.subcategory === 'Workstation' && s.individualComposition.sharedComposition > 0);
    const officesWithAssignedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.assignedComposition > 0);
    const officesWithSharedComposition = spaces.filter(s => s.subcategory === 'Office' && s.individualComposition.sharedComposition > 0);
    
    let assignedSeats, sharedSeats;
    
    if (percentAssigned === 100) {
      assignedSeats = scenario.dynamicHeadcount;
      sharingPopulation = 0;
      sharedSeats = 0;
      
      // Process assigned workstations with escalations
      workstationsWithAssignedComposition.forEach(space => {
        const composition = space.individualComposition.assignedComposition;
        const baseQty = Math.round(composition / 100 * assignedSeats);
        const finalQty = baseQty + (space.qty.escalations || 0);
        
        individualSeats += finalQty;
        individualNet += space.size.size * finalQty;
        individualUsable += space.size.size * finalQty / (1 - designAssumptions.openCirculation / 100);
        individualSpace += space.size.size * finalQty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      });
      
      // Process assigned offices with escalations
      officesWithAssignedComposition.forEach(space => {
        const composition = space.individualComposition.assignedComposition;
        const baseQty = Math.round(composition / 100 * assignedSeats);
        const finalQty = baseQty + (space.qty.escalations || 0);
        
        individualSeats += finalQty;
        individualNet += space.size.size * finalQty;
        individualUsable += space.size.size * finalQty / (1 - designAssumptions.enclosedCirculation / 100);
        individualSpace += space.size.size * finalQty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      });
      
    } else {
      const assignedPopulation = Math.ceil(scenario.dynamicHeadcount * percentAssigned / 100);
      sharingPopulation = scenario.dynamicHeadcount - assignedPopulation;
      assignedSeats = assignedPopulation;
      sharedSeats = Math.round(sharingPopulation / dsr);
      
      // Process all four types with escalations
      workstationsWithAssignedComposition.forEach(space => {
        const composition = space.individualComposition.assignedComposition / 100;
        const baseQty = Math.round(composition * assignedSeats);
        const finalQty = baseQty + (space.qty.escalations || 0);
        
        individualSeats += finalQty;
        individualNet += space.size.size * finalQty;
        individualUsable += space.size.size * finalQty / (1 - designAssumptions.openCirculation / 100);
        individualSpace += space.size.size * finalQty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      });
      
      officesWithAssignedComposition.forEach(space => {
        const composition = space.individualComposition.assignedComposition / 100;
        const baseQty = Math.round(composition * assignedSeats);
        const finalQty = baseQty + (space.qty.escalations || 0);
        
        individualSeats += finalQty;
        individualNet += space.size.size * finalQty;
        individualUsable += space.size.size * finalQty / (1 - designAssumptions.enclosedCirculation / 100);
        individualSpace += space.size.size * finalQty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      });
      
      workstationsWithSharedComposition.forEach(space => {
        const composition = space.individualComposition.sharedComposition / 100;
        const baseQty = Math.round(composition * sharedSeats);
        const finalQty = baseQty + (space.qty.escalations || 0);
        
        individualSeats += finalQty;
        individualNet += space.size.size * finalQty;
        individualUsable += space.size.size * finalQty / (1 - designAssumptions.openCirculation / 100);
        individualSpace += space.size.size * finalQty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      });
      
      officesWithSharedComposition.forEach(space => {
        const composition = space.individualComposition.sharedComposition / 100;
        const baseQty = Math.round(composition * sharedSeats);
        const finalQty = baseQty + (space.qty.escalations || 0);
        
        individualSeats += finalQty;
        individualNet += space.size.size * finalQty;
        individualUsable += space.size.size * finalQty / (1 - designAssumptions.enclosedCirculation / 100);
        individualSpace += space.size.size * finalQty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100);
      });
    }
  }

  return {
    net: Math.round(individualNet),
    usable: Math.round(individualUsable), 
    rentable: Math.round(individualSpace),
    totalSeats: individualSeats,
    sharingPopulation: sharingPopulation
  };
}

// Calculate collaboration spaces with current escalated quantities
function calcCollabSpacesTestFit(collaborationSpaces, designAssumptions, allocationUnits, scenario) {
  let net = 0;
  let usable = 0;
  let collaborationSpace = 0;
  let meetingRoomCount = 0;
  let meetingRoomSeats = 0;
  let openCollabCount = 0;
  let openCollabSeats = 0;

  collaborationSpaces.forEach(space => {
    const finalQty = space.qty.initialQty + (space.qty.escalations || 0);
    const size = getSize(space, allocationUnits);
    const circulation = space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation;
    
    net += finalQty * size;
    usable += finalQty * size / (1 - circulation / 100);
    collaborationSpace += finalQty * size / (1 - circulation / 100) * (1 + designAssumptions.lossFactor / 100);
    
    const seatTotal = (space.seats || 0) * finalQty;
    if (space.openEnclosed === 'Enclosed') {
      meetingRoomCount += finalQty;
      meetingRoomSeats += seatTotal;
    } else {
      openCollabCount += finalQty;
      openCollabSeats += seatTotal;
    }

    // Update space areas for display using existing functions
    getNetArea(space, allocationUnits);
    getUsableArea(space, scenario);
    getRentableArea(space, scenario);
  });

  return {
    net: net,
    usable: usable,
    rentable: collaborationSpace,
    meetingRooms: { qty: meetingRoomCount, seats: meetingRoomSeats },
    openCollabs: { qty: openCollabCount, seats: openCollabSeats }
  };
}

// Calculate other spaces with current escalated quantities
function calculateOtherSpacesTestFit(allOtherSpaces, allocationUnits, scenario) {
  const { designAssumptions } = scenario;
  let net = 0;
  let usable = 0;
  let rentable = 0;
  const categorySeatTotals = new Map();
  
  allOtherSpaces.forEach(space => {
    const finalQty = space.qty.initialQty + (space.qty.escalations || 0);
    const size = getSize(space, allocationUnits);
    const circulation = space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation;
    
    net += finalQty * size;
    usable += finalQty * size / (1 - circulation / 100);
    rentable += finalQty * size / (1 - circulation / 100) * (1 + designAssumptions.lossFactor / 100);
    
    if (space.seats) {
      const seatTotal = space.seats * finalQty;
      if (categorySeatTotals.has(space.category)) {
        categorySeatTotals.set(space.category, categorySeatTotals.get(space.category) + seatTotal);
      } else {
        categorySeatTotals.set(space.category, seatTotal);
      }
    }

    // Update space areas using existing functions
    getNetArea(space, allocationUnits);
    getUsableArea(space, scenario);
    getRentableArea(space, scenario);
  });
  
  return { net, usable, rentable, categorySeatTotals };
}

function combineSpaces(spaces) {
  const combinedSpaces = {};

  const processSpaces = (spaces, type) => {
    spaces.forEach(space => {
      const id = space.object._id.toString();
      if (!combinedSpaces[id]) {
        combinedSpaces[id] = {
          object: space.object,
          assignedQty: 0,
          sharedQty: 0,
          totalQty: 0,
        };
      }
      combinedSpaces[id][type] += space.qty;
      combinedSpaces[id].totalQty += space.qty;
    });
  };

  processSpaces(spaces.assigned.spaces, 'assignedQty');
  processSpaces(spaces.shared.spaces, 'sharedQty');

  return Object.values(combinedSpaces);
}

// Your combined function
const combineWorkstationsAndOffices = (workstations, offices) => {
  return {
    combinedWorkstations: combineSpaces(workstations),
    combinedOffices: combineSpaces(offices)
  };
};


module.exports = {
  solveForHeadcount,
  organizeSpaces,
  grabWorkstationsAndOffices,
  calculateProgram,
  calculateTestFitProgram,
  combineWorkstationsAndOffices  
};