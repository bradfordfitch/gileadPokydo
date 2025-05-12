const { Scenario, Project } = require('../models/project');
const XLSX = require('xlsx');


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
    let id = input.slice(source.length);

    // Return the object with source and name
    return {
        source: source.slice(0, -1), // Remove the trailing dot from the source
        id: id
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

module.exports.generateAssumptionsExcel = (scenario) => {
    try {
        // Create a new workbook
        const workbook = XLSX.utils.book_new();
            
        // Filter spaces with quantity
        const spacesWithQty = scenario.spaces.filter(space => {
            return space.onByDefault === true;
        });

        // Create sheet for space assumptions
        const spaceAssumptionsData = [];

        // Add header row
        spaceAssumptionsData.push([
        'Category', 
        'Subcategory', 
        'Name', 
        'Size', 
        'Seats',
        'Allocation Method',
        'Rounding'
        ]);

        // Add data rows
        spacesWithQty.forEach(space => {
        // Generate allocation info text
        let allocationInfo = "";
        
        if (space.category !== "Individual") {
            if (space.category === "Collaboration" && space.composition && scenario.designAssumptions.collaborationAllocation === "Target Collaboration Ratio") {
            allocationInfo = `${space.collabCompositionDescription}`;
            } 
            else if (scenario.designAssumptions.planningMethodology === "Advanced" && space.allocationMethod === "Advanced") {
            allocationInfo = `${space.workpointDescription}`;
            } 
            else {
            allocationInfo = `Primary: ${space.primaryAllocationDescription}`;
            
            if (space.alternativeAllocation && space.alternativeAllocation.x && 
                space.alternativeAllocation.y) {
                allocationInfo += `, Alternative: ${space.alternativeAllocationDescription}`;
            }
            }

            spaceAssumptionsData.push([
                space.category,
                space.subcategory || "",
                space.name,
                space.size && space.size.size ? space.size.size : 0,
                space.seats || "",
                allocationInfo,
                space.primaryAllocation.round
            ]);
        }
        });

        // Create worksheet from data
        const spaceAssumptionsWorksheet = XLSX.utils.aoa_to_sheet(spaceAssumptionsData);

        // Add the worksheet to the workbook
        XLSX.utils.book_append_sheet(workbook, spaceAssumptionsWorksheet, 'Space Assumptions');

        // Create sheet for design assumptions
        const designAssumptionsData = [
            ['Design Assumption', 'Value'],
            ['Unit of Measurement', scenario.designAssumptions.unitOfMeasurement || ''],
            ['Open Circulation', `${scenario.designAssumptions.openCirculation || 0}%`],
            ['Enclosed Circulation', `${scenario.designAssumptions.enclosedCirculation || 0}%`],
            ['Loss Factor', `${scenario.designAssumptions.lossFactor || 0}%`],
            ['Collaboration Allocation', scenario.designAssumptions.collaborationAllocation || ''],
            ['Planning Methodology', scenario.designAssumptions.planningMethodology || '']
        ];
        
        // Only show these fields if collaboration allocation is "Target Collaboration Ratio"
        if (scenario.designAssumptions.collaborationAllocation === "Target Collaboration Ratio") {
            designAssumptionsData.push(['Target Collaboration Ratio', scenario.designAssumptions.targetCollaborationRatio || 0]);
            designAssumptionsData.push(['Percent of Collaboration Seats that are Meeting Rooms', `${scenario.designAssumptions.percentEnclosedCollaboration || 0}%`]);
        }

        if (scenario.designAssumptions.planningMethodology === "Advanced") {
            designAssumptionsData.push(['Planning Show-Up Rate', `${scenario.designAssumptions.planningShowUpRate}%`]);
        }

        // Create worksheet from data
        const designAssumptionsWorksheet = XLSX.utils.aoa_to_sheet(designAssumptionsData);

        // Add the worksheet to the workbook
        XLSX.utils.book_append_sheet(workbook, designAssumptionsWorksheet, 'Design Assumptions');

        // Add this new section in your generateAssumptionsExcel function before the return statement
        // Individual Seating Assumptions
        // Individual Seating Assumptions
        const individualSeatingData = [
            ['Individual Seating Assumption', 'Value']
        ];
        
        // Add common fields with conditional logic
        individualSeatingData.push(['Percent Assigned', `${scenario.defaultSeating?.percentAssigned || 0}%`]);

        // Only add DSR if not 100% assigned
        if ((scenario.defaultSeating?.percentAssigned || 0) < 100) {
            individualSeatingData.push(['Sharing Ratio (DSR)', scenario.defaultSeating?.dsr || 1]);
        }

        // Only add these if using Standard allocation method
        if (scenario.designAssumptions?.individualAllocation === "Standard") {
            const percentAssigned = scenario.defaultSeating?.percentAssigned || 0;
            const assignedPercentEnclosed = scenario.defaultSeating?.assignedPercentEnclosed || 0;
            const sharedPercentEnclosed = scenario.defaultSeating?.sharedPercentEnclosed || 0;
            
            // Only show Percent Offices - Assigned Population if there are assigned seats
            if (percentAssigned > 0) {
            individualSeatingData.push(['Percent Offices - Assigned Population', `${assignedPercentEnclosed}%`]);
            }
            
            // Only add Sharing Population percentage if we have sharing (percentAssigned < 100%)
            if (percentAssigned < 100) {
            individualSeatingData.push(['Percent Offices - Sharing Population', `${sharedPercentEnclosed}%`]);
            }
        
            // Only show default workstation if we have workstations (either assigned or shared)
            const hasAssignedWorkstations = percentAssigned > 0 && assignedPercentEnclosed < 100;
            const hasSharedWorkstations = percentAssigned < 100 && sharedPercentEnclosed < 100;
            
            if (hasAssignedWorkstations || hasSharedWorkstations) {
            individualSeatingData.push(['Default Workstation', scenario.defaultSeating?.defaultWorkstation?.fullName || 'Not specified']);
            }
            
            // Only show default office if we have offices (either assigned or shared)
            const hasAssignedOffices = percentAssigned > 0 && assignedPercentEnclosed > 0;
            const hasSharedOffices = percentAssigned < 100 && sharedPercentEnclosed > 0;
            
            if (hasAssignedOffices || hasSharedOffices) {
            individualSeatingData.push(['Default Office', scenario.defaultSeating?.defaultOffice?.fullName || 'Not specified']);
            }   
        } else if (scenario.designAssumptions?.individualAllocation === "Advanced") {
            // Advanced allocation logic (unchanged from previous response)
            const percentAssigned = scenario.defaultSeating?.percentAssigned || 0;
            const hasAssigned = percentAssigned > 0;
            const hasShared = percentAssigned < 100;
            
            individualSeatingData.push(['', '']);
            individualSeatingData.push(['Advanced Allocation Workstations', '']);
            
            // Create headers based on what's applicable
            let workstationHeader = ['Workstation'];
            if (hasAssigned) workstationHeader.push('Assigned %');
            if (hasShared) workstationHeader.push('Shared %');
            individualSeatingData.push(workstationHeader);
            
            // Filter workstations with composition
            const workstationsWithComposition = scenario.spaces.filter(s => 
            s.subcategory === 'Workstation' && (
                (hasAssigned && (s.individualComposition?.assignedComposition > 0)) ||
                (hasShared && (s.individualComposition?.sharedComposition > 0))
            )
            );
            
            // Add each workstation with its applicable composition percentages
            workstationsWithComposition.forEach(workstation => {
                let row = [workstation.fullName || workstation.name];
                if (hasAssigned) row.push(`${workstation.individualComposition?.assignedComposition || 0}%`);
                if (hasShared) row.push(`${workstation.individualComposition?.sharedComposition || 0}%`);
                individualSeatingData.push(row);
            });
            
            // Add a space between workstations and offices
            individualSeatingData.push(['', '']);
            individualSeatingData.push(['Advanced Allocation Offices', '']);
            
            // Create headers based on what's applicable
            let officeHeader = ['Office'];
            if (hasAssigned) officeHeader.push('Assigned %');
            if (hasShared) officeHeader.push('Shared %');
            individualSeatingData.push(officeHeader);
            
            // Filter offices with composition
            const officesWithComposition = scenario.spaces.filter(s => 
                s.subcategory === 'Office' && (
                    (hasAssigned && (s.individualComposition?.assignedComposition > 0)) ||
                    (hasShared && (s.individualComposition?.sharedComposition > 0))
                )
            );
            
            // Add each office with its applicable composition percentages
            officesWithComposition.forEach(office => {
                let row = [office.fullName || office.name];
                if (hasAssigned) row.push(`${office.individualComposition?.assignedComposition || 0}%`);
                if (hasShared) row.push(`${office.individualComposition?.sharedComposition || 0}%`);
                individualSeatingData.push(row);
            });
        }

        // Create worksheet from data
        const individualSeatingWorksheet = XLSX.utils.aoa_to_sheet(individualSeatingData);

        // Add the worksheet to the workbook
        XLSX.utils.book_append_sheet(workbook, individualSeatingWorksheet, 'Individual Seating');

        if (scenario.designAssumptions.planningMethodology && scenario.designAssumptions.planningMethodology === "Advanced") {
            const workpointCategories = []
            
            let hasWorkpoints = true

            if (!scenario.workpoints) {
                scenario.workpoints = new Map();
                hasWorkpoints = false
            }

            if (hasWorkpoints) {
                scenario.spaces.forEach(space => {
                let efficiency = 100;
                let workpointCoverageIndex = 20;
                let useCoverage = true;
                if (space.onByDefault && space.seats) {
                    if (space.seats > 0) {
                    if (!workpointCategories.some(category => category.name === space.category)) {
                        console.log("Category not yet in categories array")
                        if (scenario.workpoints.has(space.category)) {
                        efficiency = scenario.workpoints.get(space.category).efficiency 
                        workpointCoverageIndex = scenario.workpoints.get(space.category).workpointCoverageIndex,
                        useCoverage = scenario.workpoints.get(space.category).useCoverage 
                        }
            
                        if (space.allocationMethod === "Advanced") {
                        workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [space], standardSpaces: [] })
                        } else {
                        workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [], standardSpaces: [space] })
                        }
                    } else {
                        if (space.allocationMethod === "Advanced") {
                        workpointCategories.find(cat => cat.name === space.category).advancedSpaces.push(space);
                        } else {
                        workpointCategories.find(cat => cat.name === space.category).standardSpaces.push(space);
                        }
                    }
                    } 
                }
                })
            } else {
                scenario.spaces.forEach(space => {
                    let efficiency = 100;
                    let workpointCoverageIndex = 20;
                    let useCoverage = true;
                    if (space.onByDefault && space.seats) {
                        if (space.seats > 0) {
                            if (!workpointCategories.some(category => category.name === space.category)) {
                                if (space.allocationMethod === "Advanced") {
                                    workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [space], standardSpaces: [] })
                                } else {
                                    workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [], standardSpaces: [space] })
                                }
                                } else {
                                if (space.allocationMethod === "Advanced") {
                                    workpointCategories.find(cat => cat.name === space.category).advancedSpaces.push(space);
                                } else {
                                    workpointCategories.find(cat => cat.name === space.category).standardSpaces.push(space);
                                }
                            }
                        }
                    }
                })
            }
            
            // Create sheet for advanced planning methodology
            const advancedPlanningData = [
                ['Categories with Seats', 'Use Coverage', 'Workpoint Coverage Index', 'Efficiency', 'Adjusted Workpoint Coverage Index']
            ];
            
            // Add advanced planning methodology data
            workpointCategories.forEach(category => {
                const adjustedWorkpointCoverageIndex = Math.round((category.workpointCoverageIndex / 100) / (category.efficiency / 100) * 100);
                advancedPlanningData.push([
                    category.name,
                    category.useCoverage ? 'Yes' : 'No',
                    category.useCoverage ? `${category.workpointCoverageIndex}%` : '',
                    category.useCoverage ? `${category.efficiency}%` : '',
                    category.useCoverage ? `${adjustedWorkpointCoverageIndex}%` : ''
                ]);
            });
            
            // Create worksheet from data
            const advancedPlanningWorksheet = XLSX.utils.aoa_to_sheet(advancedPlanningData);
            
            // Add the worksheet to the workbook
            XLSX.utils.book_append_sheet(workbook, advancedPlanningWorksheet, 'Workpoint Coverage Planning');

        }

        return workbook;
    } catch (error) {
        console.error('Error generating Excel file:', error);
    }
    
}