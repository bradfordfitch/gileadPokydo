const { Scenario, TestFit } = require("../models/project");
const projects = require("./projects")
const departments = require("./departments");
const programFunctions = require("./programs");
const area = require("./area");

const createTestFitFromScenario = async (scenarioId, testFitName) => {
    const scenario = await Scenario.findById(scenarioId).populate('departments');

    if (!scenario) {
        return res.status(404).json({ error: 'Scenario not found' });
    }

    const designAssumptions = scenario.designAssumptions;

    const project = await projects.findProjectByScenarioId(scenarioId);

    if (!project) {
        return res.status(404).json({ error: 'Project not found for the given scenario' });
    }

    const sourceSnapshot = {
        name: scenario.name,
        flow: scenario.flow,
        planningPopulation: scenario.flow === "Headcount" ? scenario.planningPopulation : scenario.dynamicHeadcount,
        sharingPopulation: scenario.sharingPopulation,
        unitOfMeasurement: project.unitOfMeasurement,
        totalArea: {
            net: scenario.totalArea.net,
            usable: scenario.totalArea.usable,
            rentable: scenario.totalArea.rentable
        }
    }

    const designFactors = {
        openCirculation: designAssumptions.openCirculation,
        enclosedCirculation: designAssumptions.enclosedCirculation,
        lossFactor: designAssumptions.lossFactor,
        numFloors: designAssumptions.numFloors,
    };

    let individualSpaces = [];
    let otherSpaces = [];

    let totals = {};

    // Initialize the nested structure
    totals.individualSeats = {
        workstations: {
            assigned: 0,
            shared: 0,
            total: 0
        },
        offices: {
            assigned: 0,
            shared: 0,
            total: 0
        }
    };

    totals.collaboration = {
        seats: {
            enclosed: 0,
            open: 0,
            total: 0
        },
        settings: {
            enclosed: 0,
            open: 0,
            total: 0
        }
    };

    totals.area = {
        net: scenario.totalArea.net || 0,
        usable: scenario.totalArea.usable || 0,
        rentable: scenario.totalArea.rentable || 0
    };

    let metrics = {
        areaVariance: {
            net: 0,
            usable: 0,
            rentable: 0
        },
        scenarioModifiedSinceCreation: false,
        fitStatus: "optimal"
    };

    metrics.kpis = {
        sharingRatio: 0,
        sharingRatioForSharingPop: 0,
        deskSharingRatio: 0,
        collaborationRatio: 0,
        enclosedCollaborationRatio: 0,
        sfPerPerson: {
            net: 0,
            usable: 0,
            rentable: 0
        },
        sfPerSeat: {
            net: 0,
            usable: 0,
            rentable: 0
        }
    }

    if (scenario.flow === "Headcount") {
        // const spacesWithQty = scenario.spaces.filter((space) => {
        //     return space.finalQty > 0 && space.onByDefault === true;
        // });

        // const workstations = scenario.workstations || [];
        // const offices = scenario.offices || [];

        // const programHelper = programFunctions.organizeSpaces(spacesWithQty);

        totals.headcount = scenario.planningPopulation;

        totals.individualSeats.workstations.assigned = scenario.summaryStats.workstations.assigned
        totals.individualSeats.workstations.shared = scenario.summaryStats.workstations.shared;
        totals.individualSeats.workstations.total = scenario.summaryStats.workstations.all;

        totals.individualSeats.offices.assigned = scenario.summaryStats.offices.assigned;
        totals.individualSeats.offices.shared = scenario.summaryStats.offices.shared;
        totals.individualSeats.offices.total = scenario.summaryStats.offices.all;

        totals.collaboration.seats.enclosed = scenario.summaryStats.meetingRooms.seats;
        totals.collaboration.seats.open = scenario.summaryStats.openCollabs.seats
        totals.collaboration.seats.total = scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats;

        totals.collaboration.settings.enclosed = scenario.summaryStats.meetingRooms.settings;
        totals.collaboration.settings.open = scenario.summaryStats.openCollabs.settings;
        totals.collaboration.settings.total = scenario.summaryStats.meetingRooms.settings + scenario.summaryStats.openCollabs.settings;

        totals.area.net = scenario.totalArea.net;
        totals.area.usable = scenario.totalArea.usable;
        totals.area.rentable = scenario.totalArea.rentable;

        const totalSeats = scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all;

        metrics.kpis.sharingRatio = scenario.planningPopulation / totalSeats;

        const sharedSeats = scenario.summaryStats.workstations.shared + scenario.summaryStats.offices.shared

        if (sharedSeats === 0) {
            metrics.kpis.sharingRatioForSharingPop = 0;
        } else {
            metrics.kpis.sharingRatioForSharingPop = scenario.sharingPopulation / sharedSeats;
        }
        metrics.kpis.collaborationRatio = (scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats) / totalSeats;
        metrics.kpis.enclosedCollaborationRatio = scenario.summaryStats.meetingRooms.seats / totalSeats;

        metrics.kpis.sfPerPerson.net = scenario.totalArea.net / scenario.planningPopulation;
        metrics.kpis.sfPerPerson.usable = scenario.totalArea.usable / scenario.planningPopulation;
        metrics.kpis.sfPerPerson.rentable = scenario.totalArea.rentable / scenario.planningPopulation;
        
        metrics.kpis.sfPerSeat.net = scenario.totalArea.net / totalSeats;
        metrics.kpis.sfPerSeat.usable = scenario.totalArea.usable / totalSeats;
        metrics.kpis.sfPerSeat.rentable = scenario.totalArea.rentable / totalSeats;

        ///////////////////////////////////
        // Populate Individual Spaces Array
        const departmentsData = departments.grabDepartmentProgramData(scenario.departments, scenario.designAssumptions.individualAllocation);
        
        // Build individualSpaces array from departmentsData
        for (const [deptName, deptInfo] of Object.entries(departmentsData)) {
            for (const [roleName, roleData] of Object.entries(deptInfo.roles)) {
                let departmentSpaceEntry = {
                    departmentId: roleData.id,
                    departmentName: deptName,
                    roleName: roleName,
                    planningHeadcount: roleData.headcount,
                    workstations: [],
                    offices: [],
                    totals: {
                        workstations: {
                            assigned: 0,
                            shared: 0
                        },
                        offices: {
                            assigned: 0,
                            shared: 0
                        }
                    }
                };

                // Process workstations for this role
                roleData.workstations.forEach(ws => {
                    // Find the space object from scenario.spaces to get size and area info
                    const spaceObj = scenario.spaces.find(s => s._id.toString() === ws.id);
                    
                    if (ws.assignedQty > 0) {
                        departmentSpaceEntry.workstations.push({
                            spaceId: ws.id.toString(),
                            name: ws.name,
                            size: spaceObj ? spaceObj.size.size : 0,
                            assignmentType: "assigned",
                            baseQty: ws.assignedQty,
                            adjustment: 0,
                            finalQty: ws.assignedQty,
                            areas: {
                                net: spaceObj ? (spaceObj.size.size * ws.assignedQty) : 0,
                                usable: spaceObj ? (spaceObj.size.size * ws.assignedQty / (1 - scenario.designAssumptions.openCirculation / 100)) : 0,
                                rentable: spaceObj ? (spaceObj.size.size * ws.assignedQty / (1 - scenario.designAssumptions.openCirculation / 100) * (1 + scenario.designAssumptions.lossFactor / 100)) : 0
                            }
                        });
                        departmentSpaceEntry.totals.workstations.assigned += ws.assignedQty;
                    }
                    
                    if (ws.sharedQty > 0) {
                        departmentSpaceEntry.workstations.push({
                            spaceId: ws.id.toString(),
                            name: ws.name,
                            size: spaceObj ? spaceObj.size.size : 0,
                            assignmentType: "shared",
                            baseQty: ws.sharedQty,
                            adjustment: 0,
                            finalQty: ws.sharedQty,
                            areas: {
                                net: spaceObj ? (spaceObj.size.size * ws.sharedQty) : 0,
                                usable: spaceObj ? (spaceObj.size.size * ws.sharedQty / (1 - scenario.designAssumptions.openCirculation / 100)) : 0,
                                rentable: spaceObj ? (spaceObj.size.size * ws.sharedQty / (1 - scenario.designAssumptions.openCirculation / 100)) * (1 + scenario.designAssumptions.lossFactor / 100) : 0
                            }
                        });
                        departmentSpaceEntry.totals.workstations.shared += ws.sharedQty;
                    }
                });

                // Process offices for this role
                roleData.offices.forEach(off => {
                    // Find the space object from scenario.spaces to get size and area info
                    const spaceObj = scenario.spaces.find(s => s._id.toString() === off.id);
                    
                    if (off.assignedQty > 0) {
                        departmentSpaceEntry.offices.push({
                            spaceId: off.id.toString(),
                            name: off.name,
                            size: spaceObj ? spaceObj.size.size : 0,
                            assignmentType: "assigned",
                            baseQty: off.assignedQty,
                            adjustment: 0,
                            finalQty: off.assignedQty,
                            areas: {
                                net: spaceObj ? (spaceObj.size.size * off.assignedQty) : 0,
                                usable: spaceObj ? (spaceObj.size.size * off.assignedQty / (1 - scenario.designAssumptions.enclosedCirculation / 100)) : 0,
                                rentable: spaceObj ? (spaceObj.size.size * off.assignedQty / (1 - scenario.designAssumptions.enclosedCirculation / 100)) * (1 + scenario.designAssumptions.lossFactor / 100) : 0
                            }
                        });
                        departmentSpaceEntry.totals.offices.assigned += off.assignedQty;
                    }
                    
                    if (off.sharedQty > 0) {
                        departmentSpaceEntry.offices.push({
                            spaceId: off.id.toString(),
                            name: off.name,
                            size: spaceObj ? spaceObj.size.size : 0,
                            assignmentType: "shared",
                            baseQty: off.sharedQty,
                            adjustment: 0,
                            finalQty: off.sharedQty,
                            areas: {
                                net: spaceObj ? (spaceObj.size.size * off.sharedQty) : 0,
                                usable: spaceObj ? (spaceObj.size.size * off.sharedQty / (1 - scenario.designAssumptions.enclosedCirculation / 100)) : 0,
                                rentable: spaceObj ? (spaceObj.size.size * off.sharedQty / (1 - scenario.designAssumptions.enclosedCirculation / 100)) * (1 + scenario.designAssumptions.lossFactor / 100) : 0
                            }
                        });
                        departmentSpaceEntry.totals.offices.shared += off.sharedQty;
                    }
                });

                // Only add to individualSpaces if there are actually spaces for this department/role
                if (departmentSpaceEntry.workstations.length > 0 || departmentSpaceEntry.offices.length > 0) {
                    individualSpaces.push(departmentSpaceEntry);
                }
            }
        }
        ///////////////////////////////////
    } else {
        // Area Flow scenario handling        
        ({ workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId));
        ({ combinedWorkstations, combinedOffices } = area.combineWorkstationsAndOffices(workstations, offices));
        
        // Create a single "department" entry for Area flow individual spaces
        let areaFlowIndividualSpace = {
            departmentId: "area-flow-default",
            departmentName: "All Departments",
            roleName: "All Roles",
            planningHeadcount: scenario.dynamicHeadcount,
            workstations: [],
            offices: [],
            totals: {
                workstations: {
                    assigned: 0,
                    shared: 0
                },
                offices: {
                    assigned: 0,
                    shared: 0
                }
            }
        };

        // Process combined workstations
        combinedWorkstations.forEach(ws => {
            const spaceObj = ws.object;
            // Get the actual size value from the nested size object
            const actualSize = spaceObj?.size?.size || 0;
            
            if (ws.assignedQty > 0) {
                areaFlowIndividualSpace.workstations.push({
                    spaceId: spaceObj._id.toString(),
                    name: spaceObj.fullName || spaceObj.name,
                    size: actualSize,
                    assignmentType: "assigned",
                    baseQty: ws.assignedQty,
                    adjustment: 0,
                    finalQty: ws.assignedQty,
                    areas: {
                        net: actualSize * ws.assignedQty,
                        usable: actualSize * ws.assignedQty / (1 - scenario.designAssumptions.openCirculation / 100),
                        rentable: actualSize * ws.assignedQty / (1 - scenario.designAssumptions.openCirculation / 100) * (1 + scenario.designAssumptions.lossFactor / 100)
                    }
                });
                areaFlowIndividualSpace.totals.workstations.assigned += ws.assignedQty;
            }
            
            if (ws.sharedQty > 0) {
                areaFlowIndividualSpace.workstations.push({
                    spaceId: spaceObj._id.toString(),
                    name: spaceObj.fullName || spaceObj.name,
                    size: actualSize,
                    assignmentType: "shared",
                    baseQty: ws.sharedQty,
                    adjustment: 0,
                    finalQty: ws.sharedQty,
                    areas: {
                        net: actualSize * ws.sharedQty,
                        usable: actualSize * ws.sharedQty / (1 - scenario.designAssumptions.openCirculation / 100),
                        rentable: actualSize * ws.sharedQty / (1 - scenario.designAssumptions.openCirculation / 100) * (1 + scenario.designAssumptions.lossFactor / 100)
                    }
                });
                areaFlowIndividualSpace.totals.workstations.shared += ws.sharedQty;
            }
        });

        // Process combined offices
        combinedOffices.forEach(off => {
            const spaceObj = off.object;
            // Get the actual size value from the nested size object
            const actualSize = spaceObj?.size?.size || 0;
            
            if (off.assignedQty > 0) {
                areaFlowIndividualSpace.offices.push({
                    spaceId: spaceObj._id.toString(),
                    name: spaceObj.fullName || spaceObj.name,
                    size: actualSize,
                    assignmentType: "assigned",
                    baseQty: off.assignedQty,
                    adjustment: 0,
                    finalQty: off.assignedQty,
                    areas: {
                        net: actualSize * off.assignedQty,
                        usable: actualSize * off.assignedQty / (1 - scenario.designAssumptions.enclosedCirculation / 100),
                        rentable: actualSize * off.assignedQty / (1 - scenario.designAssumptions.enclosedCirculation / 100) * (1 + scenario.designAssumptions.lossFactor / 100)
                    }
                });
                areaFlowIndividualSpace.totals.offices.assigned += off.assignedQty;
            }
            
            if (off.sharedQty > 0) {
                areaFlowIndividualSpace.offices.push({
                    spaceId: spaceObj._id.toString(),
                    name: spaceObj.fullName || spaceObj.name,
                    size: actualSize,
                    assignmentType: "shared",
                    baseQty: off.sharedQty,
                    adjustment: 0,
                    finalQty: off.sharedQty,
                    areas: {
                        net: actualSize * off.sharedQty,
                        usable: actualSize * off.sharedQty / (1 - scenario.designAssumptions.enclosedCirculation / 100),
                        rentable: actualSize * off.sharedQty / (1 - scenario.designAssumptions.enclosedCirculation / 100) * (1 + scenario.designAssumptions.lossFactor / 100)
                    }
                });
                areaFlowIndividualSpace.totals.offices.shared += off.sharedQty;
            }
        });

        // Only add to individualSpaces if there are actually spaces
        if (areaFlowIndividualSpace.workstations.length > 0 || areaFlowIndividualSpace.offices.length > 0) {
            individualSpaces.push(areaFlowIndividualSpace);
        }

        totals.headcount = scenario.dynamicHeadcount;
        const sharingPopulation = scenario.dynamicHeadcount - scenario.summaryStats.workstations.assigned - scenario.summaryStats.offices.assigned;

        console.log("Sharing Population: ", sharingPopulation);

        totals.individualSeats.workstations.assigned = scenario.summaryStats.workstations.assigned
        totals.individualSeats.workstations.shared = scenario.summaryStats.workstations.shared;

        const totalWorkstations = scenario.summaryStats.workstations.assigned + scenario.summaryStats.workstations.shared;
        totals.individualSeats.workstations.total = totalWorkstations;

        totals.individualSeats.offices.assigned = scenario.summaryStats.offices.assigned;
        totals.individualSeats.offices.shared = scenario.summaryStats.offices.shared;

        const totalOffices = scenario.summaryStats.offices.assigned + scenario.summaryStats.offices.shared;
        totals.individualSeats.offices.total = totalOffices;

        const totalSeats = scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all;

        totals.collaboration.seats.enclosed = scenario.summaryStats.meetingRooms.seats
        totals.collaboration.seats.open = scenario.summaryStats.openCollabs.seats
        totals.collaboration.seats.total = scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats;

        totals.collaboration.settings.enclosed = scenario.summaryStats.meetingRooms.settings;
        totals.collaboration.settings.open = scenario.summaryStats.openCollabs.settings;
        totals.collaboration.settings.total = scenario.summaryStats.meetingRooms.settings + scenario.summaryStats.openCollabs.settings;

        totals.area.net = scenario.totalArea.net;
        totals.area.usable = scenario.totalArea.usable;
        totals.area.rentable = scenario.totalArea.rentable;

        metrics.kpis.sharingRatio = scenario.dynamicHeadcount / totalSeats;
        const sharedSeats = scenario.summaryStats.workstations.shared + scenario.summaryStats.offices.shared
        console.log("Shared Seats: ", sharedSeats);
        if (sharedSeats === 0) {
            metrics.kpis.sharingRatioForSharingPop = 0;
        } else {
            metrics.kpis.sharingRatioForSharingPop = sharingPopulation / sharedSeats;
        }
        metrics.kpis.collaborationRatio = (scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats) / totalSeats;
        metrics.kpis.enclosedCollaborationRatio = scenario.summaryStats.meetingRooms.seats / totalSeats;

        metrics.kpis.sfPerPerson.net = scenario.totalArea.net / scenario.dynamicHeadcount;
        metrics.kpis.sfPerPerson.usable = scenario.totalArea.usable / scenario.dynamicHeadcount;
        metrics.kpis.sfPerPerson.rentable = scenario.totalArea.rentable / scenario.dynamicHeadcount;

        metrics.kpis.sfPerSeat.net = scenario.totalArea.net / totalSeats;
        metrics.kpis.sfPerSeat.usable = scenario.totalArea.usable / totalSeats;
        metrics.kpis.sfPerSeat.rentable = scenario.totalArea.rentable / totalSeats;
    }

    // Populate Other Spaces Array
    const otherSpacesList = scenario.spaces.filter(space => space.onByDefault === true && space.finalQty > 0 && space.category !== "Individual");

    otherSpacesList.forEach(space => {
        otherSpaces.push({
            spaceId: space._id.toString(),
            category: space.category,
            subcategory: space.subcategory,
            name: space.name,
            size: space.size.size,
            seats: space.seats,
            openEnclosed: space.openEnclosed,
            baseQty: space.finalQty,
            adjustment: 0,
            finalQty: space.finalQty,
            areas: {
                net: space.netArea,
                usable: space.usableArea,
                rentable: space.rentableArea
            }
        })
    })

    const testFit = {
        name: testFitName,
        sourceSnapshot: sourceSnapshot,
        designFactors: designFactors,
        individualSpaces: individualSpaces,
        otherSpaces: otherSpaces,
        totals: totals,
        metrics: metrics,
        sourceScenario: scenario._id
    }

    return testFit;
};

