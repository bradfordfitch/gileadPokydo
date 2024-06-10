const { Scenario, Project } = require('../models/project');



module.exports.grabDefaultSpaces = async (unitOfMeasurement, userId) => {
    const userMasterProject = await Project.findOne({
        master: true,
        users: userId // Adjusted to match projects where the user is in the 'users' array
    }).populate({
        path: 'scenarios'
    });
    
    if (!userMasterProject) {
        return res.status(404).send("Master project not found for the current user.");
    }
    
    // Find the master scenario related to the unit of measurement within the user's master project
    const defaultScenario = userMasterProject.scenarios.find(scenario => scenario.master === true && scenario.designAssumptions.unitOfMeasurement === unitOfMeasurement);
    
    if (!defaultScenario) {
        throw new Error('No default scenario found for the given unit of measurement.');
    }

    return defaultScenario.spaces;
}

module.exports.grabDefaultAssumptions = async (unitOfMeasurement, userId) => {
    const userMasterProject = await Project.findOne({
        master: true,
        users: userId // Adjusted to match projects where the user is in the 'users' array
    }).populate({
        path: 'scenarios'
    });
    
    if (!userMasterProject) {
        return res.status(404).send("Master project not found for the current user.");
    }
    
    // Find the master scenario related to the unit of measurement within the user's master project
    const defaultScenario = userMasterProject.scenarios.find(scenario => scenario.master === true && scenario.designAssumptions.unitOfMeasurement === unitOfMeasurement);
    
    if (!defaultScenario) {
        throw new Error('No default scenario found for the given unit of measurement.');
    }
    
    return defaultScenario.designAssumptions;
}

module.exports.grabDefaultSeating = async (unitOfMeasurement, userId) => {
    const userMasterProject = await Project.findOne({
        master: true,
        users: userId // Adjusted to match projects where the user is in the 'users' array
    }).populate({
        path: 'scenarios'
    });
    
    if (!userMasterProject) {
        return res.status(404).send("Master project not found for the current user.");
    }
    
    // Find the master scenario related to the unit of measurement within the user's master project
    const defaultScenario = userMasterProject.scenarios.find(scenario => scenario.master === true && scenario.designAssumptions.unitOfMeasurement === unitOfMeasurement);
    
    if (!defaultScenario) {
        throw new Error('No default scenario found for the given unit of measurement.');
    }
    
    return defaultScenario.defaultSeating;
}

module.exports.grabColors = async (unitOfMeasurement, userId) => {
    const userMasterProject = await Project.findOne({
        master: true,
        users: userId // Adjusted to match projects where the user is in the 'users' array
    }).populate({
        path: 'scenarios'
    });
    
    if (!userMasterProject) {
        return res.status(404).send("Master project not found for the current user.");
    }
    
    // Find the master scenario related to the unit of measurement within the user's master project
    const defaultScenario = userMasterProject.scenarios.find(scenario => scenario.master === true && scenario.designAssumptions.unitOfMeasurement === unitOfMeasurement);
    
    if (!defaultScenario) {
        throw new Error('No default scenario found for the given unit of measurement.');
    }
    
    return defaultScenario.categoryColors;
}

module.exports.grabCategoryOrder = async (unitOfMeasurement, userId) => {
    const userMasterProject = await Project.findOne({
        master: true,
        users: userId // Adjusted to match projects where the user is in the 'users' array
    }).populate({
        path: 'scenarios'
    });
    
    if (!userMasterProject) {
        return res.status(404).send("Master project not found for the current user.");
    }
    
    // Find the master scenario related to the unit of measurement within the user's master project
    const defaultScenario = userMasterProject.scenarios.find(scenario => scenario.master === true && scenario.designAssumptions.unitOfMeasurement === unitOfMeasurement);
    
    if (!defaultScenario) {
        throw new Error('No default scenario found for the given unit of measurement.');
    }
    
    return defaultScenario.categoryOrder;
}

module.exports.grabAttributes = async (unitOfMeasurement, userId) => {
    const userMasterProject = await Project.findOne({
        master: true,
        users: userId // Adjusted to match projects where the user is in the 'users' array
    }).populate({
        path: 'scenarios'
    });
    
    if (!userMasterProject) {
        return res.status(404).send("Master project not found for the current user.");
    }
    
    // Find the master scenario related to the unit of measurement within the user's master project
    const defaultScenario = userMasterProject.scenarios.find(scenario => scenario.master === true && scenario.designAssumptions.unitOfMeasurement === unitOfMeasurement);
    
    if (!defaultScenario) {
        throw new Error('No default scenario found for the given unit of measurement.');
    }
    
    return defaultScenario.attributes;
}


module.exports.deleteScenario = async (req, res) => {
    const { projectId, scenarioId } = req.params;
    await Scenario.findByIdAndDelete(scenarioId);
    res.redirect(`/user/projects/${projectId}`);
}


module.exports.grabScenarioAssumptions = (input) => {
    // Define the possible prefixes
    const prefixes = ["scenario.", "preset.", "default."];

    // Find which prefix is used in the input
    let source = prefixes.find(prefix => input.startsWith(prefix));

    // If no valid prefix is found, return an error or handle it accordingly
    if (!source) {
        return { error: "Invalid input" };
    }

    // Remove the prefix to get the name
    let name = input.slice(source.length);

    // Return the object with source and name
    return {
        source: source.slice(0, -1), // Remove the trailing dot from the source
        name: name
    };
}


// module.exports.getDepartments = async (scenarioId) => {
//     try {
//       const scenario = await scenarioId.findbyId(scenarioId);
//       const departments = scenario.departments;
//       return departments;
//     } catch (error) {
//       console.error('Error fetching departments:', error);
//       throw error;
//     }
// }

// module.exports.grabDepartments = async (req, res) => {
//     const { scenarioId } = req.params;
//     const scenario = await Scenario.findById(scenarioId).populate("departments");
//     const departments = scenario.departments
//     for (let department of departments) {
//         console.log(department)
//         const newRow = document.createElement("tr");
//             newRow.innerHTML = `
//                 <td>${department.name}</td>
//                 <td>${department.role}</td>
//                 <td>${department.currentHeadcount}</td>
//                 <td>Future HC placeholder</td>
//                 <td>+/- placeholder</td>
//             `;
//             tableBody.appendChild(newRow);
//     }

// }