const mongoose = require('mongoose');
const { Scenario, Project, Space } = require("../models/project");
const department = require("./departments")

const clearCategoryTotals = async (scenario) => {
    // Clear all entries in the categoryTotals map
    if (scenario.categoryTotals instanceof Map) {
        scenario.categoryTotals.clear();
    }

    scenario.markModified(scenario.categoryTotals)
}

const clearCategoryTotalsExceptIndividual = async (scenario) => {
    // Check if categoryTotals is a Map
    if (scenario.categoryTotals instanceof Map) {
        // Iterate over the map and remove entries that are not "Individual"
        scenario.categoryTotals.forEach((value, key) => {
            if (key !== 'Individual') {
                scenario.categoryTotals.delete(key);
            }
        });
    }

    scenario.markModified("categoryTotals")
}



// Things that need to update on the scenario object AFTER: Department/Headcount Change
// Assume the department changes already handled
const calcPopulations = async (scenario) => {
    
    let currentPopulation = 0
    let planningPopulation = 0
    let sharingPopulation = 0

    // console.log("Departments:")
    // console.log(scenario.departments)

    if (scenario.departments.length > 0) {
        scenario.departments.forEach(department => {
            currentPopulation += department.currentHeadcount
            planningPopulation += department.planningHeadcount
            sharingPopulation += department.sharingPopulation
        })
    }
    
    scenario.currentPopulation = currentPopulation
    scenario.planningPopulation = planningPopulation
    scenario.sharingPopulation = sharingPopulation
}


const calcIndividualSpace = async (scenario) => {
    // console.log("************************");
    // console.log("************************");
    // console.log("************************");
    // console.log("Hit calc individual space");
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
    };
  
    const processMultipleDepartment = (department, individualSpace, openCirculation, enclosedCirculation, lossFactor) => {
      // Process workstations array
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

      // Process offices array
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

      // Calculate areas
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

      individualSpace.totalQty.workstation.assigned += department.individualWorkSeating.workstations.reduce((acc, ws) => acc + ws.assignedQty, 0);
      individualSpace.totalQty.workstation.shared += department.individualWorkSeating.workstations.reduce((acc, ws) => acc + ws.sharedQty, 0);
      individualSpace.totalQty.workstation.all += department.individualWorkSeating.workstations.reduce((acc, ws) => acc + ws.totalQty, 0);
      individualSpace.totalQty.office.assigned += department.individualWorkSeating.offices.reduce((acc, off) => acc + off.assignedQty, 0);
      individualSpace.totalQty.office.shared += department.individualWorkSeating.offices.reduce((acc, off) => acc + off.sharedQty, 0);
      individualSpace.totalQty.office.all += department.individualWorkSeating.offices.reduce((acc, off) => acc + off.totalQty, 0);
    };

    for (const department of scenario.departments) {
      // console.log("*******************************");
      // console.log("Department name: ", department.name);
  
      if (individualAllocation === "Standard") {
        // console.log("Individual Allocation: Standard");
        if (department.individualWorkSeating.workstations.length > 0 || department.individualWorkSeating.offices.length > 0) {
          // Multiple mode — use arrays
          processMultipleDepartment(department, individualSpace, openCirculation, enclosedCirculation, lossFactor);
        } else {
          const workstationKey = department.individualWorkSeating.defaultWorkstation._id.toString();
          const officeKey = department.individualWorkSeating.defaultOffice._id.toString();
          processDepartment(department, workstationKey, officeKey);
        }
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
    
          individualSpace.totalQty.workstation.assigned += department.individualWorkSeating.workstations.reduce((acc, ws) => acc + ws.assignedQty, 0);
          individualSpace.totalQty.workstation.shared += department.individualWorkSeating.workstations.reduce((acc, ws) => acc + ws.sharedQty, 0);
          individualSpace.totalQty.workstation.all += department.individualWorkSeating.workstations.reduce((acc, ws) => acc + ws.totalQty, 0);
          individualSpace.totalQty.office.assigned += department.individualWorkSeating.offices.reduce((acc, off) => acc + off.assignedQty, 0);
          individualSpace.totalQty.office.shared += department.individualWorkSeating.offices.reduce((acc, off) => acc + off.sharedQty, 0);
          individualSpace.totalQty.office.all += department.individualWorkSeating.offices.reduce((acc, off) => acc + off.totalQty, 0);
        } else {
          if (department.individualWorkSeating.workstations.length > 0 || department.individualWorkSeating.offices.length > 0) {
            // Multiple mode — use arrays
            processMultipleDepartment(department, individualSpace, openCirculation, enclosedCirculation, lossFactor);
          } else {
            const workstationKey = department.individualWorkSeating.defaultWorkstation._id.toString();
            const officeKey = department.individualWorkSeating.defaultOffice._id.toString();
            processDepartment(department, workstationKey, officeKey);
          }
        }
      }
      await department.save();
    }

    if (!scenario.categoryTotals) {
        scenario.categoryTotals = new Map(); // If you're using a Map
        // Or scenario.categoryTotals = {}; // If you're using a plain object
    }
      
    // Now you can safely check and set 'Individual' in categoryTotals
    if (scenario.categoryTotals.get('Individual')) {
        scenario.categoryTotals.get('Individual').netArea = 0;
        scenario.categoryTotals.get('Individual').usableArea = 0;
        scenario.categoryTotals.get('Individual').rentableArea = 0;
    } else {
        // If 'Individual' doesn't exist, create it
        scenario.categoryTotals.set('Individual', {
            netArea: 0,
            usableArea: 0,
            rentableArea: 0
        });
    }
    
    scenario.categoryTotals.get('Individual').netArea += individualSpace.totalArea.netArea;
    scenario.categoryTotals.get('Individual').usableArea += individualSpace.totalArea.usableArea;
    scenario.categoryTotals.get('Individual').rentableArea += individualSpace.totalArea.rentableArea;

    scenario.summaryStats.workstations.assigned = individualSpace.totalQty.workstation.assigned
    scenario.summaryStats.workstations.shared = individualSpace.totalQty.workstation.shared
    scenario.summaryStats.workstations.all = individualSpace.totalQty.workstation.all
    
    scenario.summaryStats.offices.assigned = individualSpace.totalQty.office.assigned
    scenario.summaryStats.offices.shared = individualSpace.totalQty.office.shared
    scenario.summaryStats.offices.all = individualSpace.totalQty.office.all

    scenario.workstations = individualSpace.workstations
    scenario.offices = individualSpace.offices

    scenario.markModified("departments")
    scenario.markModified("categoryTotals")
};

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