const applyTestFitAdjustments = async (testFitId, individualAdjustments, otherAdjustments) => {
    const testFit = await TestFit.findById(testFitId);
  
    if (!testFit) {
        throw new Error('Test fit not found'); // or return null/undefined
    }

    const { designFactors } = testFit;

    if (individualAdjustments && individualAdjustments.length > 0) {
        adjustIndividualSpaces(individualAdjustments, testFit, designFactors);
    }

    if (otherAdjustments && Array.isArray(otherAdjustments)) {
        adjustOtherSpaces(otherAdjustments, testFit, designFactors);
    }

    // Recalculate totals and metrics based on the new adjustments
    recalculateTestFit(testFit);

    await testFit.save();
    return testFit;
};

const adjustIndividualSpaces = (individualAdjustments, testFit, designFactors) => {
    individualAdjustments.forEach(adjustmentItem => {
        const { departmentId, spaceId, spaceType, assignmentType, adjustment, finalQty } = adjustmentItem;

        const department = testFit.individualSpaces.find(space => space.departmentId === departmentId);
        
        if (!department) return; // Department not found

        let spaceArray = spaceType === 'workstation' ? department.workstations : department.offices;
        let spaceItem = spaceArray.find(space => space.spaceId === spaceId && space.assignmentType === assignmentType);

        if (!spaceItem) return; // Space not found
        
        spaceItem.adjustment = adjustment;
        spaceItem.finalQty = finalQty;

        // Recalculate areas based on new finalQty
        spaceItem.areas.net = spaceItem.size * finalQty;

        let usableArea = 0;
        if (spaceType === 'workstation') {
            usableArea = spaceItem.areas.net / (1 - designFactors.openCirculation / 100);
        } else {
            usableArea = spaceItem.areas.net / (1 - designFactors.enclosedCirculation / 100);
        }
        spaceItem.areas.usable = usableArea;

        spaceItem.areas.rentable = usableArea * (1 + designFactors.lossFactor / 100);
    });
}

