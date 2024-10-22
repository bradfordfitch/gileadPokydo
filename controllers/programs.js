const mongoose = require('mongoose');
const { Scenario, Project, Space } = require("../models/project");


module.exports.organizeSpaces = (spacesArray) => {
  const categoryMap = new Map();

  spacesArray.forEach((space) => {
    // Get or create the category object in the map
    if (!categoryMap.has(space.category)) {
      categoryMap.set(space.category, { noSubcategory: [], subcategories: {} });
    }
    const category = categoryMap.get(space.category);

    // If there's no subcategory, add to the noSubcategory array
    if (!space.subcategory) {
      category.noSubcategory.push(space);
    } else {
      // Get or create the subcategory array in the category object
      if (!category.subcategories[space.subcategory]) {
        category.subcategories[space.subcategory] = [];
      }
      category.subcategories[space.subcategory].push(space);
    }
  });

  // Convert the map to an array of category objects
  return Array.from(categoryMap, ([categoryName, categoryData]) => ({
    categoryName,
    ...categoryData,
  }));
};

// module.exports.organizeSpaces = (spacesArray, categoryOrderMap) => {
//   const categoryMap = new Map();

//   spacesArray.forEach((space) => {
//     // Get or create the category object in the map
//     if (!categoryMap.has(space.category)) {
//       categoryMap.set(space.category, { noSubcategory: [], subcategories: {} });
//     }
//     const category = categoryMap.get(space.category);

//     // If there's no subcategory, add to the noSubcategory array
//     if (!space.subcategory) {
//       category.noSubcategory.push(space);
//     } else {
//       // Get or create the subcategory array in the category object
//       if (!category.subcategories[space.subcategory]) {
//         category.subcategories[space.subcategory] = [];
//       }
//       category.subcategories[space.subcategory].push(space);
//     }
//   });

//   // Convert the map to an array of category objects
//   let categoriesArray = Array.from(categoryMap, ([categoryName, categoryData]) => ({
//     categoryName,
//     ...categoryData,
//   }));

//   // Sort the array by the category order
//   categoriesArray.sort((a, b) => {
//     const orderA = categoryOrderMap.get(a.categoryName) || Number.MAX_SAFE_INTEGER;
//     const orderB = categoryOrderMap.get(b.categoryName) || Number.MAX_SAFE_INTEGER;
//     return orderA - orderB;
//   });

//   return categoriesArray;
// };


const calculateTotalIndividualSeats = (scenario) => {
  let total = 0;
  scenario.departments.forEach(d => {
    if (d.seats) {
      total += (d.seats.workstations.total + d.seats.offices.total)
    } else {
      total += d.qtyIndividualSeats
    }
    
  })
  return total;
}

const calculateSharingPopulation = (scenario) => {
  let total = 0;
  scenario.departments.forEach(d => {
    total += d.sharingPopulation
  })
  return total;
}