const getRentableIndividual = (usableArea, lossFactor) => {
    // console.log(`Calculating rentable: usableArea=${usableArea}, lossFactor=${lossFactor}`);
    const rentable = Math.round(usableArea * (1 + (lossFactor/100)));
    // console.log(`Rentable area: ${rentable}`);
    return rentable;
}


const getAllAllocationUnitValues = (scenario) => {
    return {
        "individual seats": scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all,
        headcount: scenario.planningPopulation,
        sharingPopulation: scenario.sharingPopulation,
        building: 1,
        floors: scenario.designAssumptions.numFloors
    }
};

const currentAllocation = (space) => {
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

const getAllocationUnitValue = (allocation, allocationUnitValues, scenario) => {    
    const allocationUnit = allocation.allocationUnit
    // console.log(allocationUnit)

    let allocationUnitValue;

    switch (allocationUnit) {
      case "individual seats":
        allocationUnitValue = allocationUnitValues['individual seats'];
        break;
      case "headcount":
        allocationUnitValue = allocationUnitValues['headcount'];
        break;
      case "sharing population":
        allocationUnitValue = allocationUnitValues['sharingPopulation'];
        break;
      case "building":
        allocationUnitValue = 1;
        break;
      case "floors":
        allocationUnitValue = allocationUnitValues['floors'];
        break;
      case "specific departments":
        let specificDepartmentsTotal = 0;

        if(allocation.specificDepartments.length > 0) {
            const { specificDepartments } = allocation
              specificDepartments.forEach(departmentId => {
                const department = scenario.departments.find(dept => dept.id === departmentId);
                if (department) {
                  specificDepartmentsTotal += department.planningHeadcount
                }
            })
        }

        allocationUnitValue = specificDepartmentsTotal;
        break;
      default:
        throw new Error(`Unknown allocation unit: ${allocationUnit}`);
    }
    return allocationUnitValue;
};



const calcCollabSpace = (space, individualSeats, targetCollaborationRatio, percentEnclosedCollaboration, collaborationAllocation, scenario, allocationUnitValues) => {
    if (collaborationAllocation === "Target Collaboration Ratio") {
        // Defensive: composition should be at least 1 if the space is onByDefault
        const composition = space.composition > 0 ? space.composition : 1;

        // Defensive: ensure space.seats is a valid number
        const seats = space.seats && space.seats > 0 ? space.seats : 1;

        const percentOpenCollaboration = (1 - percentEnclosedCollaboration / 100);

        let calculatedQty;
        if (space.openEnclosed === "Enclosed") {
            calculatedQty = Math.round(individualSeats * targetCollaborationRatio * (percentEnclosedCollaboration/100) * (composition / 100) / seats);
        } else {
            calculatedQty = Math.round(individualSeats * targetCollaborationRatio * percentOpenCollaboration * (composition / 100) / seats);
        }

        // Ensure we never return NaN or 0 for spaces that are onByDefault
        return isNaN(calculatedQty) || calculatedQty < 1 ? 1 : calculatedQty;
    } else {
        const allocation = currentAllocation(space); // Determine which allocation to use
        const allocationUnitValue = getAllocationUnitValue(allocation, allocationUnitValues, scenario);
        space.qty.initialQty = calcRounding(allocation.multiplier * allocationUnitValue, allocation.round);
        let initialQty = calcRounding(allocation.multiplier * allocationUnitValue, allocation.round);
        if (initialQty === 0 || isNaN(initialQty)) {
            initialQty = 1;
        }
        return initialQty;
    }
}

const getInitialQty = async (scenario) => {
    const { spaces } = scenario

    const allocationUnitValues = getAllAllocationUnitValues(scenario);
    const individualSeats = allocationUnitValues['individual seats'];

    const planningMethodology = scenario.designAssumptions.planningMethodology;
    const planningPopulation = planningMethodology === "Advanced" ? Math.round(allocationUnitValues['headcount'] * scenario.designAssumptions.planningShowUpRate / 100) : 0;

    scenario.collaborationInfo.meetingRooms.targeting = Math.round(individualSeats * scenario.designAssumptions.targetCollaborationRatio * (scenario.designAssumptions.percentEnclosedCollaboration / 100));
    scenario.collaborationInfo.openCollaboration.targeting = Math.round(individualSeats * scenario.designAssumptions.targetCollaborationRatio * (1 - scenario.designAssumptions.percentEnclosedCollaboration / 100));
    scenario.collaborationInfo.total.targeting = scenario.collaborationInfo.meetingRooms.targeting + scenario.collaborationInfo.openCollaboration.targeting; 
  
    // Calculate collaboration space quantities after individual space quantities calculations
    const collaborationSpace = spaces.filter((space) => {
        return space.category === "Collaboration"  && space.onByDefault === true;
    });

    scenario.collaborationInfo.meetingRooms.actual = 0
    scenario.collaborationInfo.openCollaboration.actual = 0
    scenario.collaborationInfo.total.actual = 0

    scenario.summaryStats.meetingRooms.settings = 0 
    scenario.summaryStats.meetingRooms.seats = 0
        
    scenario.summaryStats.openCollabs.settings = 0
    scenario.summaryStats.openCollabs.seats = 0

    collaborationSpace.forEach((space) => {
        space.qty.initialQty = calcCollabSpace(space,
            individualSeats,
            scenario.designAssumptions.targetCollaborationRatio,
            scenario.designAssumptions.percentEnclosedCollaboration,
            scenario.designAssumptions.collaborationAllocation, 
            scenario,
            allocationUnitValues
        )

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

    // console.log("Workpoints: ", scenario.workpoints)

    for (const space of spaces) {
        space.qty = space.qty || {}; // Ensure that the qty object exists
        if (space.category !== "Individual" && space.category !== "Collaboration" && space.onByDefault) {
            let useCoverage = false;
            if (scenario.workpoints.get(space.category)) {
                useCoverage = scenario.workpoints.get(space.category).useCoverage;
            }

            if (space.allocationMethod === "Advanced" && planningMethodology === "Advanced" && useCoverage) {
                console.log("Space using advanced allocation: ", space.name)

                const workpointCoverageIndex = scenario.workpoints.get(space.category).workpointCoverageIndex / 100;
                const efficiency = scenario.workpoints.get(space.category).efficiency / 100;
                const adjustedWorkpointCoverage = workpointCoverageIndex / efficiency;

                console.log("Planning Population: ", planningPopulation)
                console.log("Adjusted Workpoint Coverage: ", adjustedWorkpointCoverage)
                console.log("Space Composition: ", space.composition)

                console.log("Space using advanced allocation: ", space.name, " - Qty: ", Math.max(1, Math.round(planningPopulation * adjustedWorkpointCoverage * space.composition / space.seats / 100)))
              
                // Need to consider number of seats in setting

                space.qty.initialQty = Math.max(1, Math.round(planningPopulation * adjustedWorkpointCoverage * space.composition / space.seats / 100));
            } else {
                const allocation = currentAllocation(space); // Determine which allocation to use
                const allocationUnitValue = getAllocationUnitValue(allocation, allocationUnitValues, scenario); 
                space.qty.initialQty = calcRounding(allocation.multiplier * allocationUnitValue, allocation.round);
            }
            
        } else if (space.category !== "Individual" && space.category !== "Collaboration") {
            space.qty.initialQty = 0;
            space.qty.escalations = 0; 
        }
    }
    
    scenario.markModified("spaces");
}

// Get Dynamic Area Sizes
const calculateDynamicAreaSpaces = async (scenario) => {
    const { spaces } = scenario;

    const allocationUnitValues = getAllAllocationUnitValues(scenario);
    // console.log("allocationUnitValues:")
    // console.log(allocationUnitValues)

    spaces.forEach((space) => {
        if (space.size.fixed === false) {
            // console.log(space)
            getDynamicArea(space, scenario, allocationUnitValues)
        } 
    })

    scenario.markModified("spaces");
}

const getDynamicArea = (space, scenario, allocationUnitValues) => {
    const allocationUnitValue = getAllocationUnitValue(space.size.variableSize, allocationUnitValues, scenario);

    const hasMin = space.size.min > 0;
    const hasMax = space.size.max > 0;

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

const getNetArea = (space) => { // Mark as async
    if (space.size.fixed === true) {
        if (space.onByDefault === true) {
            space.netArea = Math.round(space.finalQty * space.size.size);
        } else {
            space.netArea = 0;
        }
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

// Calc Areas
const calcAreas = async (scenario) => {
    const { spaces } = scenario

    const individualArea = scenario.categoryTotals.get("Individual");

    let totalArea = {
      net: individualArea.netArea,
      usable: individualArea.usableArea,
      rentable: individualArea.rentableArea
    }

    console.log("Scenario Category Totals Before Adding other categories:")
    console.log(scenario.categoryTotals)

    for (let space of spaces) {
        if (space.category !== "Individual" && space.onByDefault === true) {
            // Initialize category total if it does not exist
            if (!scenario.categoryTotals.get(space.category)) {
                console.log(`Space Category: ${space.category} not in categoryTotals. Creating it`)
                // If 'Individual' doesn't exist, create it
                scenario.categoryTotals.set(space.category, {
                    netArea: 0,
                    usableArea: 0,
                    rentableArea: 0
                });
            }

            // Assume these functions modify the space object directly
            getNetArea(space);
            getUsableArea(space, scenario);
            getRentableArea(space, scenario);

            // Update the total area
            totalArea.net += space.netArea;
            totalArea.usable += space.usableArea;
            totalArea.rentable += space.rentableArea;

            // Update the category totals
            // scenario.categoryTotals[space.category].netArea += space.netArea;
            // scenario.categoryTotals[space.category].usableArea += space.usableArea;
            // scenario.categoryTotals[space.category].rentableArea += space.rentableArea;

            scenario.categoryTotals.get(space.category).netArea += space.netArea;
            scenario.categoryTotals.get(space.category).usableArea += space.usableArea;
            scenario.categoryTotals.get(space.category).rentableArea += space.rentableArea;
        }
    }    

    scenario.markModified("spaces"); // Need this markModified to make mongoose save space subdocuments within scenario
    scenario.totalArea.net = totalArea.net;
    scenario.totalArea.usable = totalArea.usable;
    scenario.totalArea.rentable = totalArea.rentable;
};


const calculateWorkpoints = async (scenario) => {
  // Initialize a new Map to ensure clean updates
  let newWorkpoints = new Map();

  // Set Individual manually, retaining existing efficiency if available,
  // and preserving workpointCoverageIndex and useCoverage.
  const individualSeats = scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all;
  const individualOld = scenario.workpoints?.get("Individual") || {};
  const individualEfficiency = individualOld.efficiency || 100;

  newWorkpoints.set("Individual", {
    totalSeats: individualSeats,
    efficiency: individualEfficiency,
    workpointCoverageIndex: individualOld.workpointCoverageIndex !== undefined ? individualOld.workpointCoverageIndex : 20,
    useCoverage: individualOld.useCoverage !== undefined ? individualOld.useCoverage : true
  });

  scenario.totalWorkpoints = Math.round(individualSeats * individualEfficiency / 100);

  const { spaces } = scenario;
  const updatedCategories = new Set();

  // Process spaces to calculate workpoints for non-individual categories
  spaces.forEach(space => {
    if (space.onByDefault && space.seats && space.category !== "Individual") {
      updatedCategories.add(space.category);

      const seatTotal = space.seats * space.finalQty;
      // Retrieve the existing values for this category (if any) so that we preserve them.
      const oldData = scenario.workpoints?.get(space.category) || {};
      const existingEfficiency = oldData.efficiency || 100;
      const workpointCoverageIndex = oldData.workpointCoverageIndex !== undefined ? oldData.workpointCoverageIndex : 20;
      const useCoverage = oldData.useCoverage !== undefined ? oldData.useCoverage : false;

      if (newWorkpoints.has(space.category)) {
        const existingCategory = newWorkpoints.get(space.category);
        newWorkpoints.set(space.category, {
          totalSeats: existingCategory.totalSeats + seatTotal,
          efficiency: existingEfficiency,
          workpointCoverageIndex: workpointCoverageIndex,
          useCoverage: useCoverage
        });
      } else {
        newWorkpoints.set(space.category, {
          totalSeats: seatTotal,
          efficiency: existingEfficiency,
          workpointCoverageIndex: workpointCoverageIndex,
          useCoverage: useCoverage
        });
      }

      scenario.totalWorkpoints += Math.round(seatTotal * existingEfficiency / 100);
    }
  });

  // Remove categories from newWorkpoints that no longer have active spaces
  for (let [category] of newWorkpoints) {
    if (category !== "Individual" && !updatedCategories.has(category)) {
      newWorkpoints.delete(category);
    }
  }

  // Replace scenario.workpoints with the new Map
  scenario.workpoints = newWorkpoints;
};

// const calculateWorkpoints = async (scenario) => {
//   // Initialize a new Map to ensure clean updates
//   let newWorkpoints = new Map();

//   // Set Individual manually, retaining existing efficiency if available
//   const individualSeats = scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all;
//   const individualEfficiency = scenario.workpoints?.get("Individual")?.efficiency || 100;

//   newWorkpoints.set("Individual", {
//     totalSeats: individualSeats,
//     efficiency: individualEfficiency
//   });

//   scenario.totalWorkpoints = Math.round(individualSeats * individualEfficiency / 100);

//   const { spaces } = scenario;
//   const updatedCategories = new Set();

//   // Process spaces to calculate workpoints for non-individual categories
//   spaces.forEach(space => {
//     if (space.onByDefault && space.seats && space.category !== "Individual") {
//       updatedCategories.add(space.category);

//       const seatTotal = space.seats * space.finalQty;
//       const existingEfficiency = scenario.workpoints?.get(space.category)?.efficiency || 100;

//       if (newWorkpoints.has(space.category)) {
//         const existingCategory = newWorkpoints.get(space.category);
//         newWorkpoints.set(space.category, {
//           totalSeats: existingCategory.totalSeats + seatTotal,
//           efficiency: existingEfficiency
//         });
//       } else {
//         newWorkpoints.set(space.category, {
//           totalSeats: seatTotal,
//           efficiency: existingEfficiency
//         });
//       }

//       scenario.totalWorkpoints += Math.round(seatTotal * existingEfficiency / 100);
//     }
//   });

//   // Remove categories from newWorkpoints that no longer have active spaces
//   for (let [category] of newWorkpoints) {
//     if (category !== "Individual" && !updatedCategories.has(category)) {
//       newWorkpoints.delete(category);
//     }
//   }

//   // Replace scenario.workpoints with the new Map
//   scenario.workpoints = newWorkpoints;

//   console.log("scenario.workpoints");
//   console.log(scenario.workpoints);

//   console.log("Total Workpoints:");
//   console.log(scenario.totalWorkpoints);
// };




/////////////////////
// Exported Functions
/////////////////////

// If you need to calculate EVERYTHING
module.exports.calcProgramFromSeats = async (scenarioId) => {
    const scenario = await Scenario.findById(scenarioId).populate("departments");

    await clearCategoryTotals(scenario);
    await calcPopulations(scenario);
    await calcIndividualSpace(scenario);
    await getInitialQty(scenario);
    await calculateWorkpoints(scenario);
    await calculateDynamicAreaSpaces(scenario);
    await calcAreas(scenario);

    // Now save once after all the updates
    await scenario.save(); 
}

module.exports.calcTestFitProgram = async (scenarioId) => {
  const scenario = await Scenario.findById(scenarioId).populate("departments");

  await clearCategoryTotals(scenario);
  await calcPopulations(scenario);
  await calcIndividualSpace(scenario);
  // No Get initial qty because we don't want to recalculate everything for a test fit 
  await calculateWorkpoints(scenario);
  await calculateDynamicAreaSpaces(scenario);
  await calcAreas(scenario);

  // Now save once after all the updates
  await scenario.save(); 
}

// Calculate program when you DON'T need to recalculate seats
module.exports.calcProgramFromSpaces = async (scenarioId) => {
    const scenario = await Scenario.findById(scenarioId).populate("departments");

    await clearCategoryTotalsExceptIndividual(scenario);
    await getInitialQty(scenario);
    await calculateWorkpoints(scenario);
    await calculateDynamicAreaSpaces(scenario);
    await calcAreas(scenario);

    // Now save once after all the updates
    await scenario.save(); 
}

// Category Order Stuff
module.exports.updateCategoryOrder = async (scenarioId) => {
    const scenario = await Scenario.findById(scenarioId);
    
    let newCategoryOrder = []

    // If not categoryOrder Array, Make it
    if (!(scenario.categoryOrder && scenario.categoryOrder.length > 0)) {
        scenario.categoryOrder = []
        // If there isn't a defined order, initialize the categoryOrder in the order of how spaces appear in spaces array
        let categories = [];
        let counter = 0;
        scenario.spaces.forEach(s => {
          if (!categories.includes(s.category)) {
            categories.push(s.category);
            scenario.categoryOrder.push({category: s.category, order: counter});
            counter += 1;
          }
        })
    } else {
        
        let adjustForDeletion = 0;

        for (let i = 0; i < scenario.categoryOrder.length; i++) {
            
            const currentCategory = scenario.categoryOrder[i];

            console.log(`i = ${i}, adjust = ${adjustForDeletion}`)

            if (!scenario.spaces.some(space => space.category.replace(/\s+/g, '-') === currentCategory.category)) {
                console.log(`Can't find a space with ${currentCategory.category}`)
                adjustForDeletion += 1;
            } else {
                console.log(`Found a space with ${currentCategory.category}. Adding at index: ${i - adjustForDeletion}`)
                const object = {
                    category: currentCategory.category,
                    order: i - adjustForDeletion
                }
                newCategoryOrder.push(object)
            }
        }

        scenario.spaces.forEach(space => {
            const cleanedCategory = space.category.replace(/\s+/g, '-')
            // If a space category isn't in category order, then we add it to the new category order
            if (!newCategoryOrder.some(item => item.category === cleanedCategory)) {
                console.log("This must be a new space. Adding its category to category order")
                const object = {
                    category: cleanedCategory,
                    order: newCategoryOrder.length
                }
                newCategoryOrder.push(object)
            }
        })

        scenario.categoryOrder = newCategoryOrder;
        

        console.log("newCategoryOrder")
        console.log(newCategoryOrder)
    }

    const categoryOrderMap = newCategoryOrder.reduce((acc, curr) => {
        acc[curr.category] = curr.order;
        return acc;
    }, {});

    // Step 2: Sort the spaces based on the category order
    const orderedSpaces = scenario.spaces.sort((a, b) => {
        // Retrieve the order for each category from the mapping
        const orderA = categoryOrderMap[a.category];
        const orderB = categoryOrderMap[b.category];

        // Compare the order numbers
        return orderA - orderB;
    });

    scenario.spaces = orderedSpaces;

    await scenario.save();
}

module.exports.exportCalculateWorkpoints = async (scenarioId) => {
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return { status: "error", message: "Scenario not found" };
  }

  // Initialize a new Map to ensure clean updates
  let newWorkpoints = new Map();

  // Set Individual manually, retaining existing efficiency if available,
  // and preserving workpointCoverageIndex and useCoverage.
  const individualSeats = scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all;
  const individualOld = scenario.workpoints?.get("Individual") || {};
  const individualEfficiency = individualOld.efficiency || 100;

  newWorkpoints.set("Individual", {
    totalSeats: individualSeats,
    efficiency: individualEfficiency,
    workpointCoverageIndex: individualOld.workpointCoverageIndex !== undefined ? individualOld.workpointCoverageIndex : 20,
    useCoverage: individualOld.useCoverage !== undefined ? individualOld.useCoverage : true
  });

  scenario.totalWorkpoints = Math.round(individualSeats * individualEfficiency / 100);

  const { spaces } = scenario;
  const updatedCategories = new Set();

  // Process spaces to calculate workpoints for non-individual categories
  spaces.forEach(space => {
    if (space.onByDefault && space.seats && space.category !== "Individual") {
      updatedCategories.add(space.category);

      const seatTotal = space.seats * space.finalQty;
      // Retrieve the existing values for this category (if any) so that we preserve them.
      const oldData = scenario.workpoints?.get(space.category) || {};
      const existingEfficiency = oldData.efficiency || 100;
      const workpointCoverageIndex = oldData.workpointCoverageIndex !== undefined ? oldData.workpointCoverageIndex : 20;
      const useCoverage = oldData.useCoverage !== undefined ? oldData.useCoverage : false;

      if (newWorkpoints.has(space.category)) {
        const existingCategory = newWorkpoints.get(space.category);
        newWorkpoints.set(space.category, {
          totalSeats: existingCategory.totalSeats + seatTotal,
          efficiency: existingEfficiency,
          workpointCoverageIndex: workpointCoverageIndex,
          useCoverage: useCoverage
        });
      } else {
        newWorkpoints.set(space.category, {
          totalSeats: seatTotal,
          efficiency: existingEfficiency,
          workpointCoverageIndex: workpointCoverageIndex,
          useCoverage: useCoverage
        });
      }

      scenario.totalWorkpoints += Math.round(seatTotal * existingEfficiency / 100);
    }
  });

  // Remove categories from newWorkpoints that no longer have active spaces
  for (let [category] of newWorkpoints) {
    if (category !== "Individual" && !updatedCategories.has(category)) {
      newWorkpoints.delete(category);
    }
  }

  // Replace scenario.workpoints with the new Map
  scenario.workpoints = newWorkpoints;

  await scenario.save();
};


// module.exports.exportCalculateWorkpoints = async (scenarioId) => {
//   const scenario = await Scenario.findById(scenarioId);

//   if (!scenario) {
//     return { status: "error", message: "Scenario not found" };
//   }

//   // Initialize a new Map to ensure clean updates
//   let newWorkpoints = new Map();

//   // Set Individual manually, retaining existing efficiency if available
//   const individualSeats = scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all;
//   const individualEfficiency = scenario.workpoints?.get("Individual")?.efficiency || 100;

//   newWorkpoints.set("Individual", {
//     totalSeats: individualSeats,
//     efficiency: individualEfficiency
//   });

//   scenario.totalWorkpoints = Math.round(individualSeats * individualEfficiency / 100);

//   const { spaces } = scenario;
//   const updatedCategories = new Set();

//   // Process spaces to calculate workpoints for non-individual categories
//   spaces.forEach(space => {
//     if (space.onByDefault && space.seats && space.category !== "Individual") {
//       updatedCategories.add(space.category);

//       const seatTotal = space.seats * space.finalQty;
//       const existingEfficiency = scenario.workpoints?.get(space.category)?.efficiency || 100;

//       if (newWorkpoints.has(space.category)) {
//         const existingCategory = newWorkpoints.get(space.category);
//         newWorkpoints.set(space.category, {
//           totalSeats: existingCategory.totalSeats + seatTotal,
//           efficiency: existingEfficiency
//         });
//       } else {
//         newWorkpoints.set(space.category, {
//           totalSeats: seatTotal,
//           efficiency: existingEfficiency
//         });
//       }

//       scenario.totalWorkpoints += Math.round(seatTotal * existingEfficiency / 100);
//     }
//   });

//   // Remove categories from newWorkpoints that no longer have active spaces
//   for (let [category] of newWorkpoints) {
//     if (category !== "Individual" && !updatedCategories.has(category)) {
//       newWorkpoints.delete(category);
//     }
//   }

//   // Replace scenario.workpoints with the new Map
//   scenario.workpoints = newWorkpoints;

//   await scenario.save();
// };



