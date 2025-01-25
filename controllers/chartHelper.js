const { Scenario } = require("../models/project");
const area = require("./area")

const viabilityMatrix = {
    spaceCategory: {
      rentableArea: true, usableArea: true, netArea: true, money: false,
      seats: true, workstations: false, offices: false,
      settings: true, workpoints: true, components: false, area: false
    },
    spaceSubcategory: {
      rentableArea: true, usableArea: true, netArea: true, money: false,
      seats: true, workstations: false, offices: false,
      settings: true, workpoints: true, components: false, area: false
    },
    department: {
      rentableArea: true, usableArea: true, netArea: true, money: true,
      seats: true, workstations: false, offices: false,
      settings: true, workpoints: true, components: false, area: false
    },
    componentCategory: {
      rentableArea: false, usableArea: false, netArea: false, money: true,
      seats: false, workstations: false, offices: false,
      settings: false, workpoints: false, components: true, area: false
    },
    financialCategory: {
      rentableArea: false, usableArea: false, netArea: false, money: true,
      seats: false, workstations: false, offices: false,
      settings: false, workpoints: false, components: false, area: false
    },
    workstationsAndOffices: {
      rentableArea: true, usableArea: true, netArea: true, money: true,
      seats: true, workstations: true, offices: true,
      settings: true, workpoints: true, components: false, area: false
    },
    workstationsAndOfficesByAssignment: {
      rentableArea: true, usableArea: true, netArea: true, money: true,
      seats: true, workstations: true, offices: true,
      settings: true, workpoints: true, components: false, area: false
    },
    areaType: {
      rentableArea: false, usableArea: false, netArea: false, money: false,
      seats: false, workstations: false, offices: false,
      settings: false, workpoints: false, components: false, area: true
    }
};
  
// Function to check viability
module.exports.checkComboValidity = (category, valueType) => {
    if (viabilityMatrix[category] && valueType in viabilityMatrix[category]) {
      return viabilityMatrix[category][valueType];
    }
    return false; // Default to false if category or valueType is not found
}

module.exports.checkFilterValidity = (filterCategory, valueType, category) => {
    let filterIsValid = false;
    
    if (filterCategory === "department") {
        const validValueTypes = ['seats', 'workstations', 'offices']
        const validCategories = ['department', 'workstationsAndOffices', 'workstationsAndOfficesByAssignment']

        filterIsValid = validValueTypes.includes(valueType) || validCategories.includes(category);
    }

    if (filterCategory === "spaceCategory") {
        const validValueTypes = ['rentableArea', 'usableArea', 'netArea', 'seats', 'settings', 'workpoints']
        const validCategories = ['spaceCategory']

        filterIsValid = validValueTypes.includes(valueType) || validCategories.includes(category);
    }

    if (filterCategory === "spaceSubcategory") {
        const validValueTypes = ['rentableArea', 'usableArea', 'netArea', 'seats', 'settings', 'workpoints']
        const validCategories = ['spaceCategory', 'spaceSubcategory']

        filterIsValid = validValueTypes.includes(valueType) || validCategories.includes(category);
    }

    if (filterCategory === "componentCategory") {
        const validValueTypes = ['components', 'money']
        const validCategories = ['componentCategory']

        filterIsValid = validValueTypes.includes(valueType) || validCategories.includes(category);
    }

    return filterIsValid
}

// For Area flow for workstations and offices
function combineWorkstations(workstations) {
    const combinedWorkstations = {};
  
    const processSpaces = (spaces, type) => {
      spaces.forEach(space => {
        const id = space.object._id.toString();
        if (!combinedWorkstations[id]) {
          combinedWorkstations[id] = {
            object: space.object,
            assignedQty: 0,
            sharedQty: 0,
            totalQty: 0,
          };
        }
        combinedWorkstations[id][type] += space.qty;
        combinedWorkstations[id].totalQty += space.qty;
      });
    };
  
    processSpaces(workstations.assigned.spaces, 'assignedQty');
    processSpaces(workstations.shared.spaces, 'sharedQty');
  
    return Object.values(combinedWorkstations);
}

function combineOffices(offices) {
    const combinedOffices = {};

    const processSpaces = (spaces, type) => {
        spaces.forEach(space => {
        const id = space.object._id.toString();
        if (!combinedOffices[id]) {
            combinedOffices[id] = {
            object: space.object,
            assignedQty: 0,
            sharedQty: 0,
            totalQty: 0,
            };
        }
        combinedOffices[id][type] += space.qty;
        combinedOffices[id].totalQty += space.qty;
        });
    };

    processSpaces(offices.assigned.spaces, 'assignedQty');
    processSpaces(offices.shared.spaces, 'sharedQty');

    return Object.values(combinedOffices);
}

