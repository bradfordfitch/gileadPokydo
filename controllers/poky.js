const mongoose = require('mongoose');
const { Scenario, Project, Space, Department } = require("../models/project");
const departments = require("./departments")
const calculator = require("./calculator")

function groupActionsByDepartment(actions) {
    const grouped = {};
  
    actions.forEach(action => {
      const { departmentId, ...rest } = action;
  
      if (!grouped[departmentId]) {
        grouped[departmentId] = [];
      }
  
      grouped[departmentId].push(rest);
    });
  
    return grouped;
}

module.exports.validateAndProcessActions = async function (actions, scenarioId) {
    let scenario = await Scenario.findById(scenarioId).populate("departments");
    
    const groupedActions = groupActionsByDepartment(actions);
    let allMessages = [];
    let departmentList = []; // departments array for updating the dom

    for (const departmentId in groupedActions) {
        const department = scenario.departments.find(dep => dep._id.toString() === departmentId);

        // ✅ Step 1: Validate Department Existence
        if (!department) {
            console.error(`Invalid department ID: ${departmentId}`);
            return { valid: false, message: `Department with ID ${departmentId} does not exist.` };
        }

        departmentList.push(department);

        for (const action of groupedActions[departmentId]) {
            const { action: actionType, data } = action;

            // ✅ Step 2: Validate Data Type Before Applying Action
            if (!isValidDataType(actionType, data, scenario)) {
                console.error(`Invalid value for ${actionType}: ${JSON.stringify(data)}`);
                return { valid: false, message: `Invalid value for ${actionType}: ${JSON.stringify(data)}.` };
            }
        }

        // ✅ Step 3: Apply Actions Only After Validation Passes
        const departmentMessages = await applyActionToDepartment(department, groupedActions[departmentId], scenario);
        allMessages.push(...departmentMessages);
    }

    await scenario.save();
    scenario = await Scenario.findById(scenarioId).populate("departments");
    departments.setupDepartmentSeats(scenario.departments, scenario);
    await scenario.save();
    await calculator.calcProgramFromSeats(scenarioId);

    return { valid: true, message: allMessages.join(" | "), departments: departmentList };
};

