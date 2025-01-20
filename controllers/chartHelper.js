const { Scenario } = require("../models/project");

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
      rentableArea: false, usableArea: false, netArea: false, money: false,
      seats: false, workstations: false, offices: false,
      settings: false, workpoints: false, components: true, area: false
    },
    financialCategory: {
      rentableArea: false, usableArea: false, netArea: false, money: false,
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

module.exports.grabChartData = async (scenarioId, category, valueType, isFiltered, filterCategory = '', byOnly = [], everythingExcept = []) => {
    // Data Structure
        // Array of objects {label: string, value: number, color: hex with hash}
    let data = []

    const scenario = await Scenario.findById(scenarioId);

    if (!scenario) {
        return
    }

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
        
                // Iterate over spaces to calculate totals
                scenario.spaces.forEach((space) => {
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

                
                // console.log(subcategoryTotals)
        
                // Handle Workstations
                if (subcategoryTotals.has("Workstation")) {
                    const workstations = Array.from(scenario.workstations.values());
                    let workstationTotalNetArea = 0;
        
                    workstations.forEach((ws) => {
                        console.log("Workstation:")
                        console.log(ws)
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
                }
        
                // Handle Offices
                if (subcategoryTotals.has("Office")) {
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
                }
        
                if (!isFiltered) {
                    // Add all subcategories to the data array
                    subcategoryTotals.forEach((total, subcategory) => {
                        let subcategoryColor = '';
                        if (scenario.categoryColors) {
                            subcategoryColor = scenario.categoryColors.find(
                                (c) => c.category === subcategory
                            )?.color || '';
                        }
                        addDataToData(subcategory, total, !!subcategoryColor, subcategoryColor);
                    });
                } else {
                    // Determine which subcategories to include or exclude
                    const byOnlyThis = byOnly.length > 0;
                    let filteredSubcategories;
        
                    if (byOnlyThis) {
                        // Include only subcategories in byOnly
                        filteredSubcategories = Array.from(subcategoryTotals.entries()).filter(
                            ([subcategory]) => byOnly.includes(subcategory)
                        );
                    } else {
                        // Exclude subcategories in everythingExcept
                        filteredSubcategories = Array.from(subcategoryTotals.entries()).filter(
                            ([subcategory]) => !everythingExcept.includes(subcategory)
                        );
                    }
        
                    // Add filtered subcategories to the data array
                    filteredSubcategories.forEach(([subcategory, total]) => {
                        let subcategoryColor = '';
                        if (scenario.categoryColors) {
                            subcategoryColor = scenario.categoryColors.find(
                                (c) => c.category === subcategory
                            )?.color || '';
                        }
                        addDataToData(subcategory, total, !!subcategoryColor, subcategoryColor);
                    });
                }
            }

            if (valueType === 'seats') {
                // can't copy/paste from spaceCategory
            }

            if (valueType === 'settings') {
                // When you finish seats above this, should be quick
            }

            if (valueType === 'workpoints') {
                
                
            }
            break;
        }
        
        
        ////////////////////////////
        case "department": {
            
            break;
        }
        ////////////////////////////
        case "componentCategory": {
            
            break;
        }
        ////////////////////////////
        case "financialCategory": {
            
            break;
        }
        ////////////////////////////
        case "workstationsAndOffices": {
            
            break;
        }
        ////////////////////////////
        case "workstationsAndOfficesByAssignment": {
            
            break;
        }
        ////////////////////////////
        case "areaType": {
            
            break;
        }
        ////////////////////////////
        default: 
            console.log(`Category is not valid`)
    }
    
    return data;
}