const adjustOtherSpaces = (otherAdjustments, testFit, designFactors) => {
    otherAdjustments.forEach(adjustmentItem => {
        const { spaceId, adjustment, finalQty } = adjustmentItem;

        const spaceItem = testFit.otherSpaces.find(space => space.spaceId === spaceId);
        if (!spaceItem) return; // Space not found

        const { openEnclosed } = spaceItem;

        spaceItem.adjustment = adjustment;
        spaceItem.finalQty = finalQty;

        // Recalculate areas based on new finalQty
        spaceItem.areas.net = spaceItem.size * finalQty;

        let usableArea = 0;
        if (openEnclosed === 'Open') {
            usableArea = spaceItem.areas.net / (1 - designFactors.openCirculation / 100);
        } else {
            usableArea = spaceItem.areas.net / (1 - designFactors.enclosedCirculation / 100);
        }
        spaceItem.areas.usable = usableArea;
        spaceItem.areas.rentable = usableArea * (1 + designFactors.lossFactor / 100);
    });
}

const recalculateTestFit = (testFit) => {
    // Reset Totals
    testFit.totals.individualSeats.workstations.assigned = 0;
    testFit.totals.individualSeats.workstations.shared = 0;
    testFit.totals.individualSeats.workstations.total = 0;
    testFit.totals.individualSeats.offices.assigned = 0;
    testFit.totals.individualSeats.offices.shared = 0;
    testFit.totals.individualSeats.offices.total = 0;
    testFit.totals.collaboration.seats.enclosed = 0;
    testFit.totals.collaboration.seats.open = 0;
    testFit.totals.collaboration.seats.total = 0;
    testFit.totals.collaboration.settings.enclosed = 0;
    testFit.totals.collaboration.settings.open = 0;
    testFit.totals.collaboration.settings.total = 0;
    testFit.totals.area.net = 0;
    testFit.totals.area.usable = 0;
    testFit.totals.area.rentable = 0;

    // Track if any adjustments exist
    let hasAnyAdjustments = false;

    // Recalculate individual spaces totals and department totals
    testFit.individualSpaces.forEach(department => {
        // Reset department totals
        department.totals.workstations.assigned = 0;
        department.totals.workstations.shared = 0;
        department.totals.offices.assigned = 0;
        department.totals.offices.shared = 0;

        // Workstations
        department.workstations.forEach(ws => {
            if (ws.adjustment !== 0) hasAnyAdjustments = true;
            
            if (ws.assignmentType === 'assigned') {
                testFit.totals.individualSeats.workstations.assigned += ws.finalQty;
                department.totals.workstations.assigned += ws.finalQty;
            } else {
                testFit.totals.individualSeats.workstations.shared += ws.finalQty;
                department.totals.workstations.shared += ws.finalQty;
            }
            testFit.totals.area.net += ws.areas.net;
            testFit.totals.area.usable += ws.areas.usable;
            testFit.totals.area.rentable += ws.areas.rentable;
        });

        // Offices
        department.offices.forEach(office => {
            if (office.adjustment !== 0) hasAnyAdjustments = true;
            
            if (office.assignmentType === 'assigned') {
                testFit.totals.individualSeats.offices.assigned += office.finalQty;
                department.totals.offices.assigned += office.finalQty;
            } else {
                testFit.totals.individualSeats.offices.shared += office.finalQty;
                department.totals.offices.shared += office.finalQty;
            }
            testFit.totals.area.net += office.areas.net;
            testFit.totals.area.usable += office.areas.usable;
            testFit.totals.area.rentable += office.areas.rentable;
        });
    });

    // Calculate individual seats totals
    testFit.totals.individualSeats.workstations.total = 
        testFit.totals.individualSeats.workstations.assigned + testFit.totals.individualSeats.workstations.shared;
    testFit.totals.individualSeats.offices.total = 
        testFit.totals.individualSeats.offices.assigned + testFit.totals.individualSeats.offices.shared;

    // Recalculate other spaces totals and collaboration spaces
    testFit.otherSpaces.forEach(space => {
        if (space.adjustment !== 0) hasAnyAdjustments = true;
        
        testFit.totals.area.net += space.areas.net;
        testFit.totals.area.usable += space.areas.usable;
        testFit.totals.area.rentable += space.areas.rentable;

        // Check if it's a collaboration space
        if (space.category === 'Collaboration') {
            if (space.openEnclosed === 'Enclosed') {
                testFit.totals.collaboration.seats.enclosed += (space.seats * space.finalQty);
                testFit.totals.collaboration.settings.enclosed += space.finalQty;
            } else if (space.openEnclosed === 'Open') {
                testFit.totals.collaboration.seats.open += (space.seats * space.finalQty);
                testFit.totals.collaboration.settings.open += space.finalQty;
            }
        }
    });

    // Calculate collaboration totals
    testFit.totals.collaboration.seats.total = 
        testFit.totals.collaboration.seats.enclosed + testFit.totals.collaboration.seats.open;
    testFit.totals.collaboration.settings.total = 
        testFit.totals.collaboration.settings.enclosed + testFit.totals.collaboration.settings.open;

    // Recalculate metrics
    const totalIndividualSeats = testFit.totals.individualSeats.workstations.total + testFit.totals.individualSeats.offices.total;
    const totalSharedSeats = testFit.totals.individualSeats.workstations.shared + testFit.totals.individualSeats.offices.shared;
    const planningPopulation = testFit.sourceSnapshot.planningPopulation;

    // KPIs
    testFit.metrics.kpis.sharingRatio = totalIndividualSeats > 0 ? planningPopulation / totalIndividualSeats : 0;
    testFit.metrics.kpis.sharingRatioForSharingPop = totalSharedSeats > 0 ? testFit.sourceSnapshot.sharingPopulation / totalSharedSeats : 0;
    testFit.metrics.kpis.collaborationRatio = totalIndividualSeats > 0 ? testFit.totals.collaboration.seats.total / totalIndividualSeats : 0;
    testFit.metrics.kpis.enclosedCollaborationRatio = totalIndividualSeats > 0 ? testFit.totals.collaboration.seats.enclosed / totalIndividualSeats : 0;

    testFit.metrics.kpis.sfPerPerson.net = planningPopulation > 0 ? testFit.totals.area.net / planningPopulation : 0;
    testFit.metrics.kpis.sfPerPerson.usable = planningPopulation > 0 ? testFit.totals.area.usable / planningPopulation : 0;
    testFit.metrics.kpis.sfPerPerson.rentable = planningPopulation > 0 ? testFit.totals.area.rentable / planningPopulation : 0;

    testFit.metrics.kpis.sfPerSeat.net = totalIndividualSeats > 0 ? testFit.totals.area.net / totalIndividualSeats : 0;
    testFit.metrics.kpis.sfPerSeat.usable = totalIndividualSeats > 0 ? testFit.totals.area.usable / totalIndividualSeats : 0;
    testFit.metrics.kpis.sfPerSeat.rentable = totalIndividualSeats > 0 ? testFit.totals.area.rentable / totalIndividualSeats : 0;

    // Area variance - check if no adjustments exist
    if (!hasAnyAdjustments) {
        // If no adjustments, variance should be exactly zero
        testFit.metrics.areaVariance = {
            net: 0,
            usable: 0,
            rentable: 0
        };
    } else {
        // Calculate normal variance
        testFit.metrics.areaVariance = {
            net: testFit.totals.area.net - testFit.sourceSnapshot.totalArea.net,
            usable: testFit.totals.area.usable - testFit.sourceSnapshot.totalArea.usable,
            rentable: testFit.totals.area.rentable - testFit.sourceSnapshot.totalArea.rentable
        };
    }

    testFit.metrics.scenarioModifiedSinceCreation = hasAnyAdjustments;

    testFit.metrics.fitStatus = testFit.metrics.areaVariance.net > 0 ? "over" : testFit.metrics.areaVariance.net < 0 ? "under" : "optimal";
};

