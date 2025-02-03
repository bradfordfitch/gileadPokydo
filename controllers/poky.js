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
        if (actionType === "defaultWorkstation" || actionType === "defaultOffice") {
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
                    message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} default workstation to ${space.fullName}`;
                }
                break;
            }
            case "defaultOffice": {
                const space = scenario.spaces.find(space => space._id.toString() === value);
                if (space) {
                    department.individualWorkSeating.defaultOffice = space;
                    department.individualWorkSeating.useDefault = false;
                    message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} default office to ${space.fullName}`;
                }
                
                break;
            }
            case "percentAssigned":
                department.individualWorkSeating.percentAssigned = value;
                department.individualWorkSeating.useDefault = false;
                message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} to ${value}% assigned`;
                break;
            case "dsr":
                department.individualWorkSeating.dsr = value;
                department.individualWorkSeating.useDefault = false;
                message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} sharing ratio to ${value}:1`;
                break;
            case "assignedPercentEnclosed":
                department.individualWorkSeating.assignedPercentEnclosed = value;
                department.individualWorkSeating.useDefault = false;
                message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} assigned seats to ${value}% offices`;
                break;
            case "sharedPercentEnclosed":
                department.individualWorkSeating.sharedPercentEnclosed = value;
                department.individualWorkSeating.useDefault = false;
                message = `Set ${department.name}${department.role ? ` (${department.role})` : ''} shared seats to ${value}% offices`;
                break;
            case "useDefault":
                department.individualWorkSeating.useDefault = value;
                message = `Reset ${department.name}${department.role ? ` (${department.role})` : ''} back to default settings`;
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


  


  