module.exports.validateAndProcessActions_areaAssumptions = async function (actions, scenarioId) {
    let scenario = await Scenario.findById(scenarioId);
    
    let allMessages = [];
    let vettedActions = [];

    const potentialActions = {
        collaborationAllocationMethod: {
            needsMoreData: false,
            dataType: 'string'
        },
        openCirculation: {
            needsMoreData: false,
            dataType: 'percent'
        },
        enclosedCirculation: {
            needsMoreData: false,
            dataType: 'percent'
        },
        lossFactor: {
            needsMoreData: false,
            dataType: 'percent'
        },
        targetCollaborationRatio: {
            needsMoreData: false,
            dataType: 'number'
        },
        percentEnclosedCollaboration: {
            needsMoreData: false,
            dataType: 'percent'
        },
        percentOpenCollaboration: {
            needsMoreData: false,
            dataType: 'percent'
        },
        floors: {
            needsMoreData: false,
            dataType: 'number'
        },
        individualAllocationMethod: {
            needsMoreData: false,
            dataType: 'string'
        },
        defaultWorkstation: {
            needsMoreData: false,
            dataType: 'string'
        },
        defaultOffice: {
            needsMoreData: false,
            dataType: 'string'
        },
        percentAssigned: {
            needsMoreData: false,
            dataType: 'percent'
        },
        percentEnclosedAssigned: {
            needsMoreData: false,
            dataType: 'percent'
        },
        percentEnclosedShared: {
            needsMoreData: false,
            dataType: 'percent'
        },
        dsr: {
            needsMoreData: false,
            dataType: 'number'
        },
        assignedComposition: {
            needsMoreData: true,
            dataType: 'string',
            moreDataType: 'percent'
        },
        sharedComposition: {
            needsMoreData: true,
            dataType: 'string',
            moreDataType: 'percent'
        },
        workpoint: {
            needsMoreData: true,
            dataType: 'string',
            moreDataType: 'percent'
        },
        spaceComposition: {
            needsMoreData: true,
            dataType: 'string',
            moreDataType: 'percent'
        },
        spaceOnByDefault: {
            needsMoreData: false,
            dataType: 'string'
        },
        spaceSpecificQty: {
            needsMoreData: true,
            dataType: 'string',
            moreDataType: 'number'
        },
        spaceEscalation: {
            needsMoreData: true,
            dataType: 'string',
            moreDataType: 'number'
        },
        spaceToggleAllocation: {
            needsMoreData: false,
            dataType: 'string'
        },
        targetArea: {
            needsMoreData: false,
            dataType: 'number'
        }
    };

    function grabActionMessage(scenario, action) {
        let message;
        switch (action.action) {
            case 'collaborationAllocationMethod':
                if (action.data.value === "Allocation Ratio" || action.data.value === "Target Collaboration Ratio") {
                    // scenario.designAssumptions.collaborationAllocation = action.data.value
                    message = `Set collaboration allocation method to ${action.data.value} <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                } else {
                    message = `The value provided to update the collaboration allocation method was invalid.`
                }
                break;
            case 'openCirculation':
                // scenario.designAssumptions.openCirculation = action.data.value
                message = `Set open circulation factor to ${action.data.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                break;
            case 'enclosedCirculation':
                // scenario.designAssumptions.enclosedCirculation = action.data.value
                message = `Set enclosed circulation factor to ${action.data.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                break;
            case 'lossFactor':
                // scenario.designAssumptions.lossFactor = action.data.value
                message = `Set loss factor to ${action.data.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                // Placeholder: scenario.lossFactor = action.data.value;
                break;
            case 'targetCollaborationRatio':
                // scenario.designAssumptions.targetCollaborationRatio = action.data.value
                message = `Set target collaboration ratio to ${action.data.value} : 1.00 <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                break;
            case 'percentEnclosedCollaboration':
                // scenario.designAssumptions.percentEnclosedCollaboration = action.data.value
                message = `Set the percentage of collaboration seats that are enclosed to ${action.data.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                break;
            case 'percentOpenCollaboration':
                // scenario.designAssumptions.percentEnclosedCollaboration = (100 - action.data.value)
                message = `Set the percentage of collaboration seats that are open to ${100 - action.data.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                break;
            case 'floors':
                // scenario.designAssumptions.numFloors = action.data.value
                message = `Set the number of floors to ${action.data.value} <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                break;
            case 'individualAllocationMethod':
                if (action.data.value === "Standard" || action.data.value === "Advanced") {
                    // scenario.designAssumptions.individualAllocation = action.data.value
                    message = `Set individual allocation method to ${action.data.value} <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                } else {
                    message = `The value provided to update the individual allocation method was invalid.`
                }
                break;
            case 'defaultWorkstation': {
                const space = scenario.spaces.find(space => space._id.toString() === action.data.value);
                if (space) {
                    // scenario.defaultSeating.defaultWorkstation = space
                    message = `Set the default workstation to ${space.fullName} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                } else {
                    message = `I could not find the workstation you were trying to set as the default.`
                }
                break;
            }
            case 'defaultOffice': {
                const space = scenario.spaces.find(space => space._id.toString() === action.data.value);
                if (space) {
                    // scenario.defaultSeating.defaultOffice = space
                    message = `Set the default office to ${space.fullName} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                } else {
                    message = `I could not find the office you were trying to set as the default.`
                }
                break;
            }
            case 'percentAssigned':
                // scenario.defaultSeating.percentAssigned = action.data.value
                message = `Set the percentage of assigned seats to ${action.data.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                break;
            case 'percentEnclosedAssigned':
                // scenario.defaultSeating.assignedPercentEnclosed = action.data.value
                message = `Set the percentage of assigned seats that are offices to ${action.data.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                break;
            case 'percentEnclosedShared':
                // scenario.defaultSeating.sharedPercentEnclosed = action.data.value
                message = `Set the percentage of shared seats that are offices to ${action.data.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                break;
            case 'dsr':
                // scenario.defaultSeating.dsr = action.data.value
                let formattedComplementary;

                if (Number.isInteger(action.data.value)) {
                // Case: Value is an integer (e.g., 1)
                formattedComplementary = "1";
                } else if (action.data.value % 1 !== 0) {
                const decimalPlaces = action.data.value.toString().split('.')[1].length;

                if (decimalPlaces === 1) {
                    // Case: One decimal place (e.g., 1.1)
                    formattedComplementary = "1.0";
                } else if (decimalPlaces === 2) {
                    // Case: Two decimal places (e.g., 1.25)
                    formattedComplementary = "1.00";
                }
                }

                message = `Set the sharing ratio to ${action.data.value} : ${formattedComplementary} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                // message = `Set the sharing ratio to ${action.data.value} : 1.00 <i class="bi bi-check-circle-fill checkmark-animate"></i>`
                break;
            case 'assignedComposition': {
                const space = scenario.spaces.find(space => space._id.toString() === action.data.value);
                if (space) {
                    // space.individualComposition.assignedComposition = action.moreData.value;
                    message = `Set the assigned composition for ${space.fullName} to ${action.moreData.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                } else {
                    message = `Couldn't set the assigned compostion due to some issue`;
                }
                break;
            }
            case 'sharedComposition': {
                const space = scenario.spaces.find(space => space._id.toString() === action.data.value);
                if (space) {
                    // space.individualComposition.sharedComposition = action.moreData.value;
                    message = `Set the shared composition for ${space.fullName} to ${action.moreData.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                } else {
                    message = `Couldn't set the shared compostion due to some issue`;
                }
                break;
            }
            case 'workpoint':
                if (scenario.workpoints.get(action.data.value)) {
                    scenario.workpoints.get(action.data.value).efficiency = action.moreData.value
                    message = `Set the workpoint efficiency factor for ${action.data.value} to ${action.moreData.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                } else {
                    message = `Couldn't find the category to set the efficiency factor. Perhaps it currently has no spaces with seats or I didn't grab it correctly?`;
                }
                break;
            case 'spaceComposition': {
                const space = scenario.spaces.find(space => space._id.toString() === action.data.value);
                if (space) {
                    // space.composition = action.moreData.value;
                    message = `Set the composition for ${space.fullName} to ${action.moreData.value}% <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                } else {
                    message = `Couldn't set the compostion due to some issue.`;
                }
                break;
            }
            case 'spaceOnByDefault': {
                const space = scenario.spaces.find(space => space._id.toString() === action.data.value);
                if (space) {
                    if (space.onByDefault) {
                        message = `Turned off ${space.fullName} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                    } else {
                        message = `Turned on ${space.fullName} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                    }
                } else {
                    message = `Couldn't find the space to turn it on/off.`;
                }
                break;
            }
            case 'spaceSpecificQty': {
                const space = scenario.spaces.find(space => space._id.toString() === action.data.value);
                if (space) {
                    // console.log("action more data value: ", action.moreData.value)
                    const total = space.qty.initialQty + space.qty.escalations + action.moreData.value
                    message = `Set ${space.fullName} to a quantity of ${total} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                } else {
                    message = `Couldn't find the space to set the quantity.`;
                }
                break;
            }
            case 'spaceEscalation': {
                const space = scenario.spaces.find(space => space._id.toString() === action.data.value);
                if (space) {
                    // space.qty.escalations += action.moreData.value
                    message = `Adjusted quantity of ${space.fullName} by ${action.moreData.value} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                } else {
                    message = `Couldn't find the space to make an escalation.`;
                }
                break;
            }
            case 'spaceToggleAllocation': {
                const space = scenario.spaces.find(space => space._id.toString() === action.data.value);
                if (space) {
                    if (space.usePrimary) {
                        message = `Switched ${space.fullName} to use the alternative quantity allocation method <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                    } else {
                        message = `Switched ${space.fullName} to use the primary quantity allocation method <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                    }
                } else {
                    message = `Couldn't find the space to adjust quantity allocation method.`;
                }
                break;
            }
            case 'targetArea': {
                // scenario.targetArea = action.data.value;
                message = `Set target area to ${action.data.value}`;
                
                break;
            }
            default:
                // Handle unknown actions if necessary
                message = `I didn't find a corresponding action for ${action.action}`
                break;
        }
        return message;
    }
    
    if (actions && actions.length > 0) {
        for (const action of actions) {
            if (potentialActions[action.action]) {
                const potentialAction = potentialActions[action.action];

                // Validate primary data
                if (action.data.dataType === potentialAction.dataType && isValidDataType(action.action, action.data, scenario)) {
                    // Check for moreData if needed
                    if (potentialAction.needsMoreData) {
                        if (action.moreData && action.moreData.dataType === potentialAction.moreDataType && isValidDataType(action.action, action.moreData, scenario)) {
                            if (action.action === 'spaceSpecificQty') {
                                console.log("Hit space with specific quantity logic")
                                const space = scenario.spaces.find(space => space._id.toString() === action.data.value);
                                if (space) {
                                    const changeNeeded = action.moreData.value - space.qty.initialQty - space.qty.escalations
                                    console.log("Change Needed: ", changeNeeded)
                                    action.moreData.value = changeNeeded
                                }
                            }
                            
                            vettedActions.push(action);
                            
                            // Placeholder for updating scenario with both data and moreData
                            const message = grabActionMessage(scenario, action);
                            allMessages.push(message);
                        } else {
                            allMessages.push(`More data for ${action.action} is invalid or missing.`);
                        }
                    } else {
                        if (action.action === 'defaultWorkstation' || action.action === 'defaultOffice' || action.action === 'spaceOnByDefault' || action.action === 'spaceSpecificQty' || action.action === 'spaceEscalation' || action.action === 'spaceToggleAllocation') {
                            const space = scenario.spaces.find(space => space._id.toString() === action.data.value);

                            if (space) {
                                action.fullName = space.fullName
                            } else {
                                allMessages.push("Couldn't find one of the spaces you requested.")
                            }
                        }
                        vettedActions.push(action);

                        // Placeholder for updating scenario with primary data only
                        const message = grabActionMessage(scenario, action);
                        
                        allMessages.push(message);
                    }
                } else {
                    allMessages.push(`Primary data for ${action.action} is invalid.`);
                }
            } else {
                allMessages.push(`Unknown action: ${action.action}`);
            }
        }
    }

    await scenario.save();

    // This might not be necessary if changing the dom triggers the "old fashioned way"

    // scenario = await Scenario.findById(scenarioId)
    
    // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

    // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

    // scenario = await Scenario.findById(scenarioId)

    // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
    // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
    // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

    // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
    // scenario.summaryStats.offices.shared = offices.shared.totalQty;
    // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

    // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
    // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

    // scenario.summaryStats.openCollabs.settings = openCollab.qty
    // scenario.summaryStats.openCollabs.seats = openCollab.seats
    
    // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
    // await scenario.save();
    // Whatever we need to calculate program

    return { valid: vettedActions.length > 0, message: allMessages.join(" | "), actions: vettedActions };
};



function isValidDataType(actionType, data, scenario) {
    let { dataType, value } = data;

    // Convert numeric strings to numbers before validation
    if (dataType === "number" || dataType === "percent") {
        if (typeof value === "string" && !isNaN(value)) {
            value = Number(value);
        }
    }
  
    switch (dataType) {
      case "string":
        // ✅ Validate that defaultWorkstation and defaultOffice point to an actual space in scenario.spaces
        if (actionType === "defaultWorkstation" || actionType === "defaultOffice" || actionType === "spaceOnByDefault" || actionType === "spaceSpecificQty" || actionType === "spaceEscalation" || actionType === "spaceToggleAllocation") {
            console.log("Space Id: ", value)
            console.log("Found Space: ", scenario.spaces.some(space => space._id.toString() === value))
          
            return scenario.spaces.some(space => space._id.toString() === value);
        }
        return typeof value === "string" && value.length > 0;
  
      case "percent":
        return typeof value === "number" && value >= 0 && value <= 100;
  
      case "number":
        // ✅ Ensure DSR (Desk Sharing Ratio) is between 1 and 5
        if (actionType === "dsr") {
          return typeof value === "number" && value >= 1 && value <= 5;
        }
        return typeof value === "number";
  
      case "boolean":
        // ✅ Ensure useDefault action has a boolean value
        if (actionType === "useDefault") {
          return typeof value === "boolean";
        }
        return false;
  
      default:
        return false;
    }
}
  
async function applyActionToDepartment(department, actions, scenario) {
    let messages = [];

    console.log("Department: ", department.name)
    console.log("Role: ", department.role)
  
    for (const action of actions) {
        let { action: actionType, data } = action;
        let { dataType, value } = data;

        console.log("Data Type: ", dataType)
        console.log("Value: ", value)

        // Convert to number if needed
        if ((dataType === "number" || dataType === "percent") && typeof value === "string" && !isNaN(value)) {
            value = Number(value);
        }

        // Convert to boolean if needed
        if (dataType === "boolean" && typeof value === "string") {
            value = value === "true";  // Convert "true" → true and "false" → false
        }

        let message = ""; // Placeholder for the action message

        switch (actionType) {
            case "defaultWorkstation": {
                const space = scenario.spaces.find(space => space._id.toString() === value);
                if (space) {
                    department.individualWorkSeating.defaultWorkstation = space;
                    department.individualWorkSeating.useDefault = false;
                    message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} default workstation to ${space.fullName} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                }
                break;
            }
            case "defaultOffice": {
                const space = scenario.spaces.find(space => space._id.toString() === value);
                if (space) {
                    department.individualWorkSeating.defaultOffice = space;
                    department.individualWorkSeating.useDefault = false;
                    message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} default office to ${space.fullName} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                }
                
                break;
            }
            case "percentAssigned":
                department.individualWorkSeating.percentAssigned = value;
                department.individualWorkSeating.useDefault = false;
                message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} to ${value}% assigned <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                break;
            case "dsr":
                department.individualWorkSeating.dsr = value;
                department.individualWorkSeating.useDefault = false;
                message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} sharing ratio to ${value}:1 <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                break;
            case "assignedPercentEnclosed":
                department.individualWorkSeating.assignedPercentEnclosed = value;
                department.individualWorkSeating.useDefault = false;
                message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} assigned seats to ${value}% offices <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                break;
            case "sharedPercentEnclosed":
                department.individualWorkSeating.sharedPercentEnclosed = value;
                department.individualWorkSeating.useDefault = false;
                message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} shared seats to ${value}% offices <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                break;
            case "useDefault":
                department.individualWorkSeating.useDefault = value;
                message = `Reset ${department.name}${department.role ? ` (${department.role})` : ''} back to default settings <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
                break;
            default:
                console.error(`Unknown action: ${actionType}`);
        }

        if (message) {
            messages.push(message);
        }
    }

    console.log("Department Assumptions:")
    console.log(department.individualWorkSeating)

    // Calc Seats
    const hc = department.planningHeadcount
    // console.log("HC: ", hc)

    const assignedPop = Math.round(hc * department.individualWorkSeating.percentAssigned / 100)
    // console.log("Assigned Pop: ", assignedPop)
    const sharingPop = hc - assignedPop

    // console.log("sharingPop:", sharingPop )

    const sharingRatio = department.individualWorkSeating.dsr
    // console.log("Sharing Ratio: ", sharingRatio)

    const sharedSeats = Math.round(sharingPop / sharingRatio);
    // console.log("Shared Seats: ", sharedSeats)

    // Assigned Calcs
    const countAssignedOffices =  Math.round(assignedPop * department.individualWorkSeating.assignedPercentEnclosed / 100);
    const countAssignedWorkstations = assignedPop - countAssignedOffices;

    // Unassigned Calcs
    const countUnassignedOffices =  Math.round(sharedSeats * department.individualWorkSeating.sharedPercentEnclosed / 100);
    const countUnassignedWorkstations = sharedSeats - countUnassignedOffices;

    // console.log("countAssignedOffices")
    // console.log(countAssignedOffices)
    // console.log("countAssignedWorkstations")
    // console.log(countAssignedWorkstations)
    // console.log("countUnassignedOffices")
    // console.log(countUnassignedOffices)
    // console.log("countUnassignedWorkstations")
    // console.log(countUnassignedWorkstations)

    department.seats.workstations.assigned = countAssignedWorkstations;
    department.seats.workstations.shared = countUnassignedWorkstations;
    department.seats.workstations.total = countAssignedWorkstations + countUnassignedWorkstations;

    department.seats.offices.assigned = countAssignedOffices;
    department.seats.offices.shared = countUnassignedOffices;
    department.seats.offices.total = countAssignedOffices + countUnassignedOffices;

    await department.save();
  
    return messages;
}


  


  