const updateDesignFactors = async (testFitId, newDesignFactors) => {
    const testFit = await TestFit.findById(testFitId);
  
    if (!testFit) {
        throw new Error('Test fit not found');
    }

    const { openCirculation, enclosedCirculation, lossFactor } = newDesignFactors;

    // Update design factors
    testFit.designFactors.openCirculation = openCirculation;
    testFit.designFactors.enclosedCirculation = enclosedCirculation;
    testFit.designFactors.lossFactor = lossFactor;

    // Recalculate all areas for individual spaces
    testFit.individualSpaces.forEach(department => {
        // Recalculate workstation areas
        department.workstations.forEach(ws => {
            ws.areas.net = ws.size * ws.finalQty;
            ws.areas.usable = ws.areas.net / (1 - openCirculation / 100);
            ws.areas.rentable = ws.areas.usable * (1 + lossFactor / 100);
        });

        // Recalculate office areas
        department.offices.forEach(office => {
            office.areas.net = office.size * office.finalQty;
            office.areas.usable = office.areas.net / (1 - enclosedCirculation / 100);
            office.areas.rentable = office.areas.usable * (1 + lossFactor / 100);
        });
    });

    // Recalculate all areas for other spaces
    testFit.otherSpaces.forEach(space => {
        space.areas.net = space.size * space.finalQty;
        
        let usableArea = 0;
        if (space.openEnclosed === 'Open') {
            usableArea = space.areas.net / (1 - openCirculation / 100);
        } else {
            usableArea = space.areas.net / (1 - enclosedCirculation / 100);
        }
        space.areas.usable = usableArea;
        space.areas.rentable = usableArea * (1 + lossFactor / 100);
    });

    // Recalculate totals and metrics
    recalculateTestFit(testFit);

    // Save the updated test fit
    await testFit.save();
    return testFit;
};

module.exports = { 
    createTestFitFromScenario,
    applyTestFitAdjustments,
    updateDesignFactors
};