const manualGetAllocationUnitValueForVariableSize = (space, scenario) => {
  const totalIndividualSeats = calculateTotalIndividualSeats(scenario);
  const sharingPopulation = calculateSharingPopulation(scenario);
  let allocationUnitValue;

  const allocationUnit = space.size.variableSize.allocationUnit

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
              specificDepartmentsTotal += department.planningHeadcount
            })
          }
        }         
      } else {
        if (space.alternativeAllocation.specificDepartments) {
          if (space.alternativeAllocation.specificDepartments.length > 0) {
            const { specificDepartments } = space.alternativeAllocation
            specificDepartments.forEach(departmentId => {
              const department = scenario.departments.find(dept => dept.id === departmentId);
              specificDepartmentsTotal += department.planningHeadcount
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

const getAllocationUnitValueForVariableSize = (space, scenario) => {
  const totalIndividualSeats = calculateTotalIndividualSeats(scenario);
  const sharingPopulation = calculateSharingPopulation(scenario);
  let allocationUnitValue;

  const allocationUnit = space.size.variableSize.allocationUnit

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
              specificDepartmentsTotal += department.planningHeadcount
            })
          }
        }         
      } else {
        if (space.alternativeAllocation.specificDepartments) {
          if (space.alternativeAllocation.specificDepartments.length > 0) {
            const { specificDepartments } = space.alternativeAllocation
            specificDepartments.forEach(departmentId => {
              const department = scenario.departments.find(dept => dept.id === departmentId);
              specificDepartmentsTotal += department.planningHeadcount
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

module.exports.getDynamicAreaClone = (space, scenario) => {
  const hasMin = space.size.min > 0;
  const hasMax = space.size.max > 0;
  const allocationUnitValue = manualGetAllocationUnitValueForVariableSize(space, scenario); // Await the promise
  // const allocationUnitValue = 200;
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

  space.size.size = area; // This operation assumes immediate execution
  space.netArea = area * space.finalQty;
};

const getDynamicArea = (space, scenario) => {
  const hasMin = space.size.min > 0;
  const hasMax = space.size.max > 0;
  const allocationUnitValue = getAllocationUnitValueForVariableSize(space, scenario); // Await the promise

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

  space.size.size = area; // This operation assumes immediate execution
  space.netArea = area * space.finalQty;
};

const getNetArea = (space, scenario) => { // Mark as async
  if (space.size.fixed === false) {
    getDynamicArea(space, scenario); // Await the asynchronous operation
  } else {
    space.netArea = Math.round(space.finalQty * space.size.size);
  }
};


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

const getCompositionInfo = (collabSpace) => {
  if (collabSpace.primaryAllocation.allocationType === 'Composition' || collabSpace.alternativeAllocation.allocationType === 'Composition') {
    if (collabSpace.primaryAllocation.allocationType === 'Composition') {
      return collabSpace.primaryAllocation.x;
    } else {
      return collabSpace.alternativeAllocation.x;
    }
  } else {
    return 0;
  }
}

// const calcCollabSpace = (space, workstations, offices, targetCollaborationRatio, percentEnclosedCollaboration) => {
//   const composition = getCompositionInfo(space);
//   const individualSeats = workstations + offices;
//   const percentOpenCollaboration = (1 - percentEnclosedCollaboration / 100);
  
//   if (space.openEnclosed === "Enclosed") {
//     return Math.round(individualSeats * targetCollaborationRatio * percentEnclosedCollaboration * (composition / 100) / space.seats)
//   } else {
//     return Math.round(individualSeats * targetCollaborationRatio * percentOpenCollaboration * (composition / 100)/ space.seats)
//   }
// }


module.exports.calcAreas = async (spaces, scenario, departments) => {
  const { targetCollaborationRatio, percentEnclosedCollaboration, collaborationAllocation } = scenario.designAssumptions

  let totalArea = {
    net: 0,
    usable: 0,
    rentable: 0
  }

  let comboMombo = {
    categoryTotals: {},
    individualQty: {
      workstation: {
        assigned: 0,
        shared: 0,
        all: 0
      },
      office: {
        assigned: 0,
        shared: 0,
        all: 0
      }
    },
    individualArea: {
      workstation: {
        net: 0,
        usable: 0,
        rentable: 0
      },
      office: {
        net: 0,
        usable: 0,
        rentable: 0
      }
    },
    workstations: {},
    offices: {},
    collaboration: {
      meetingRooms: {
        qty: 0,
        seats: 0
      },
      openCollab: {
        qty: 0,
        seats: 0
      }
    }
  }
  
  const meetingRooms = spaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === "Enclosed")
  const openCollab = spaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === "Open")

  meetingRooms.forEach(room => {
    comboMombo.collaboration.meetingRooms.qty += room.finalQty
    comboMombo.collaboration.meetingRooms.seats += (room.finalQty * room.seats)
  })

  openCollab.forEach(room => {
    comboMombo.collaboration.openCollab.qty += room.finalQty
    comboMombo.collaboration.openCollab.seats += (room.finalQty * room.seats)
  })
    
  // Fill with individual
  const individualSpace = await calcIndividualSpace(departments, scenario);

  // console.log("individualSpace:", individualSpace)
  
  if (!comboMombo.categoryTotals["Individual"]) {
    comboMombo.categoryTotals["Individual"] = {
      netArea: 0,
      usableArea: 0,
      rentableArea: 0
    };
  }

  comboMombo.categoryTotals["Individual"]["netArea"] = individualSpace.totalArea.netArea;
  comboMombo.categoryTotals["Individual"]["usableArea"] = individualSpace.totalArea.usableArea;
  comboMombo.categoryTotals["Individual"]["rentableArea"] = individualSpace.totalArea.rentableArea;
  
  comboMombo.individualQty.workstation = individualSpace.totalQty.workstation;
  comboMombo.individualQty.office = individualSpace.totalQty.office;
  
  comboMombo.individualArea.workstation = individualSpace.totalWorkstationArea;
  comboMombo.individualArea.office = individualSpace.totalOfficeArea;

  comboMombo.workstations = individualSpace.workstations;
  comboMombo.offices = individualSpace.offices;

  totalArea.net += individualSpace.totalArea.netArea;
  totalArea.usable += individualSpace.totalArea.usableArea;
  totalArea.rentable += individualSpace.totalArea.rentableArea;

  // totalArea.net += (await individualSpace).totalArea.netArea;
  // totalArea.usable += (await individualSpace).totalArea.usableArea;
  // totalArea.rentable += (await individualSpace).totalArea.rentableArea;

  let individualCounter = 0;
  
  for (let space of spaces) {
    // Initialize category total if it does not exist
    if (!comboMombo.categoryTotals[space.category]) {
      comboMombo.categoryTotals[space.category] = {
        netArea: 0,
        usableArea: 0,
        rentableArea: 0
      };
    }
    
    // Assume these functions modify the space object directly
    getNetArea(space, scenario);
    getUsableArea(space, scenario);
    getRentableArea(space, scenario);

    // Update the total area
    totalArea.net += space.netArea;
    totalArea.usable += space.usableArea;
    totalArea.rentable += space.rentableArea;

    // Update the category totals
    comboMombo.categoryTotals[space.category].netArea += space.netArea;
    comboMombo.categoryTotals[space.category].usableArea += space.usableArea;
    comboMombo.categoryTotals[space.category].rentableArea += space.rentableArea;
  }
  
  const MAX_RETRIES = 5; // Max number of retry attempts
  let attempt = 0;
  
  const retryDelay = (attempt) => new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 100)); // Exponential backoff
  
  while (attempt < MAX_RETRIES) {
    try {
      // Need this markModified to make mongoose save space subdocuments within scenario
      scenario.markModified("spaces");
      scenario.totalArea.net = totalArea.net;
      scenario.totalArea.usable = totalArea.usable;
      scenario.totalArea.rentable = totalArea.rentable;
      await scenario.save(); // Attempt to save the scenario
      break; // Exit loop if save is successful
    } catch (error) {
      if (error instanceof mongoose.Error.VersionError && attempt < MAX_RETRIES - 1) {
        console.log(`Retrying after delay... Attempt ${attempt + 1}`);
        await retryDelay(attempt); // Wait before retrying
        scenario = await Scenario.findById(scenario._id); // Reload the document
        // Reapply any necessary transformations to the scenario object here
      } else {
        // Handle other errors or if max retry attempts are reached
        throw error;
      }
    }
    attempt++;
  }

  return comboMombo
};


const calcIndividualSpace = async (departments, scenario) => {
  console.log("************************");
  console.log("************************");
  console.log("************************");
  console.log("Hit calc individual space");
  // console.log("Scenario Design Assumptions: ", scenario.designAssumptions)
  const { openCirculation, enclosedCirculation, lossFactor, individualAllocation } = scenario.designAssumptions;

  let individualSpace = {
    totalArea: {
      netArea: 0,
      usableArea: 0,
      rentableArea: 0
    },
    totalQty: {
      workstation: {
        assigned: 0,
        shared: 0,
        all: 0
      },
      office: {
        assigned: 0,
        shared: 0,
        all: 0
      }
    },
    totalWorkstationArea: {
      net: 0,
      usable: 0,
      rentable: 0
    },
    totalOfficeArea: {
      net: 0,
      usable: 0,
      rentable: 0
    },
    workstations: {},
    offices: {}
  };

  const processDepartment = (department, workstationKey, officeKey) => {
    const { defaultWorkstation, defaultOffice } = department.individualWorkSeating;

    individualSpace.totalQty.workstation.all += department.seats.workstations.total;
    individualSpace.totalQty.workstation.assigned += department.seats.workstations.assigned;
    individualSpace.totalQty.workstation.shared += department.seats.workstations.shared;
    individualSpace.totalQty.office.all += department.seats.offices.total;
    individualSpace.totalQty.office.assigned += department.seats.offices.assigned;
    individualSpace.totalQty.office.shared += department.seats.offices.shared;

    // Process workstations
    if (!(workstationKey in individualSpace.workstations)) {
      individualSpace.workstations[workstationKey] = {
        name: defaultWorkstation.fullName,
        size: defaultWorkstation.size.size,
        id: workstationKey,
        qty: 0
      };
    }
    individualSpace.workstations[workstationKey].qty += department.seats.workstations.total;

    // Process offices
    if (!(officeKey in individualSpace.offices)) {
      individualSpace.offices[officeKey] = {
        name: defaultOffice.fullName,
        size: defaultOffice.size.size,
        id: officeKey,
        qty: 0
      };
    }
    individualSpace.offices[officeKey].qty += department.seats.offices.total;

    // Calculate areas for workstations and offices
    const netAssignedWorkstation = department.seats.workstations.assigned * defaultWorkstation.size.size;
    const netSharedWorkstation = department.seats.workstations.shared * defaultWorkstation.size.size;
    const netAssignedOffice = department.seats.offices.assigned * defaultOffice.size.size;
    const netSharedOffice = department.seats.offices.shared * defaultOffice.size.size;

    department.area.workstations.assigned.net = netAssignedWorkstation;
    department.area.workstations.shared.net = netSharedWorkstation;
    department.area.offices.assigned.net = netAssignedOffice;
    department.area.offices.shared.net = netSharedOffice;

    const usableAssignedWorkstation = getUsableIndividual(defaultWorkstation, netAssignedWorkstation, openCirculation, enclosedCirculation);
    const usableSharedWorkstation = getUsableIndividual(defaultWorkstation, netSharedWorkstation, openCirculation, enclosedCirculation);
    const usableAssignedOffice = getUsableIndividual(defaultOffice, netAssignedOffice, openCirculation, enclosedCirculation);
    const usableSharedOffice = getUsableIndividual(defaultOffice, netSharedOffice, openCirculation, enclosedCirculation);

    department.area.workstations.assigned.usable = usableAssignedWorkstation;
    department.area.workstations.shared.usable = usableSharedWorkstation;
    department.area.offices.assigned.usable = usableAssignedOffice;
    department.area.offices.shared.usable = usableSharedOffice;

    const rentableAssignedWorkstation = getRentableIndividual(usableAssignedWorkstation, lossFactor);
    const rentableSharedWorkstation = getRentableIndividual(usableSharedWorkstation, lossFactor);
    const rentableAssignedOffice = getRentableIndividual(usableAssignedOffice, lossFactor);
    const rentableSharedOffice = getRentableIndividual(usableSharedOffice, lossFactor);

    department.area.workstations.assigned.rentable = rentableAssignedWorkstation;
    department.area.workstations.shared.rentable = rentableSharedWorkstation;
    department.area.offices.assigned.rentable = rentableAssignedOffice;
    department.area.offices.shared.rentable = rentableSharedOffice;

    const departmentNet = netAssignedWorkstation + netSharedWorkstation + netAssignedOffice + netSharedOffice;
    const departmentUsable = usableAssignedWorkstation + usableSharedWorkstation + usableAssignedOffice + usableSharedOffice;
    const departmentRentable = rentableAssignedWorkstation + rentableSharedWorkstation + rentableAssignedOffice + rentableSharedOffice;

    department.area.total.net = departmentNet;
    department.area.total.usable = departmentUsable;
    department.area.total.rentable = departmentRentable;

    individualSpace.totalArea.netArea += departmentNet;
    individualSpace.totalArea.usableArea += departmentUsable;
    individualSpace.totalArea.rentableArea += departmentRentable;

    individualSpace.totalWorkstationArea.net += netAssignedWorkstation + netSharedWorkstation;
    individualSpace.totalWorkstationArea.usable += usableAssignedWorkstation + usableSharedWorkstation;
    individualSpace.totalWorkstationArea.rentable += rentableAssignedWorkstation + rentableSharedWorkstation;

    individualSpace.totalOfficeArea.net += netAssignedOffice + netSharedOffice;
    individualSpace.totalOfficeArea.usable += usableAssignedOffice + usableSharedOffice;
    individualSpace.totalOfficeArea.rentable += rentableAssignedOffice + rentableSharedOffice;
  };

  for (const department of departments) {
    // console.log("*******************************");
    // console.log("Department name: ", department.name);

    if (individualAllocation === "Standard") {
      // console.log("Individual Allocation: Standard");
      const workstationKey = department.individualWorkSeating.defaultWorkstation._id.toString();
      const officeKey = department.individualWorkSeating.defaultOffice._id.toString();
      processDepartment(department, workstationKey, officeKey);
    } else if (individualAllocation === "Advanced") {
      // console.log("Individual Allocation: Advanced");
      if (department.individualWorkSeating.useDefault === true) {
        // console.log("Individual Space Object before:", individualSpace);
        // console.log("Workstations", department.individualWorkSeating.workstations);
        // console.log("Offices", department.individualWorkSeating.offices);
  
        for (const ws of department.individualWorkSeating.workstations) {
          const workstationKey = ws.object._id.toString();
          if (!(workstationKey in individualSpace.workstations)) {
            individualSpace.workstations[workstationKey] = {
              name: ws.object.fullName,
              size: ws.object.size.size,
              id: workstationKey,
              qty: 0
            };
          }
          individualSpace.workstations[workstationKey].qty += ws.totalQty;
        }
  
        for (const off of department.individualWorkSeating.offices) {
          const officeKey = off.object._id.toString();
          if (!(officeKey in individualSpace.offices)) {
            individualSpace.offices[officeKey] = {
              name: off.object.fullName,
              size: off.object.size.size,
              id: officeKey,
              qty: 0
            };
          }
          individualSpace.offices[officeKey].qty += off.totalQty;
        }
  
        // console.log("Individual Space Object after:", individualSpace);
  
        // Calculate areas based on the advanced allocation
        const netAssignedWorkstation = department.individualWorkSeating.workstations.reduce((acc, ws) => acc + (ws.assignedQty * ws.object.size.size), 0);
        const netSharedWorkstation = department.individualWorkSeating.workstations.reduce((acc, ws) => acc + (ws.sharedQty * ws.object.size.size), 0);
        const netAssignedOffice = department.individualWorkSeating.offices.reduce((acc, off) => acc + (off.assignedQty * off.object.size.size), 0);
        const netSharedOffice = department.individualWorkSeating.offices.reduce((acc, off) => acc + (off.sharedQty * off.object.size.size), 0);
  
        const usableAssignedWorkstation = getUsableIndividual({ openEnclosed: 'Open' }, netAssignedWorkstation, openCirculation, enclosedCirculation);
        const usableSharedWorkstation = getUsableIndividual({ openEnclosed: 'Open' }, netSharedWorkstation, openCirculation, enclosedCirculation);
        const usableAssignedOffice = getUsableIndividual({ openEnclosed: 'Enclosed' }, netAssignedOffice, openCirculation, enclosedCirculation);
        const usableSharedOffice = getUsableIndividual({ openEnclosed: 'Enclosed' }, netSharedOffice, openCirculation, enclosedCirculation);
  
        const rentableAssignedWorkstation = getRentableIndividual(usableAssignedWorkstation, lossFactor);
        const rentableSharedWorkstation = getRentableIndividual(usableSharedWorkstation, lossFactor);
        const rentableAssignedOffice = getRentableIndividual(usableAssignedOffice, lossFactor);
        const rentableSharedOffice = getRentableIndividual(usableSharedOffice, lossFactor);
  
        department.area.workstations.assigned.net = netAssignedWorkstation;
        department.area.workstations.shared.net = netSharedWorkstation;
        department.area.workstations.assigned.usable = usableAssignedWorkstation;
        department.area.workstations.shared.usable = usableSharedWorkstation;
        department.area.workstations.assigned.rentable = rentableAssignedWorkstation;
        department.area.workstations.shared.rentable = rentableSharedWorkstation;
  
        department.area.offices.assigned.net = netAssignedOffice;
        department.area.offices.shared.net = netSharedOffice;
        department.area.offices.assigned.usable = usableAssignedOffice;
        department.area.offices.shared.usable = usableSharedOffice;
        department.area.offices.assigned.rentable = rentableAssignedOffice;
        department.area.offices.shared.rentable = rentableSharedOffice;
  
        const departmentNet = netAssignedWorkstation + netSharedWorkstation + netAssignedOffice + netSharedOffice;
        const departmentUsable = usableAssignedWorkstation + usableSharedWorkstation + usableAssignedOffice + usableSharedOffice;
        const departmentRentable = rentableAssignedWorkstation + rentableSharedWorkstation + rentableAssignedOffice + rentableSharedOffice;
  
        department.area.total.net = departmentNet;
        department.area.total.usable = departmentUsable;
        department.area.total.rentable = departmentRentable;
  
        individualSpace.totalArea.netArea += departmentNet;
        individualSpace.totalArea.usableArea += departmentUsable;
        individualSpace.totalArea.rentableArea += departmentRentable;
  
        individualSpace.totalWorkstationArea.net += netAssignedWorkstation + netSharedWorkstation;
        individualSpace.totalWorkstationArea.usable += usableAssignedWorkstation + usableSharedWorkstation;
        individualSpace.totalWorkstationArea.rentable += rentableAssignedWorkstation + rentableSharedWorkstation;
  
        individualSpace.totalOfficeArea.net += netAssignedOffice + netSharedOffice;
        individualSpace.totalOfficeArea.usable += usableAssignedOffice + usableSharedOffice;
        individualSpace.totalOfficeArea.rentable += rentableAssignedOffice + rentableSharedOffice;
  
        individualSpace.totalQty.workstation.assigned += department.individualWorkSeating.workstations.reduce((acc, ws) => acc + ws.assignedQty, 0);
        individualSpace.totalQty.workstation.shared += department.individualWorkSeating.workstations.reduce((acc, ws) => acc + ws.sharedQty, 0);
        individualSpace.totalQty.workstation.all += department.individualWorkSeating.workstations.reduce((acc, ws) => acc + ws.totalQty, 0);
        individualSpace.totalQty.office.assigned += department.individualWorkSeating.offices.reduce((acc, off) => acc + off.assignedQty, 0);
        individualSpace.totalQty.office.shared += department.individualWorkSeating.offices.reduce((acc, off) => acc + off.sharedQty, 0);
        individualSpace.totalQty.office.all += department.individualWorkSeating.offices.reduce((acc, off) => acc + off.totalQty, 0);
      } else {
        const workstationKey = department.individualWorkSeating.defaultWorkstation._id.toString();
        const officeKey = department.individualWorkSeating.defaultOffice._id.toString();
        processDepartment(department, workstationKey, officeKey);
      }
      
      
    }

    await department.save();
  }

  // console.log("Very end", individualSpace);

  scenario.markModified("departments");
  return individualSpace;
};







// const getUsableIndividual = (space, netArea, openCirculation, enclosedCirculation) => {
//   const { openEnclosed } = space;
//   if (openEnclosed === "Open") {
//     return Math.round(netArea / (1 - (openCirculation/100)));
//   } else {
//     return Math.round(netArea / (1 - (enclosedCirculation/100)));
//   }
// }
const getUsableIndividual = (space, netArea, openCirculation, enclosedCirculation) => {
  const { openEnclosed } = space;
  // console.log(`Calculating usable for ${space.name}: netArea=${netArea}, openEnclosed=${openEnclosed}, openCirculation=${openCirculation}, enclosedCirculation=${enclosedCirculation}`);
  if (openEnclosed === "Open") {
    const usable = Math.round(netArea / (1 - (openCirculation/100)));
    // console.log(`Usable area (Open): ${usable}`);
    return usable;
  } else {
    const usable = Math.round(netArea / (1 - (enclosedCirculation/100)));
    // console.log(`Usable area (Enclosed): ${usable}`);
    return usable;
  }
}


// const getRentableIndividual = (usableArea, lossFactor) => {
//   return Math.round(usableArea * (1 + (lossFactor/100)));
// }
const getRentableIndividual = (usableArea, lossFactor) => {
  // console.log(`Calculating rentable: usableArea=${usableArea}, lossFactor=${lossFactor}`);
  const rentable = Math.round(usableArea * (1 + (lossFactor/100)));
  // console.log(`Rentable area: ${rentable}`);
  return rentable;
}

// For guest program, if you don't want to save 
const getIndividualSpace = (departments) => {
  let individualObject = {
    netArea: 0,
    usableArea: 0,
    rentableArea: 0
  }

  for (let department of departments) {
    individualObject.netArea += department.area.total.net
    individualObject.usableArea += department.area.total.usable
    individualObject.rentableArea += department.area.total.rentable
  }

  return individualObject
}

module.exports.getRSFByCategory = (spaces, departments) => {
  let categoryTotals = {};
  categoryTotals["Individual"] = getIndividualSpace(departments);

  const filteredSpaces = spaces.filter((space) => {
    return space.finalQty > 0 && space.category !== 'Individual';
  });
  
  for (let space of filteredSpaces) {
    // Initialize category total if it does not exist
    if (!categoryTotals[space.category]) {
      categoryTotals[space.category] = {
        netArea: 0,
        usableArea: 0,
        rentableArea: 0
      };
    }
    
    // Update the category totals
    categoryTotals[space.category].netArea += space.netArea;
    categoryTotals[space.category].usableArea += space.usableArea;
    categoryTotals[space.category].rentableArea += space.rentableArea;
  }

  return categoryTotals;
}

// const getIndividualSpaceQuantities = (departments) => {
//   let seatObject = {}
//   for (let department of departments) {
    
//   }
// }

module.exports.calcWorkstationOfficeObjects = (departments, scenario) => {
  const { individualAllocation } = scenario.designAssumptions;

  let individualSpace = {
    workstations: {},
    offices: {}
  };

  const processDepartment = (department, workstationKey, officeKey) => {
    const { defaultWorkstation, defaultOffice } = department.individualWorkSeating;

    // Process workstations
    if (!(workstationKey in individualSpace.workstations)) {
      individualSpace.workstations[workstationKey] = {
        name: defaultWorkstation.fullName,
        size: defaultWorkstation.size.size,
        id: workstationKey,
        qty: 0
      };
    }
    individualSpace.workstations[workstationKey].qty += department.seats.workstations.total;

    // Process offices
    if (!(officeKey in individualSpace.offices)) {
      individualSpace.offices[officeKey] = {
        name: defaultOffice.fullName,
        size: defaultOffice.size.size,
        id: officeKey,
        qty: 0
      };
    }
    individualSpace.offices[officeKey].qty += department.seats.offices.total;
  };

  for (const department of departments) {
    if (individualAllocation === "Standard") {
      const workstationKey = department.individualWorkSeating.defaultWorkstation._id.toString();
      const officeKey = department.individualWorkSeating.defaultOffice._id.toString();
      processDepartment(department, workstationKey, officeKey);
    } else if (individualAllocation === "Advanced") {
      if (department.individualWorkSeating.useDefault === true) {
        for (const ws of department.individualWorkSeating.workstations) {
          const workstationKey = ws.object._id.toString();
          if (!(workstationKey in individualSpace.workstations)) {
            individualSpace.workstations[workstationKey] = {
              name: ws.object.fullName,
              size: ws.object.size.size,
              id: workstationKey,
              qty: 0
            };
          }
          individualSpace.workstations[workstationKey].qty += ws.totalQty;
        }

        for (const off of department.individualWorkSeating.offices) {
          const officeKey = off.object._id.toString();
          if (!(officeKey in individualSpace.offices)) {
            individualSpace.offices[officeKey] = {
              name: off.object.fullName,
              size: off.object.size.size,
              id: officeKey,
              qty: 0
            };
          }
          individualSpace.offices[officeKey].qty += off.totalQty;
        }
      } else {
        const workstationKey = department.individualWorkSeating.defaultWorkstation._id.toString();
        const officeKey = department.individualWorkSeating.defaultOffice._id.toString();
        processDepartment(department, workstationKey, officeKey);
      }
    }
  }

  return individualSpace;
};