module.exports.grabChartData = async (scenarioId, category, valueType, isFiltered, filterCategory = '', byOnly = [], everythingExcept = []) => {
    // Data Structure
        // Array of objects {label: string, value: number, color: hex with hash}
    let data = []

    const scenario = await Scenario.findById(scenarioId).populate("departments");

    if (!scenario) {
        return
    }

    const { flow } = scenario;

    const addDataToData = (label, value, hasColor = false, color = '') => {
        if (hasColor) {
            data.push({ label, value, color})
        } else {
            data.push({ label, value })
        }
    }

    switch (category) {
        case "spaceCategory":
            if (
                valueType === 'rentableArea' ||
                valueType === 'usableArea' ||
                valueType === 'netArea'
            ) {
                if (!isFiltered) {
                    // Iterate over the Map directly
                    for (const [category, totals] of scenario.categoryTotals.entries()) {
                        let categoryColor = '';
                        if (scenario.categoryColors) {
                            categoryColor = scenario.categoryColors.find(
                                (c) => c.category === category
                            )?.color || '';
                        }
                        addDataToData(category, totals[valueType], !!categoryColor, categoryColor);
                    }
                } else {
                    // Determine which categories to include or exclude
                    const byOnlyThis = byOnly.length > 0;
                    let filteredCategories;

                    if (byOnlyThis) {
                        // Include only categories in byOnly
                        filteredCategories = Array.from(scenario.categoryTotals.entries()).filter(
                            ([category]) => byOnly.includes(category)
                        );
                    } else {
                        // Exclude categories in everythingExcept
                        filteredCategories = Array.from(scenario.categoryTotals.entries()).filter(
                            ([category]) => !everythingExcept.includes(category)
                        );
                    }

                    // Add filtered categories to the data array
                    filteredCategories.forEach(([category, totals]) => {
                        let categoryColor = '';
                        if (scenario.categoryColors) {
                            categoryColor = scenario.categoryColors.find(
                                (c) => c.category === category
                            )?.color || '';
                        }
                        addDataToData(category, totals[valueType], !!categoryColor, categoryColor);
                    });
                }
            }

            if (valueType === 'seats') {
                if (!isFiltered) {  
                    const categories = Array.from(scenario.categoryTotals.keys());
                    
                    categories.forEach(cat => {
                        if (cat === 'Individual') {
                            const individualSeats = scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all

                            let categoryColor = '';
                            if (scenario.categoryColors) {
                                categoryColor = scenario.categoryColors.find(
                                    (c) => c.category === category
                                )?.color || '';
                            }

                            addDataToData(cat, individualSeats, !!categoryColor, categoryColor)
                        }

                        const spaces = scenario.spaces.filter(space => space.onByDefault === true && space.category === cat && space.seats > 0)
                        let subtotal = 0
                        spaces.forEach(space => {
                            subtotal += (space.seats * space.finalQty)
                        })

                        if (subtotal > 0) {
                            let categoryColor = '';
                            
                            if (scenario.categoryColors) {
                                categoryColor = scenario.categoryColors.find(
                                    (c) => c.category === category
                                )?.color || '';
                            }

                            addDataToData(cat, subtotal, !!categoryColor, categoryColor);
                        }

                    })
                } else {    
                    // Filtering logic
                    if (filterCategory === 'spaceCategory') {
                        // Example: Give me seats for just "Individual" and "Collaboration"
                        const filteredCategories = Array.from(scenario.categoryTotals.keys()).filter((cat) =>
                            byOnly.length > 0 ? byOnly.includes(cat) : !everythingExcept.includes(cat)
                        );

                        filteredCategories.forEach((cat) => {
                            if (cat === 'Individual') {
                                const individualSeats =
                                    scenario.summaryStats.workstations.all +
                                    scenario.summaryStats.offices.all;

                                let categoryColor = '';
                                if (scenario.categoryColors) {
                                    categoryColor = scenario.categoryColors.find(
                                        (c) => c.category === cat
                                    )?.color || '';
                                }

                                addDataToData(cat, individualSeats, !!categoryColor, categoryColor);
                            }

                            const spaces = scenario.spaces.filter(
                                (space) => space.onByDefault === true && space.category === cat && space.seats > 0
                            );
                            let subtotal = 0;
                            spaces.forEach((space) => {
                                subtotal += space.seats * space.finalQty;
                            });

                            if (subtotal > 0) {
                                let categoryColor = '';

                                if (scenario.categoryColors) {
                                    categoryColor = scenario.categoryColors.find(
                                        (c) => c.category === cat
                                    )?.color || '';
                                }

                                addDataToData(cat, subtotal, !!categoryColor, categoryColor);
                            }
                        });
                    }

                    // if (filterCategory === 'spaceSubcategory') {
                    //     // Example: Show me seats excluding "First floor amenity"
                    //     const spaces = scenario.spaces.filter((space) => {
                    //         if (byOnly.length > 0) {
                    //             return byOnly.includes(space.subcategory) && space.onByDefault === true && space.seats > 0;
                    //         } else {
                    //             return !everythingExcept.includes(space.subcategory) && space.onByDefault === true && space.seats > 0;
                    //         }
                    //     });

                    //     const subcategoryTotals = new Map();

                    //     spaces.forEach((space) => {
                    //         const subcategory = space.subcategory;
                    //         const seats = space.seats * space.finalQty;

                    //         if (subcategoryTotals.has(subcategory)) {
                    //             subcategoryTotals.set(subcategory, subcategoryTotals.get(subcategory) + seats);
                    //         } else {
                    //             subcategoryTotals.set(subcategory, seats);
                    //         }
                    //     });

                    //     subcategoryTotals.forEach((subtotal, subcategory) => {
                    //         if (subtotal > 0) {
                    //             let subcategoryColor = '';

                    //             if (scenario.categoryColors) {
                    //                 subcategoryColor = scenario.categoryColors.find(
                    //                     (c) => c.category === subcategory
                    //                 )?.color || '';
                    //             }

                    //             addDataToData(subcategory, subtotal, !!subcategoryColor, subcategoryColor);
                    //         }
                    //     });
                    // }
                }
            }

            if (valueType === 'settings') {
                if (!isFiltered) {  
                    const categories = Array.from(scenario.categoryTotals.keys());
                    
                    categories.forEach(cat => {
                        if (cat === 'Individual') {
                            const individualSeats = scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all

                            let categoryColor = '';
                            if (scenario.categoryColors) {
                                categoryColor = scenario.categoryColors.find(
                                    (c) => c.category === category
                                )?.color || '';
                            }

                            addDataToData(cat, individualSeats, !!categoryColor, categoryColor)
                        }

                        const spaces = scenario.spaces.filter(space => space.onByDefault === true && space.category === cat)
                        let subtotal = 0
                        spaces.forEach(space => {
                            subtotal += space.finalQty
                        })

                        if (subtotal > 0) {
                            let categoryColor = '';
                            
                            if (scenario.categoryColors) {
                                categoryColor = scenario.categoryColors.find(
                                    (c) => c.category === category
                                )?.color || '';
                            }

                            addDataToData(cat, subtotal, !!categoryColor, categoryColor);
                        }

                    })
                } else {    
                    // Filtering logic
                    if (filterCategory === 'spaceCategory') {
                        // Example: Give me seats for just "Individual" and "Collaboration"
                        const filteredCategories = Array.from(scenario.categoryTotals.keys()).filter((cat) =>
                            byOnly.length > 0 ? byOnly.includes(cat) : !everythingExcept.includes(cat)
                        );

                        filteredCategories.forEach((cat) => {
                            if (cat === 'Individual') {
                                const individualSeats =
                                    scenario.summaryStats.workstations.all +
                                    scenario.summaryStats.offices.all;

                                let categoryColor = '';
                                if (scenario.categoryColors) {
                                    categoryColor = scenario.categoryColors.find(
                                        (c) => c.category === cat
                                    )?.color || '';
                                }

                                addDataToData(cat, individualSeats, !!categoryColor, categoryColor);
                            }

                            const spaces = scenario.spaces.filter(
                                (space) => space.onByDefault === true && space.category === cat
                            );
                            let subtotal = 0;
                            spaces.forEach((space) => {
                                subtotal += space.finalQty;
                            });

                            if (subtotal > 0) {
                                let categoryColor = '';

                                if (scenario.categoryColors) {
                                    categoryColor = scenario.categoryColors.find(
                                        (c) => c.category === cat
                                    )?.color || '';
                                }

                                addDataToData(cat, subtotal, !!categoryColor, categoryColor);
                            }
                        });
                    }
                }
            }

            if (valueType === 'workpoints') {
                if (!isFiltered) {
                    // Iterate over the Map directly
                    for (const [category, workpointData] of scenario.workpoints.entries()) {
                        const totalWorkpoints = Math.round(workpointData.totalSeats * (workpointData.efficiency / 100));
            
                        let categoryColor = '';
                        if (scenario.categoryColors) {
                            categoryColor = scenario.categoryColors.find(
                                (c) => c.category === category
                            )?.color || '';
                        }
            
                        addDataToData(category, totalWorkpoints, !!categoryColor, categoryColor);
                    }
                } else {
                    // Filtering logic
                    if (filterCategory === 'spaceCategory') {
                        // Example: Only include "Individual" and "Collaboration" categories
                        const filteredCategories = Array.from(scenario.workpoints.entries()).filter(([category]) =>
                            byOnly.length > 0 ? byOnly.includes(category) : !everythingExcept.includes(category)
                        );
            
                        filteredCategories.forEach(([category, workpointData]) => {
                            const totalWorkpoints = Math.round(workpointData.totalSeats * (workpointData.efficiency / 100));
            
                            let categoryColor = '';
                            if (scenario.categoryColors) {
                                categoryColor = scenario.categoryColors.find(
                                    (c) => c.category === category
                                )?.color || '';
                            }
            
                            addDataToData(category, totalWorkpoints, !!categoryColor, categoryColor);
                        });
                    }
            
                    // Subcategory filter logic (if applicable)
                    if (filterCategory === 'spaceSubcategory') {
                        // Example: Filtering spaces by subcategories
                        const filteredSpaces = scenario.spaces.filter((space) => {
                            if (byOnly.length > 0) {
                                return byOnly.includes(space.subcategory) && space.onByDefault === true;
                            } else {
                                return !everythingExcept.includes(space.subcategory) && space.onByDefault === true;
                            }
                        });
            
                        const subcategoryTotals = new Map();
            
                        filteredSpaces.forEach((space) => {
                            const subcategory = space.subcategory;
                            const seats = space.seats * (space.efficiency / 100);
            
                            if (subcategoryTotals.has(subcategory)) {
                                subcategoryTotals.set(subcategory, subcategoryTotals.get(subcategory) + seats);
                            } else {
                                subcategoryTotals.set(subcategory, seats);
                            }
                        });
            
                        subcategoryTotals.forEach((totalWorkpoints, subcategory) => {
                            let subcategoryColor = '';
                            if (scenario.categoryColors) {
                                subcategoryColor = scenario.categoryColors.find(
                                    (c) => c.category === subcategory
                                )?.color || '';
                            }
            
                            addDataToData(subcategory, Math.round(totalWorkpoints), !!subcategoryColor, subcategoryColor);
                        });
                    }
                }
            }
            
            break;
        ////////////////////////////
        ////////////////////////////
        case "spaceSubcategory": {
            if (
                valueType === 'rentableArea' ||
                valueType === 'usableArea' ||
                valueType === 'netArea'
            ) {
                // Map to store subcategory totals
                const subcategoryTotals = new Map();
        
                const turnedOnSpaces = scenario.spaces.filter(space => space.onByDefault === true);
        
                // Iterate over spaces to calculate totals
                turnedOnSpaces.forEach((space) => {
                    const subcategory = space.subcategory || `${space.category} - No Subcategory`;
        
                    // Check if the subcategory is already in the map, otherwise initialize it
                    if (!subcategoryTotals.has(subcategory)) {
                        subcategoryTotals.set(subcategory, 0);
                    }
        
                    // Accumulate the relevant area value
                    subcategoryTotals.set(
                        subcategory,
                        subcategoryTotals.get(subcategory) + space[valueType]
                    );
                });
        
                // Handle Workstations and Offices based on flow type
                if (subcategoryTotals.has("Workstation") || subcategoryTotals.has("Office")) {
                    if (flow === 'Headcount') {
                        // Existing logic for headcount
                        const workstations = Array.from(scenario.workstations.values());
                        let workstationTotalNetArea = 0;
                        workstations.forEach((ws) => {
                            workstationTotalNetArea += ws.size * ws.qty;
                        });
        
                        let workstationArea = workstationTotalNetArea;
                        if (valueType === "usableArea") {
                            const circulationFactor = scenario.designAssumptions.openCirculation / 100;
                            workstationArea = workstationTotalNetArea / (1 - circulationFactor);
                        } else if (valueType === "rentableArea") {
                            const circulationFactor = scenario.designAssumptions.openCirculation / 100;
                            const lossFactor = scenario.designAssumptions.lossFactor / 100;
                            workstationArea = (workstationTotalNetArea / (1 - circulationFactor)) * (1 + lossFactor);
                        }
                        subcategoryTotals.set("Workstation", Math.round(workstationArea));
        
                        // Handle Offices for Headcount flow
                        const offices = Array.from(scenario.offices.values());
                        let officeTotalNetArea = 0;
                        offices.forEach((office) => {
                            officeTotalNetArea += office.size * office.qty;
                        });
        
                        let officeArea = officeTotalNetArea;
                        if (valueType === "usableArea") {
                            const circulationFactor = scenario.designAssumptions.enclosedCirculation / 100;
                            officeArea = officeTotalNetArea / (1 - circulationFactor);
                        } else if (valueType === "rentableArea") {
                            const circulationFactor = scenario.designAssumptions.enclosedCirculation / 100;
                            const lossFactor = scenario.designAssumptions.lossFactor / 100;
                            officeArea = (officeTotalNetArea / (1 - circulationFactor)) * (1 + lossFactor);
                        }
                        subcategoryTotals.set("Office", Math.round(officeArea));
        
                    } else if (flow === 'Area') {
                        console.log("Grabbing workstations and offices")
                        // Fetch workstation and office data dynamically
                        const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);

                        console.log("Workstations:")
                        console.log(workstations)

                        console.log("Offices:")
                        console.log(offices)
        
                        // Process and combine workstation data
                        const combinedWorkstations = combineWorkstations(workstations);
                        console.log("Combined Workstations:")
                        console.log(combinedWorkstations)
                        let workstationArea = combinedWorkstations.reduce((sum, ws) => sum + (ws.object.size.size * ws.totalQty), 0);

                        if (valueType === "usableArea") {
                            const circulationFactor = scenario.designAssumptions.openCirculation / 100;
                            workstationArea = workstationArea / (1 - circulationFactor);
                        } else if (valueType === "rentableArea") {
                            const circulationFactor = scenario.designAssumptions.openCirculation / 100;
                            const lossFactor = scenario.designAssumptions.lossFactor / 100;
                            workstationArea = (workstationArea / (1 - circulationFactor)) * (1 + lossFactor);
                        }
                        
                        subcategoryTotals.set("Workstation", Math.round(workstationArea));
        
                        // Process and combine office data
                        const combinedOffices = combineOffices(offices);
                        let officeTotalArea = combinedOffices.reduce((sum, off) => sum + (off.object.size.size * off.totalQty), 0);
                        
                        
                        if (valueType === "usableArea") {
                            const circulationFactor = scenario.designAssumptions.enclosedCirculation / 100;
                            officeTotalArea = officeTotalArea / (1 - circulationFactor);
                        } else if (valueType === "rentableArea") {
                            const circulationFactor = scenario.designAssumptions.enclosedCirculation / 100;
                            const lossFactor = scenario.designAssumptions.lossFactor / 100;
                            officeTotalArea = (officeTotalArea / (1 - circulationFactor)) * (1 + lossFactor);
                        }

                        subcategoryTotals.set("Office", Math.round(officeTotalArea));
                    }
                }
        
                // Handle filtering logic
                const addSubcategoriesToData = (subcategoryData) => {
                    subcategoryData.forEach(([subcategory, total]) => {
                        let subcategoryColor = '';
                        if (scenario.categoryColors) {
                            subcategoryColor = scenario.categoryColors.find(
                                (c) => c.category === subcategory
                            )?.color || '';
                        }
                        addDataToData(subcategory, total, !!subcategoryColor, subcategoryColor);
                    });
                };
        
                if (!isFiltered) {
                    addSubcategoriesToData(Array.from(subcategoryTotals.entries()));
                } else {
                    const byOnlyThis = byOnly.length > 0;
                    let filteredSubcategories;
        
                    if (byOnlyThis) {
                        filteredSubcategories = Array.from(subcategoryTotals.entries()).filter(
                            ([subcategory]) => byOnly.includes(subcategory)
                        );
                    } else {
                        filteredSubcategories = Array.from(subcategoryTotals.entries()).filter(
                            ([subcategory]) => !everythingExcept.includes(subcategory)
                        );
                    }
        
                    addSubcategoriesToData(filteredSubcategories);
                }
            }

            if (valueType === 'settings' || valueType === 'seats') {
                // Map to store subcategory totals
                const subcategoryTotals = new Map();
            
                const turnedOnSpaces = scenario.spaces.filter(space => space.onByDefault === true && space.seats > 0);
            
                // Iterate over spaces to calculate totals
                turnedOnSpaces.forEach((space) => {
                    const subcategory = space.subcategory || `${space.category} - No Subcategory`;
            
                    // Check if the subcategory is already in the map, otherwise initialize it
                    if (!subcategoryTotals.has(subcategory)) {
                        subcategoryTotals.set(subcategory, 0);
                    }
            
                    // Accumulate the relevant seat or settings value
                    if (valueType === 'seats') {
                        subcategoryTotals.set(
                            subcategory,
                            subcategoryTotals.get(subcategory) + (space.seats * space.finalQty)
                        );
                    } else if (valueType === 'settings') {
                        subcategoryTotals.set(
                            subcategory,
                            subcategoryTotals.get(subcategory) + space.finalQty
                        );
                    }
                });
            
                // Handle Workstations and Offices based on flow type
                if (subcategoryTotals.has("Workstation") || subcategoryTotals.has("Office")) {
                    if (flow === 'Headcount') {
                        subcategoryTotals.set("Workstation", scenario.summaryStats.workstations.all);
                        subcategoryTotals.set("Office", scenario.summaryStats.offices.all);
                    } else if (flow === 'Area') {
                        console.log("Grabbing workstations and offices");
                        // Fetch workstation and office data dynamically for 'Area' flow
                        const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);
            
                        console.log("Workstations:");
                        console.log(workstations);
            
                        console.log("Offices:");
                        console.log(offices);
            
                        // Process and combine workstation data
                        const combinedWorkstations = combineWorkstations(workstations);
                        let workstationTotalQty = combinedWorkstations.reduce((sum, ws) => sum + ws.totalQty, 0);
                        subcategoryTotals.set("Workstation", workstationTotalQty);
            
                        // Process and combine office data
                        const combinedOffices = combineOffices(offices);
                        let officeTotalQty = combinedOffices.reduce((sum, off) => sum + off.totalQty, 0);
                        subcategoryTotals.set("Office", officeTotalQty);
                    }
                }
            
                // Handle filtering logic
                const addSubcategoriesToData = (subcategoryData) => {
                    subcategoryData.forEach(([subcategory, total]) => {
                        addDataToData(subcategory, total);
                    });
                };
            
                if (!isFiltered) {
                    addSubcategoriesToData(Array.from(subcategoryTotals.entries()));
                } else {
                    const byOnlyThis = byOnly.length > 0;
                    let filteredSubcategories;
            
                    if (byOnlyThis) {
                        filteredSubcategories = Array.from(subcategoryTotals.entries()).filter(
                            ([subcategory]) => byOnly.includes(subcategory)
                        );
                    } else {
                        filteredSubcategories = Array.from(subcategoryTotals.entries()).filter(
                            ([subcategory]) => !everythingExcept.includes(subcategory)
                        );
                    }
            
                    addSubcategoriesToData(filteredSubcategories);
                }
            }
            break;
        }
        
        ////////////////////////////
        case "department": {
            // Value Types: areas, seats, workstations, offices
            scenario.departments.forEach(department => {
                let deptName;
                if (department.role) {
                    deptName = `${department.name} (${department.role})`;
                } else {
                    deptName = department.name;
                }
            
                // Apply filtering logic if isFiltered is true
                if (isFiltered) {
                    if (byOnly.length > 0 && !byOnly.includes(department.name)) {
                        return; // Skip departments not in the byOnly list
                    }
                    if (everythingExcept.length > 0 && everythingExcept.includes(department.name)) {
                        return; // Skip departments that are in the everythingExcept list
                    }
                }
            
                if (valueType === 'rentableArea' || valueType === 'usableArea' || valueType === 'netArea') {
                    if (valueType === 'rentableArea') {
                        addDataToData(deptName, department.area.total.rentable);
                    }
            
                    if (valueType === 'usableArea') {
                        addDataToData(deptName, department.area.total.usable);
                    }
            
                    if (valueType === 'netArea') {
                        addDataToData(deptName, department.area.total.net);
                    }
                }
            
                if (valueType === 'seats' || valueType === 'workstations' || valueType === 'offices') {
                    const workstations = department.seats.workstations.total;
                    const offices = department.seats.offices.total;
                    const seats = workstations + offices;
            
                    if (valueType === 'workstations') {
                        addDataToData(deptName, workstations);
                    }
            
                    if (valueType === 'offices') {
                        addDataToData(deptName, offices);
                    }
            
                    if (valueType === 'seats') {
                        addDataToData(deptName, seats);
                    }
                }
            });
            
            break;
        }
        ////////////////////////////
        case "componentCategory": {
            // Value Types: Money, Components
            if (valueType === 'components') {
                console.log("componentCategory x components");
            
                // Object to store subtotal counts for each category
                const categoryCounts = {};
            
                // Iterate through each space in the scenario
                scenario.spaces.forEach(space => {
                    if (space.attributes && space.attributes.length > 0) {
                        space.attributes.forEach(attribute => {
                            const { category, qty } = attribute;
            
                            // Apply filtering logic if isFiltered is true and filterCategory is "components"
                            if (isFiltered && filterCategory === 'components') {
                                if (byOnly.length > 0 && !byOnly.includes(category)) {
                                    return; // Skip categories not in the byOnly list
                                }
                                if (everythingExcept.length > 0 && everythingExcept.includes(category)) {
                                    return; // Skip categories that are in the everythingExcept list
                                }
                            }
            
                            // Accumulate quantities per category
                            if (categoryCounts[category]) {
                                categoryCounts[category] += (qty * space.finalQty);
                            } else {
                                categoryCounts[category] = (qty * space.finalQty);
                            }
                        });
                    }
                });
            
                // Use addDataToData function for each category subtotal
                Object.entries(categoryCounts).forEach(([category, count]) => {
                    addDataToData(category, count);
                });
            }            

            if (valueType === 'money') {
                console.log("componentCategory x components")
                // Object to store subtotal counts for each category
                const categoryCounts = {};

                // Iterate through each space in the scenario
                scenario.spaces.forEach(space => {
                    // console.log("Space: ", space.name)
                    // console.log("Attributes for ", space.name, ": ", space.attributes)
                    if (space.attributes && space.attributes.length > 0) {
                        // console.log("On space: ", space)
                        space.attributes.forEach(attribute => {
                            // console.log("attribute: ", attribute)
                            // Extract category and quantity
                            const { category, qty, price } = attribute;

                            // Apply filtering logic if isFiltered is true and filterCategory is "components"
                            if (isFiltered && filterCategory === 'components') {
                                if (byOnly.length > 0 && !byOnly.includes(category)) {
                                    return; // Skip categories not in the byOnly list
                                }
                                if (everythingExcept.length > 0 && everythingExcept.includes(category)) {
                                    return; // Skip categories that are in the everythingExcept list
                                }
                            }
        
                            // Accumulate quantities per category
                            if (categoryCounts[category]) {
                                categoryCounts[category] += (qty * space.finalQty * price);
                            } else {
                                categoryCounts[category] = (qty * space.finalQty * price);
                            }
                            });
                    }
                });

                // Use addDataToData function for each category subtotal
                Object.entries(categoryCounts).forEach(([category, count]) => {
                    addDataToData(category, count);
                });
            }
            
            break;
        }
        ////////////////////////////
        case "financialCategory": {
            if (valueType === 'money') {
                // Value Types: Money
                const leaseCost = Math.round(scenario.financials.rentalRate * scenario.financials.leaseTerm * scenario.totalArea.rentable);
                const costToBuild = Math.round(scenario.financials.costToBuild * scenario.totalArea.usable);

                let componentCost = 0;
                // Iterate through each space in the scenario
                scenario.spaces.forEach(space => {
                    // console.log("Space: ", space.name)
                    // console.log("Attributes for ", space.name, ": ", space.attributes)
                    if (space.attributes && space.attributes.length > 0) {
                        // console.log("On space: ", space)
                        space.attributes.forEach(attribute => {
                            // console.log("attribute: ", attribute)
                            // Extract category and quantity
                            const { qty, price } = attribute;
                            componentCost += (qty * space.finalQty * price)
                        });
                    }
                });

                addDataToData("Lease Cost", leaseCost)
                addDataToData("Cost to Build", costToBuild)
                addDataToData("Space Component Cost", componentCost)
            }

            break;
        }
        ////////////////////////////
        case "workstationsAndOffices": {
            // Value Types: Areas, Seats
        
            if (valueType === 'seats' || valueType === 'workstations' || valueType === 'offices' || valueType === 'settings') {
                if (flow === 'Headcount') {
                    if (!isFiltered) {
                        addDataToData("Workstations", scenario.summaryStats.workstations.all);
                        addDataToData("Offices", scenario.summaryStats.offices.all);
                    } else {
                        if (filterCategory === 'department') {
                            let totalWorkstations = 0;
                            let totalOffices = 0;
        
                            scenario.departments.forEach(department => {
                                if (byOnly.length > 0 && !byOnly.includes(department.name)) {
                                    return; // Skip departments not in the byOnly list
                                }
                                if (everythingExcept.length > 0 && everythingExcept.includes(department.name)) {
                                    return; // Skip departments that are in the everythingExcept list
                                }
        
                                totalWorkstations += department.seats.workstations.total;
                                totalOffices += department.seats.offices.total;
                            });
        
                            addDataToData("Workstations", totalWorkstations);
                            addDataToData("Offices", totalOffices);
                        }
                    }
                } else {
                    console.log("Grabbing workstations and offices");
                    const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);
        
                    addDataToData("Workstations", workstations.assigned.totalQty + workstations.shared.totalQty);
                    addDataToData("Offices", offices.assigned.totalQty + offices.shared.totalQty);
                }
            }
        
            if (
                valueType === 'rentableArea' ||
                valueType === 'usableArea' ||
                valueType === 'netArea'
            ) {
                if (flow === 'Area') {
                    console.log("Grabbing workstations and offices");
                    const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);
        
                    let totalWorkstationArea = workstations.assigned.spaces.concat(workstations.shared.spaces).reduce((sum, ws) => {
                        return sum + (ws.object.size.size * ws.qty);
                    }, 0);
        
                    let totalOfficeArea = offices.assigned.spaces.concat(offices.shared.spaces).reduce((sum, off) => {
                        return sum + (off.object.size.size * off.qty);
                    }, 0);
        
                    if (valueType === "usableArea") {
                        const circulationFactor = scenario.designAssumptions.openCirculation / 100;
                        totalWorkstationArea /= (1 - circulationFactor);
                        totalOfficeArea /= (1 - circulationFactor);
                    } else if (valueType === "rentableArea") {
                        const circulationFactor = scenario.designAssumptions.openCirculation / 100;
                        const lossFactor = scenario.designAssumptions.lossFactor / 100;
                        totalWorkstationArea = (totalWorkstationArea / (1 - circulationFactor)) * (1 + lossFactor);
                        totalOfficeArea = (totalOfficeArea / (1 - circulationFactor)) * (1 + lossFactor);
                    }
        
                    addDataToData("Workstations", Math.round(totalWorkstationArea));
                    addDataToData("Offices", Math.round(totalOfficeArea));
                }
            }
            break;
        }
        ////////////////////////////
        case "workstationsAndOfficesByAssignment": {
            // Value Types: Areas, Seats
        
            if (valueType === 'seats' || valueType === 'workstations' || valueType === 'offices' || valueType === 'settings') {
                if (flow === 'Headcount') {
                    if (!isFiltered) {
                        addDataToData("Assigned Workstations", scenario.summaryStats.workstations.assigned);
                        addDataToData("Shared Workstations", scenario.summaryStats.workstations.shared);
                        addDataToData("Assigned Offices", scenario.summaryStats.offices.assigned);
                        addDataToData("Shared Offices", scenario.summaryStats.offices.shared);
                    } else {
                        if (filterCategory === 'department') {
                            let assignedWorkstations = 0;
                            let sharedWorkstations = 0;
                            let assignedOffices = 0;
                            let sharedOffices = 0;
        
                            scenario.departments.forEach(department => {
                                if (byOnly.length > 0 && !byOnly.includes(department.name)) {
                                    return; // Skip departments not in the byOnly list
                                }
                                if (everythingExcept.length > 0 && everythingExcept.includes(department.name)) {
                                    return; // Skip departments that are in the everythingExcept list
                                }
        
                                assignedWorkstations += department.seats.workstations.assigned;
                                sharedWorkstations += department.seats.workstations.shared;
                                assignedOffices += department.seats.offices.assigned;
                                sharedOffices += department.seats.offices.shared;
                            });
        
                            addDataToData("Assigned Workstations", assignedWorkstations);
                            addDataToData("Shared Workstations", sharedWorkstations);
                            addDataToData("Assigned Offices", assignedOffices);
                            addDataToData("Shared Offices", sharedOffices);
                        }
                    }
                } else {
                    console.log("Grabbing workstations and offices");
                    const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);
        
                    addDataToData("Assigned Workstations", workstations.assigned.totalQty);
                    addDataToData("Shared Workstations", workstations.shared.totalQty);
                    addDataToData("Assigned Offices", offices.assigned.totalQty);
                    addDataToData("Shared Offices", offices.shared.totalQty);
                }
            }
        
            if (
                valueType === 'rentableArea' ||
                valueType === 'usableArea' ||
                valueType === 'netArea'
            ) {
                if (flow === 'Area') {
                    console.log("Grabbing workstations and offices");
                    const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);
        
                    let assignedWorkstationArea = workstations.assigned.spaces.reduce((sum, ws) => {
                        return sum + (ws.object.size.size * ws.qty);
                    }, 0);
        
                    let sharedWorkstationArea = workstations.shared.spaces.reduce((sum, ws) => {
                        return sum + (ws.object.size.size * ws.qty);
                    }, 0);
        
                    let assignedOfficeArea = offices.assigned.spaces.reduce((sum, off) => {
                        return sum + (off.object.size.size * off.qty);
                    }, 0);
        
                    let sharedOfficeArea = offices.shared.spaces.reduce((sum, off) => {
                        return sum + (off.object.size.size * off.qty);
                    }, 0);
        
                    if (valueType === "usableArea") {
                        const circulationFactor = scenario.designAssumptions.openCirculation / 100;
                        assignedWorkstationArea /= (1 - circulationFactor);
                        sharedWorkstationArea /= (1 - circulationFactor);
                        assignedOfficeArea /= (1 - circulationFactor);
                        sharedOfficeArea /= (1 - circulationFactor);
                    } else if (valueType === "rentableArea") {
                        const circulationFactor = scenario.designAssumptions.openCirculation / 100;
                        const lossFactor = scenario.designAssumptions.lossFactor / 100;
                        assignedWorkstationArea = (assignedWorkstationArea / (1 - circulationFactor)) * (1 + lossFactor);
                        sharedWorkstationArea = (sharedWorkstationArea / (1 - circulationFactor)) * (1 + lossFactor);
                        assignedOfficeArea = (assignedOfficeArea / (1 - circulationFactor)) * (1 + lossFactor);
                        sharedOfficeArea = (sharedOfficeArea / (1 - circulationFactor)) * (1 + lossFactor);
                    }
        
                    addDataToData("Assigned Workstations", Math.round(assignedWorkstationArea));
                    addDataToData("Shared Workstations", Math.round(sharedWorkstationArea));
                    addDataToData("Assigned Offices", Math.round(assignedOfficeArea));
                    addDataToData("Shared Offices", Math.round(sharedOfficeArea));
                } else {
                    let assignedWorkstationArea = 0;
                    let sharedWorkstationArea = 0;
                    let assignedOfficeArea = 0;
                    let sharedOfficeArea = 0;

                    scenario.departments.forEach(department => {
                        if (filterCategory === 'department') {
                            if (byOnly.length > 0 && !byOnly.includes(department.name)) {
                                return; // Skip departments not in the byOnly list
                            }
                            if (everythingExcept.length > 0 && everythingExcept.includes(department.name)) {
                                return; // Skip departments that are in the everythingExcept list
                            }
                        }

                        console.log("Departments: ")
                        console.log(department.area.workstations.assigned)
                        console.log(department.area.workstations.shared)
                        console.log(department.area.offices.assigned)
                        console.log(department.area.offices.shared)
                        console.log("****************")
                        
                        if (valueType === 'netArea') {
                            assignedWorkstationArea += department.area.workstations.assigned.net;
                            sharedWorkstationArea += department.area.workstations.shared.net;
                            assignedOfficeArea += department.area.offices.assigned.net;
                            sharedOfficeArea += department.area.offices.shared.net;
                        }

                        if (valueType === 'usableArea') {
                            assignedWorkstationArea += department.area.workstations.assigned.usable;
                            sharedWorkstationArea += department.area.workstations.shared.usable;
                            assignedOfficeArea += department.area.offices.assigned.usable;
                            sharedOfficeArea += department.area.offices.shared.usable;
                        }

                        if (valueType === 'rentableArea') {
                            assignedWorkstationArea += department.area.workstations.assigned.rentable;
                            sharedWorkstationArea += department.area.workstations.shared.rentable;
                            assignedOfficeArea += department.area.offices.assigned.rentable;
                            sharedOfficeArea += department.area.offices.shared.rentable;
                        }
                    });

                    addDataToData("Assigned Workstations", assignedWorkstationArea);
                    addDataToData("Shared Workstations", sharedWorkstationArea);
                    addDataToData("Assigned Offices", assignedOfficeArea);
                    addDataToData("Shared Offices", sharedOfficeArea);
                }
            }
            break;
        }
        ////////////////////////////
        case "areaType": {
            // Value Types: Area
            const { net, usable, rentable } = scenario.totalArea;
            const usableMinusNet = usable - net;
            const rentableMinusUsable = rentable - usable;

            addDataToData("Net Area", net)
            addDataToData("Usable Area", Math.round(usableMinusNet))
            addDataToData("Rentable Area", Math.round(rentableMinusUsable))
            break;
        }
        ////////////////////////////
        default: 
            console.log(`Category is not valid`)
    }
    
    return data;
}