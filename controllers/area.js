const { Scenario } = require("../models/project");

// module.exports.newSolveForHeadcount = async (targetArea, scenarioId) => {
//     let dynamicHeadcount = 1;
//     let dynamicArea = 0;
//     let totalUsable = 0
//     let totalNet = 0

//     let individualNet = 0;
//     let individualUsable = 0;

//     const scenario = await Scenario.findById(scenarioId);
//     const { spaces } = scenario;
//     const noIndividual = spaces.filter(space => space.category != "Individual");
//     const turnedOnSpaces = getSpaces(noIndividual);
//     const turnedOffSpaces = getTurnedOffSpaces(spaces);
//     const allOtherSpaces = turnedOnSpaces.filter(space => space.category != 'Individual' && space.category != 'Collaboration')
//     const { percentAssigned, dsr, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;
//     const { designAssumptions } = scenario;

//     // console.log("Workpoints Map:", scenario.workpoints)

//     // Added this fairly last minute to make ejs work like the other assumptions page
//         // Doing this to display categories with spaces that are all off.
//         // Otherwise you could never access the space
//         const uniqueCategories = Array.from(new Set(spaces.map(space => space.category)));

//         const categoriesWithAllOff = uniqueCategories.filter(category => 
//         spaces
//             .filter(space => space.category === category)
//             .every(space => space.onByDefault === false)
//         );

//     // Stuff for Assumptions Page GUI
//     const meetingRooms = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Enclosed')
//     const openCollab = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Open')
//     const programHelper = organizeSpaces(turnedOnSpaces);

//     let assignedPopulation = 0;
//     let sharingPopulation = 0;

//     let individualSeats = 0;

//     let assignedWorkstationsObject = {totalQty: 0, spaces: []};
//     let sharedWorkstationsObject = {totalQty: 0, spaces: []};
//     let assignedOfficesObject = {totalQty: 0, spaces: []};
//     let sharedOfficesObject = {totalQty: 0, spaces: []};

//     // Unit Values for Allocation
//     allocationUnits = {
//         'individual seats' : individualSeats,
//         'headcount' : dynamicHeadcount,
//         'sharing population': sharingPopulation,
//         'building': 1,
//         'floors': scenario.designAssumptions.numFloors,
//         'specific departments': 0
//     }

//     const workstationSize = defaultWorkstation.size.size;
//     const officeSize = defaultOffice.size.size;

//     let individualSpace = 0;
//     let collaborationSpace = 0;
//     let restOfSpace = 0;

//     while (dynamicArea < targetArea) {
//       // console.log("*********************")
//       // console.log("Dynamic Headcount at start of a loop: ", dynamicHeadcount);
//       // Reset Space Totals
//         individualSpace = 0;
//         collaborationSpace = 0;
//         restOfSpace = 0;

//         // Calculate individual space
//         assignedWorkstationsObject = {totalQty: 0, spaces: []};
//         sharedWorkstationsObject = {totalQty: 0, spaces: []};
//         assignedOfficesObject = {totalQty: 0, spaces: []};
//         sharedOfficesObject = {totalQty: 0, spaces: []};

//         individualSeats = 0;

//         if (scenario.designAssumptions.individualAllocation === "Standard") {
//           let individualSeatsObject = getIndividualSeats(dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed)
          
//           // console.log("Individual Seat Object:")
//           // console.log(individualSeatsObject)
//           let assignedWorkstations = individualSeatsObject.workstations.assigned;
//           let sharedWorkstations = individualSeatsObject.workstations.shared;
//           let assignedOffices = individualSeatsObject.offices.assigned;
//           let sharedOffices = individualSeatsObject.offices.shared
//           individualSeats = assignedWorkstations + sharedWorkstations + assignedOffices + sharedOffices
//           allocationUnits['individual seats'] = individualSeats;
//           allocationUnits['sharing population'] = (dynamicHeadcount - assignedWorkstations - assignedOffices);
          
//           assignedWorkstationsObject.totalQty = assignedWorkstations
//           assignedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: assignedWorkstations })

//           sharedWorkstationsObject.totalQty = sharedWorkstations
//           sharedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: sharedWorkstations })

//           assignedOfficesObject.totalQty = assignedOffices
//           assignedOfficesObject.spaces.push({ object: defaultOffice, qty: assignedOffices })

//           sharedOfficesObject.totalQty = sharedOffices
//           sharedOfficesObject.spaces.push({ object: defaultOffice, qty: sharedOffices })

//           // Recalculate individual space based on updated individual seats
//           individualSpace += (assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 
//           individualSpace += (assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 

//           // console.log("Individual Seats: ", individualSeats)
//           // console.log("Individual Space: ", individualSpace)
//           // Add individual space to running/dynamic area total
//           dynamicArea = individualSpace;

//           allocationUnits['individual seats'] = individualSeats;
//           allocationUnits['sharing population'] = dynamicHeadcount - assignedWorkstations - assignedOffices;
//         } else {
//           // =======================================
//           // Advanced Allocation
//           // =======================================
//           let assignedSeats;
//           let sharedSeats;

//           const workstationsWithAssignedComposition = spaces.filter(
//             s => s.subcategory === 'Workstation' && s.individualComposition.assignedComposition > 0
//           );
//           const workstationsWithSharedComposition = spaces.filter(
//             s => s.subcategory === 'Workstation' && s.individualComposition.sharedComposition > 0
//           );
//           const officesWithAssignedComposition = spaces.filter(
//             s => s.subcategory === 'Office' && s.individualComposition.assignedComposition > 0
//           );
//           const officesWithSharedComposition = spaces.filter(
//             s => s.subcategory === 'Office' && s.individualComposition.sharedComposition > 0
//           );

//           if (percentAssigned === 100) {
//             // ------------------------------------------------
//             // If 100% assigned, all seats are assigned. 
//             // No sharing seats. (Kept mostly as-is.)
//             // ------------------------------------------------
//             assignedPopulation = dynamicHeadcount;
//             assignedSeats = dynamicHeadcount;
//             sharingPopulation = 0;
//             sharedSeats = 0;

//             // Workstations (assigned)
//             workstationsWithAssignedComposition.forEach(space => {
//               const composition = space.individualComposition.assignedComposition / 100;
//               const qty = Math.floor(composition * assignedSeats);
              
//               individualSeats += qty;
//               assignedWorkstationsObject.totalQty += qty;
//               assignedWorkstationsObject.spaces.push({ object: space, qty });

//               // Area calc (workstations => open circulation)
//               individualSpace += space.size.size * qty 
//                 / (1 - designAssumptions.openCirculation / 100) 
//                 * (1 + designAssumptions.lossFactor / 100);
//             });

//             // Offices (assigned)
//             officesWithAssignedComposition.forEach(space => {
//               const composition = space.individualComposition.assignedComposition / 100;
//               const qty = Math.ceil(composition * assignedSeats);

//               individualSeats += qty;
//               assignedOfficesObject.totalQty += qty;
//               assignedOfficesObject.spaces.push({ object: space, qty });

//               // Area calc (offices => enclosed circulation)
//               individualSpace += space.size.size * qty 
//                 / (1 - designAssumptions.enclosedCirculation / 100) 
//                 * (1 + designAssumptions.lossFactor / 100);
//             });
//           } else {
//             // ------------------------------------------------
//             // Otherwise, partial assigned seats + partial shared seats
//             // ------------------------------------------------

//             // 1) Calculate population + seats
//             assignedPopulation = Math.ceil(dynamicHeadcount * percentAssigned / 100);
//             sharingPopulation = dynamicHeadcount - assignedPopulation;

//             assignedSeats = assignedPopulation;
//             sharedSeats = Math.round(sharingPopulation / dsr);

//             // 2) Build arrays for assigned seat distribution
//             const assignedSpacesArray = [];
            
//             workstationsWithAssignedComposition.forEach(space => {
//               assignedSpacesArray.push({
//                 space: space,
//                 composition: space.individualComposition.assignedComposition / 100,
//                 subcategory: space.subcategory // 'Workstation'
//               });
//             });

//             officesWithAssignedComposition.forEach(space => {
//               assignedSpacesArray.push({
//                 space: space,
//                 composition: space.individualComposition.assignedComposition / 100,
//                 subcategory: space.subcategory // 'Office'
//               });
//             });

//             // 3) Distribute assigned seats EXACTLY with largest remainder
//             distributeSeats(assignedSpacesArray, assignedSeats);

//             // 4) Build arrays for shared seat distribution
//             const sharedSpacesArray = [];

//             workstationsWithSharedComposition.forEach(space => {
//               sharedSpacesArray.push({
//                 space: space,
//                 composition: space.individualComposition.sharedComposition / 100,
//                 subcategory: space.subcategory // 'Workstation'
//               });
//             });

//             officesWithSharedComposition.forEach(space => {
//               sharedSpacesArray.push({
//                 space: space,
//                 composition: space.individualComposition.sharedComposition / 100,
//                 subcategory: space.subcategory // 'Office'
//               });
//             });

//             // 5) Distribute shared seats EXACTLY with largest remainder
//             distributeSeats(sharedSpacesArray, sharedSeats);

//             // 6) Final pass: accumulate seat counts + calculate area
//             //    for all assigned spaces
//             assignedSpacesArray.forEach(item => {
//               const { space, finalSeats, subcategory } = item;
              
//               individualSeats += finalSeats;

//               if (subcategory === 'Workstation') {
//                 assignedWorkstationsObject.totalQty += finalSeats;
//                 assignedWorkstationsObject.spaces.push({ object: space, qty: finalSeats });

//                 // Workstation area => open circulation
//                 individualSpace += space.size.size * finalSeats
//                   / (1 - designAssumptions.openCirculation / 100)
//                   * (1 + designAssumptions.lossFactor / 100);

//               } else {
//                 // It's an Office
//                 assignedOfficesObject.totalQty += finalSeats;
//                 assignedOfficesObject.spaces.push({ object: space, qty: finalSeats });

//                 // Office area => enclosed circulation
//                 individualSpace += space.size.size * finalSeats
//                   / (1 - designAssumptions.enclosedCirculation / 100)
//                   * (1 + designAssumptions.lossFactor / 100);
//               }
//             });

//             //    for all shared spaces
//             sharedSpacesArray.forEach(item => {
//               const { space, finalSeats, subcategory } = item;
              
//               individualSeats += finalSeats;

//               if (subcategory === 'Workstation') {
//                 sharedWorkstationsObject.totalQty += finalSeats;
//                 sharedWorkstationsObject.spaces.push({ object: space, qty: finalSeats });

//                 // Workstation area => open circulation
//                 individualSpace += space.size.size * finalSeats
//                   / (1 - designAssumptions.openCirculation / 100)
//                   * (1 + designAssumptions.lossFactor / 100);

//               } else {
//                 // It's an Office
//                 sharedOfficesObject.totalQty += finalSeats;
//                 sharedOfficesObject.spaces.push({ object: space, qty: finalSeats });

//                 // Office area => enclosed circulation
//                 individualSpace += space.size.size * finalSeats
//                   / (1 - designAssumptions.enclosedCirculation / 100)
//                   * (1 + designAssumptions.lossFactor / 100);
//               }
//             });
//           }

//           // 7) Store the final area + seat info
//           dynamicArea = individualSpace;
//           allocationUnits['individual seats'] = individualSeats;
//           allocationUnits['sharing population'] = sharingPopulation;

//         }
        
//         // Then Solve For Collaboration Space
//         collabObject = calcCollabSpaces(turnedOnSpaces, individualSeats, designAssumptions, allocationUnits, scenario)
//         collaborationSpace = collabObject.collaborationSpace

//         // Add collab space to running/dynamic area total\
//         dynamicArea += collaborationSpace;
        
//         // Then Solve for Other Spaces
//         allOtherSpaces.forEach(space => {
//             getQuantity(space, allocationUnits)
//             const finalQty = space.qty.initialQty + space.qty.escalations;
//             const size = getSize(space, allocationUnits);
//             restOfSpace += (finalQty * size / (1 - (space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation) / 100) * (1 + designAssumptions.lossFactor / 100))
//         })

//         // Add those spaces to running/dynamic area total
//         dynamicArea += restOfSpace;

//         // console.log("Individual Space: ", individualSpace)
//         // console.log("Collaboration Space: ", collaborationSpace)
//         // console.log("Rest of Space: ", restOfSpace)
//         // console.log("Dynamic Area at end of loop: ", dynamicArea);
//         // console.log("************************************");

//         // Increment headcount at the end
//         dynamicHeadcount += 1;
//         allocationUnits['headcount'] = dynamicHeadcount;

//     }
//     // console.log("*******************")
//     // console.log("OUT of While Loop")
//     // Reduce Headcount By 2 Person So that you're not over your target because dynamicHeadcount is incremented by 1 even after you go over target.
//     dynamicHeadcount -= 2;
    
//     // console.log("Dynamic Headcount: ", dynamicHeadcount)

//     // Then recalculate everything
//     // Reset Space Totals
//     individualSpace = 0;
//     collaborationSpace = 0;
//     restOfSpace = 0;

//     // Calculate individual space
//     assignedWorkstationsObject = {totalQty: 0, spaces: []};
//     sharedWorkstationsObject = {totalQty: 0, spaces: []};
//     assignedOfficesObject = {totalQty: 0, spaces: []};
//     sharedOfficesObject = {totalQty: 0, spaces: []};

//     individualSeats = 0;

//     // Work Point Stuff
//     // Initialize a new Map to avoid modifying the existing one directly
//     let newWorkpoints = new Map();

//     const updatedCategories = new Set();

//     scenario.summaryStats.workstations.assigned = 0
//     scenario.summaryStats.workstations.shared = 0
//     scenario.summaryStats.workstations.all = 0

//     scenario.summaryStats.offices.assigned = 0
//     scenario.summaryStats.offices.shared = 0
//     scenario.summaryStats.offices.all = 0

//     if (scenario.designAssumptions.individualAllocation === "Standard") {
//       let individualSeatsObject = getIndividualSeats(dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed)
      
//       // console.log("Individual Seat Object:")
//       // console.log(individualSeatsObject)
//       let assignedWorkstations = individualSeatsObject.workstations.assigned;
//       let sharedWorkstations = individualSeatsObject.workstations.shared;
//       let assignedOffices = individualSeatsObject.offices.assigned;
//       let sharedOffices = individualSeatsObject.offices.shared
//       individualSeats = assignedWorkstations + sharedWorkstations + assignedOffices + sharedOffices
//       allocationUnits['individual seats'] = individualSeats;
//       allocationUnits['sharing population'] = (dynamicHeadcount - assignedWorkstations - assignedOffices);
      
//       assignedWorkstationsObject.totalQty = assignedWorkstations
//       assignedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: assignedWorkstations })

//       sharedWorkstationsObject.totalQty = sharedWorkstations
//       sharedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: sharedWorkstations })

//       assignedOfficesObject.totalQty = assignedOffices
//       assignedOfficesObject.spaces.push({ object: defaultOffice, qty: assignedOffices })

//       sharedOfficesObject.totalQty = sharedOffices
//       sharedOfficesObject.spaces.push({ object: defaultOffice, qty: sharedOffices })

//       // Recalculate individual space based on updated individual seats
//       individualSpace += (assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 
//       individualSpace += (assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 

//       // console.log("Individual Seats: ", individualSeats)
//       // console.log("Individual Space: ", individualSpace)
//       // Add individual space to running/dynamic area total
//       dynamicArea = individualSpace;

//       scenario.summaryStats.workstations.assigned += assignedWorkstations
//       scenario.summaryStats.workstations.shared += sharedWorkstations
//       scenario.summaryStats.workstations.all += (assignedWorkstations + sharedWorkstations)

//       scenario.summaryStats.offices.assigned += assignedOffices
//       scenario.summaryStats.offices.shared += sharedOffices
//       scenario.summaryStats.offices.all += (assignedOffices + sharedOffices)

//       individualNet += ((assignedWorkstations + sharedWorkstations) * workstationSize + (assignedOffices + sharedOffices) * officeSize)
//       totalNet += ((assignedWorkstations + sharedWorkstations) * workstationSize + (assignedOffices + sharedOffices) * officeSize)
      
//       individualUsable += ((assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100)) + ((assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100))
//       totalUsable += ((assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100)) + ((assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100))
    
//       allocationUnits['individual seats'] = individualSeats;
//       allocationUnits['sharing population'] = dynamicHeadcount - assignedWorkstations - assignedOffices;
//     } else {
//       // =======================================
//       // Advanced Allocation
//       // =======================================
//       let assignedSeats;
//       let sharedSeats;

//       const workstationsWithAssignedComposition = spaces.filter(
//         s => s.subcategory === 'Workstation' && s.individualComposition.assignedComposition > 0
//       );
//       const workstationsWithSharedComposition = spaces.filter(
//         s => s.subcategory === 'Workstation' && s.individualComposition.sharedComposition > 0
//       );
//       const officesWithAssignedComposition = spaces.filter(
//         s => s.subcategory === 'Office' && s.individualComposition.assignedComposition > 0
//       );
//       const officesWithSharedComposition = spaces.filter(
//         s => s.subcategory === 'Office' && s.individualComposition.sharedComposition > 0
//       );

//       if (percentAssigned === 100) {
//         // ------------------------------------------------
//         // If 100% assigned, all seats are assigned. 
//         // No sharing seats. (Kept mostly as-is.)
//         // ------------------------------------------------
//         assignedPopulation = dynamicHeadcount;
//         assignedSeats = dynamicHeadcount;
//         sharingPopulation = 0;
//         sharedSeats = 0;

//         // Workstations (assigned)
//         workstationsWithAssignedComposition.forEach(space => {
//           const composition = space.individualComposition.assignedComposition / 100;
//           const qty = Math.floor(composition * assignedSeats);
          
//           individualSeats += qty;
//           scenario.summaryStats.workstations.assigned += qty
//           assignedWorkstationsObject.totalQty += qty;
//           assignedWorkstationsObject.spaces.push({ object: space, qty });

//           individualNet += space.size.size * qty;
//           totalNet += space.size.size * qty;

//           individualUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100);
//           totalUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100);

//           // Area calc (workstations => open circulation)
//           individualSpace += space.size.size * qty 
//             / (1 - designAssumptions.openCirculation / 100) 
//             * (1 + designAssumptions.lossFactor / 100);
//         });

//         // Offices (assigned)
//         officesWithAssignedComposition.forEach(space => {
//           const composition = space.individualComposition.assignedComposition / 100;
//           const qty = Math.ceil(composition * assignedSeats);

//           individualSeats += qty
//           scenario.summaryStats.offices.assigned += qty
//           assignedOfficesObject.totalQty += qty
//           assignedOfficesObject.spaces.push({ object: space, qty: qty })

//           individualNet += space.size.size * qty;
//           totalNet += space.size.size * qty;
          
//           individualUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100);
//           totalUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100);

//           // Area calc (offices => enclosed circulation)
//           individualSpace += space.size.size * qty 
//             / (1 - designAssumptions.enclosedCirculation / 100) 
//             * (1 + designAssumptions.lossFactor / 100);
//         });
//       } else {
//         // ------------------------------------------------
//         // Otherwise, partial assigned seats + partial shared seats
//         // ------------------------------------------------

//         // 1) Calculate population + seats
//         assignedPopulation = Math.ceil(dynamicHeadcount * percentAssigned / 100);
//         sharingPopulation = dynamicHeadcount - assignedPopulation;

//         assignedSeats = assignedPopulation;
//         sharedSeats = Math.round(sharingPopulation / dsr);
//         console.log("Targeting ", sharedSeats, " shared seats")

//         // 2) Build arrays for assigned seat distribution
//         const assignedSpacesArray = [];
        
//         workstationsWithAssignedComposition.forEach(space => {
//           assignedSpacesArray.push({
//             space: space,
//             composition: space.individualComposition.assignedComposition / 100,
//             subcategory: space.subcategory // 'Workstation'
//           });
//         });

//         officesWithAssignedComposition.forEach(space => {
//           assignedSpacesArray.push({
//             space: space,
//             composition: space.individualComposition.assignedComposition / 100,
//             subcategory: space.subcategory // 'Office'
//           });
//         });

//         // 3) Distribute assigned seats EXACTLY with largest remainder
//         distributeSeats(assignedSpacesArray, assignedSeats);

//         // 4) Build arrays for shared seat distribution
//         const sharedSpacesArray = [];

//         workstationsWithSharedComposition.forEach(space => {
//           sharedSpacesArray.push({
//             space: space,
//             composition: space.individualComposition.sharedComposition / 100,
//             subcategory: space.subcategory // 'Workstation'
//           });
//         });

//         officesWithSharedComposition.forEach(space => {
//           sharedSpacesArray.push({
//             space: space,
//             composition: space.individualComposition.sharedComposition / 100,
//             subcategory: space.subcategory // 'Office'
//           });
//         });

//         // 5) Distribute shared seats EXACTLY with largest remainder
//         distributeSeats(sharedSpacesArray, sharedSeats);

//         // 6) Final pass: accumulate seat counts + calculate area
//         //    for all assigned spaces
//         assignedSpacesArray.forEach(item => {
//           const { space, finalSeats, subcategory } = item;
          
//           individualSeats += finalSeats;

//           if (subcategory === 'Workstation') {
//             assignedWorkstationsObject.totalQty += finalSeats;
//             assignedWorkstationsObject.spaces.push({ object: space, qty: finalSeats });

//             individualSeats += finalSeats
//             scenario.summaryStats.offices.assigned += finalSeats
//             assignedOfficesObject.totalQty += finalSeats
//             assignedOfficesObject.spaces.push({ object: space, qty: finalSeats })
  
//             individualNet += space.size.size * finalSeats;
//             totalNet += space.size.size * finalSeats;
            
//             individualUsable += space.size.size * finalSeats / (1 - designAssumptions.openCirculation / 100);
//             totalUsable += space.size.size * finalSeats / (1 - designAssumptions.openCirculation / 100);

//             // Workstation area => open circulation
//             individualSpace += space.size.size * finalSeats
//               / (1 - designAssumptions.openCirculation / 100)
//               * (1 + designAssumptions.lossFactor / 100);

//           } else {
//             // It's an Office
//             assignedOfficesObject.totalQty += finalSeats;
//             assignedOfficesObject.spaces.push({ object: space, qty: finalSeats });

//             individualSeats += finalSeats
//             scenario.summaryStats.offices.assigned += finalSeats
//             assignedOfficesObject.totalQty += finalSeats
//             assignedOfficesObject.spaces.push({ object: space, qty: finalSeats })
  
//             individualNet += space.size.size * finalSeats;
//             totalNet += space.size.size * finalSeats;
            
//             individualUsable += space.size.size * finalSeats / (1 - designAssumptions.enclosedCirculation / 100);
//             totalUsable += space.size.size * finalSeats / (1 - designAssumptions.enclosedCirculation / 100);

//             // Office area => enclosed circulation
//             individualSpace += space.size.size * finalSeats
//               / (1 - designAssumptions.enclosedCirculation / 100)
//               * (1 + designAssumptions.lossFactor / 100);
//           }
//         });

//         //    for all shared spaces
//         sharedSpacesArray.forEach(item => {
//           const { space, finalSeats, subcategory } = item;
          
//           individualSeats += finalSeats;

//           if (subcategory === 'Workstation') {
//             sharedWorkstationsObject.totalQty += finalSeats;
//             sharedWorkstationsObject.spaces.push({ object: space, qty: finalSeats });

//             individualSeats += finalSeats
//             scenario.summaryStats.offices.shared += finalSeats
//             assignedOfficesObject.totalQty += finalSeats
//             assignedOfficesObject.spaces.push({ object: space, qty: finalSeats })
  
//             individualNet += space.size.size * finalSeats;
//             totalNet += space.size.size * finalSeats;
            
//             individualUsable += space.size.size * finalSeats / (1 - designAssumptions.openCirculation / 100);
//             totalUsable += space.size.size * finalSeats / (1 - designAssumptions.openCirculation / 100);

//             // Workstation area => open circulation
//             individualSpace += space.size.size * finalSeats
//               / (1 - designAssumptions.openCirculation / 100)
//               * (1 + designAssumptions.lossFactor / 100);

//           } else {
//             // It's an Office
//             sharedOfficesObject.totalQty += finalSeats;
//             sharedOfficesObject.spaces.push({ object: space, qty: finalSeats });

//             individualSeats += finalSeats
//             scenario.summaryStats.offices.shared += finalSeats
//             assignedOfficesObject.totalQty += finalSeats
//             assignedOfficesObject.spaces.push({ object: space, qty: finalSeats })
  
//             individualNet += space.size.size * finalSeats;
//             totalNet += space.size.size * finalSeats;
            
//             individualUsable += space.size.size * finalSeats / (1 - designAssumptions.enclosedCirculation / 100);
//             totalUsable += space.size.size * finalSeats / (1 - designAssumptions.enclosedCirculation / 100);

//             // Office area => enclosed circulation
//             individualSpace += space.size.size * finalSeats
//               / (1 - designAssumptions.enclosedCirculation / 100)
//               * (1 + designAssumptions.lossFactor / 100);
//           }
//         });
//       }

//       // 7) Store the final area + seat info
//       dynamicArea = individualSpace;
//       allocationUnits['individual seats'] = individualSeats;
//       allocationUnits['sharing population'] = sharingPopulation;

//     }

//     //console.log("Individual Net: ", individualNet)
//     //console.log("Individual Usable: ", individualUsable)

//     scenario.sharingPopulation = allocationUnits['sharing population']

//     // Calculate and set 'Individual' workpoints
//     const individualEfficiency = scenario.workpoints.get("Individual")?.efficiency || 100;

//     // console.log("Individual Efficiency: ", individualEfficiency, " type: ", typeof individualEfficiency)
//     // console.log("Individual Seats: ", individualSeats)

//     newWorkpoints.set("Individual", {
//       totalSeats: individualSeats,
//       efficiency: individualEfficiency
//     });

//     // console.log("What is being added to scenario.totalWorkpoints: ", Math.round(individualSeats * individualEfficiency / 100))
//     scenario.totalWorkpoints = 0;
//     scenario.totalWorkpoints += Math.round(individualSeats * individualEfficiency / 100);

      
//   // Then Solve For Collaboration Space
//   collabObject = calcCollabSpaces(turnedOnSpaces, individualSeats, designAssumptions, allocationUnits, scenario)
//   collaborationSpace = collabObject.collaborationSpace

//   // Calculate and set 'Collaboration' workpoints
//   const collaborationTotalSeats = collabObject.meetingRooms.seats + collabObject.openCollabs.seats;
//   const collaborationEfficiency = scenario.workpoints.get("Collaboration")?.efficiency || 100;

//   newWorkpoints.set("Collaboration", {
//     totalSeats: collaborationTotalSeats,
//     efficiency: collaborationEfficiency
//   });

//   // console.log("Collaboration Total Seats: ", collaborationTotalSeats)
//   // console.log("Collaboration Efficiency: ", collaborationEfficiency)
//   // console.log("What is being added to scenario.totalWorkpoints: ", Math.round(collaborationTotalSeats * collaborationEfficiency / 100))

//   scenario.totalWorkpoints += Math.round(collaborationTotalSeats * collaborationEfficiency / 100);


//   // Add collab space to running/dynamic area total
//   totalNet += collabObject.net;
//   totalUsable += collabObject.usable;
//   dynamicArea += collaborationSpace;

//   // console.log("Got to the new workpoint logic...")

//   // Step 1: Declare a Map to track totalSeats for each category
//   const categorySeatTotals = new Map();

//   // Process allOtherSpaces to calculate area and seat totals
//   allOtherSpaces.forEach(space => {
//       getQuantity(space, allocationUnits);
//       const finalQty = space.qty.initialQty + space.qty.escalations;
//       const size = getSize(space, allocationUnits);

//       totalNet += finalQty * size;
//       totalUsable += (finalQty * size / (1 - (space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation) / 100));
//       restOfSpace += (finalQty * size / (1 - (space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation) / 100) * (1 + designAssumptions.lossFactor / 100));

//       if (space.seats) {
//           updatedCategories.add(space.category);

//           // Step 2: Track seat totals in the Map
//           const seatTotal = space.seats * finalQty;

//           if (categorySeatTotals.has(space.category)) {
//               categorySeatTotals.set(space.category, categorySeatTotals.get(space.category) + seatTotal);
//           } else {
//               categorySeatTotals.set(space.category, seatTotal);
//           }
//       }
//   });

//   // Step 3: Update newWorkpoints after processing all spaces
//   categorySeatTotals.forEach((totalSeats, category) => {
//     const existingEfficiency = scenario.workpoints.get(category)?.efficiency || 100;

//     // Use .set() to overwrite the entire object
//     newWorkpoints.set(category, {
//         totalSeats: totalSeats,
//         efficiency: existingEfficiency
//     });

//     // console.log("Efficiency for ", category, ": ", existingEfficiency)
//     // console.log("Total Seats for ", category, ": ", totalSeats)
//     // console.log("What's being added to totalworkpoints ", Math.round(totalSeats * existingEfficiency / 100))

//     scenario.totalWorkpoints += Math.round(totalSeats * existingEfficiency / 100);
//   });

//   // Step 4: Remove categories from newWorkpoints without active spaces
//   for (let [category] of newWorkpoints) {
//     if (category !== "Individual" && category !== "Collaboration" && !updatedCategories.has(category)) {
//         newWorkpoints.delete(category);
//     }
//   }

//   // Finalize: Replace scenario.workpoints with newWorkpoints
//   scenario.workpoints = newWorkpoints;
//   scenario.markModified("workpoints");

//   //console.log("scenario.workpoints");
//   //console.log(scenario.workpoints);

//   //console.log("Total Workpoints:");
//   //console.log(scenario.totalWorkpoints)

//   // Add those spaces to running/dynamic area total
//   dynamicArea += restOfSpace;

//   scenario.totalArea.net = totalNet;
//   scenario.totalArea.usable = totalUsable;
//   scenario.totalArea.rentable = dynamicArea

//   // Check if categoryTotals is a Map
//   if (!scenario.categoryTotals || !(scenario.categoryTotals instanceof Map)) {
//     scenario.categoryTotals = new Map();
//   }
  
//   // Clear all entries except 'Individual' (or just clear for now as per your use case)
//   scenario.categoryTotals.clear();

//   scenario.categoryTotals.set('Individual', {
//     netArea: Math.round(individualNet),
//     usableArea: Math.round(individualUsable),
//     rentableArea: Math.round(individualSpace)
//   });

//   // Category Totals
  
//   for (let space of turnedOnSpaces) {
//     if (!scenario.categoryTotals.get(space.category)) {
//       // console.log(`Space Category: ${space.category} not in categoryTotals. Creating it`)
//       // If 'Individual' doesn't exist, create it
//       scenario.categoryTotals.set(space.category, {
//           netArea: 0,
//           usableArea: 0,
//           rentableArea: 0
//       });
//     }

//     // Initialize category total if it does not exist
//     if (!scenario.categoryTotals[space.category]) {
//         scenario.categoryTotals[space.category] = {
//             netArea: 0,
//             usableArea: 0,
//             rentableArea: 0
//         };
//     }

//     // Assume these functions modify the space object directly
//     getNetArea(space, allocationUnits);
//     getUsableArea(space, scenario);
//     getRentableArea(space, scenario);

//     scenario.categoryTotals.get(space.category).netArea += space.netArea;
//     scenario.categoryTotals.get(space.category).usableArea += space.usableArea;
//     scenario.categoryTotals.get(space.category).rentableArea += space.rentableArea;
//   }

//   // Do this to get the size of variable spaces
//   turnedOffSpaces.forEach(space => {
//     if (space.size.fixed === false) {
//       // console.log("Turned off space")
//       getSize(space, allocationUnits)
//     }
//   })

//   scenario.markModified("spaces");
  
//   // Save result to scenario object
//   scenario.dynamicHeadcount = dynamicHeadcount;
//   scenario.dynamicArea = dynamicArea;
//   await scenario.save()

//   return {
//       "turnedOnSpaces": turnedOnSpaces,
//       "turnedOffSpaces": turnedOffSpaces,
//       "workstations": {
//           "assigned": assignedWorkstationsObject,
//           "shared": sharedWorkstationsObject
//       },
//       "offices": {
//           "assigned": assignedOfficesObject,
//           "shared": sharedOfficesObject
//       },
//       "meetingRooms": {
//           "array": meetingRooms,
//           "seatTarget": Math.round(individualSeats * designAssumptions.targetCollaborationRatio * designAssumptions.percentEnclosedCollaboration / 100),
//           "qty": collabObject.meetingRooms.qty,
//           "seats": collabObject.meetingRooms.seats
//       },
//       "openCollab": {
//           "array": openCollab,
//           "seatTarget": Math.round(individualSeats * designAssumptions.targetCollaborationRatio) - Math.round(individualSeats * designAssumptions.targetCollaborationRatio * designAssumptions.percentEnclosedCollaboration / 100),
//           "qty": collabObject.openCollabs.qty,
//           "seats": collabObject.openCollabs.seats
//       },
//       "programHelper": programHelper,
//       "categoriesWithAllOff": categoriesWithAllOff
//   }
// } 

const solveForHeadcount = async (scenarioId) => {
  let dynamicHeadcount = 1;
  let dynamicArea = 0;
  let totalUsable = 0
  let totalNet = 0

  let individualNet = 0;
  let individualUsable = 0;

  const scenario = await Scenario.findById(scenarioId);
  const targetArea = scenario.targetArea.area;

  const { spaces } = scenario;
  const noIndividual = spaces.filter(space => space.category != "Individual");
  const turnedOnSpaces = getSpaces(noIndividual);
  const turnedOffSpaces = getTurnedOffSpaces(spaces);
  const allOtherSpaces = turnedOnSpaces.filter(space => space.category != 'Individual' && space.category != 'Collaboration')
  const { percentAssigned, dsr, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;
  const { designAssumptions } = scenario;

  // console.log("Workpoints Map:", scenario.workpoints)
  const planningMethodology = scenario.designAssumptions.planningMethodology;
  let planningPopulation = planningMethodology === "Advanced" ? Math.round(dynamicHeadcount * scenario.designAssumptions.planningShowUpRate / 100) : 0;

  // Added this fairly last minute to make ejs work like the other assumptions page
      // Doing this to display categories with spaces that are all off.
      // Otherwise you could never access the space
      const uniqueCategories = Array.from(new Set(spaces.map(space => space.category)));

      const categoriesWithAllOff = uniqueCategories.filter(category => 
      spaces
          .filter(space => space.category === category)
          .every(space => space.onByDefault === false)
      );

  // Stuff for Assumptions Page GUI
  const meetingRooms = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Enclosed')
  const openCollab = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Open')
  const programHelper = organizeSpaces(turnedOnSpaces);

  let assignedPopulation = 0;
  let sharingPopulation = 0;

  let individualSeats = 0;

  let assignedWorkstationsObject = {totalQty: 0, spaces: []};
  let sharedWorkstationsObject = {totalQty: 0, spaces: []};
  let assignedOfficesObject = {totalQty: 0, spaces: []};
  let sharedOfficesObject = {totalQty: 0, spaces: []};

  // Unit Values for Allocation
  allocationUnits = {
      'individual seats' : individualSeats,
      'headcount' : dynamicHeadcount,
      'sharing population': sharingPopulation,
      'building': 1,
      'floors': scenario.designAssumptions.numFloors,
      'specific departments': 0
  }

  const workstationSize = defaultWorkstation.size.size;
  const officeSize = defaultOffice.size.size;

  let individualSpace = 0;
  let collaborationSpace = 0;
  let restOfSpace = 0;

  while (dynamicArea < targetArea) {
    // console.log("*********************")
    // console.log("Dynamic Headcount at start of a loop: ", dynamicHeadcount);
    // Reset Space Totals
      individualSpace = 0;
      collaborationSpace = 0;
      restOfSpace = 0;

      // Calculate individual space
      assignedWorkstationsObject = {totalQty: 0, spaces: []};
      sharedWorkstationsObject = {totalQty: 0, spaces: []};
      assignedOfficesObject = {totalQty: 0, spaces: []};
      sharedOfficesObject = {totalQty: 0, spaces: []};

      individualSeats = 0;

      if (scenario.designAssumptions.individualAllocation === "Standard") {
        let individualSeatsObject = getIndividualSeats(dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed)
        
        // console.log("Individual Seat Object:")
        // console.log(individualSeatsObject)
        let assignedWorkstations = individualSeatsObject.workstations.assigned;
        let sharedWorkstations = individualSeatsObject.workstations.shared;
        let assignedOffices = individualSeatsObject.offices.assigned;
        let sharedOffices = individualSeatsObject.offices.shared
        individualSeats = assignedWorkstations + sharedWorkstations + assignedOffices + sharedOffices
        allocationUnits['individual seats'] = individualSeats;
        allocationUnits['sharing population'] = (dynamicHeadcount - assignedWorkstations - assignedOffices);
        
        assignedWorkstationsObject.totalQty = assignedWorkstations
        assignedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: assignedWorkstations })

        sharedWorkstationsObject.totalQty = sharedWorkstations
        sharedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: sharedWorkstations })

        assignedOfficesObject.totalQty = assignedOffices
        assignedOfficesObject.spaces.push({ object: defaultOffice, qty: assignedOffices })

        sharedOfficesObject.totalQty = sharedOffices
        sharedOfficesObject.spaces.push({ object: defaultOffice, qty: sharedOffices })

        // Recalculate individual space based on updated individual seats
        individualSpace += (assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 
        individualSpace += (assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 

        // console.log("Individual Seats: ", individualSeats)
        // console.log("Individual Space: ", individualSpace)
        // Add individual space to running/dynamic area total
        dynamicArea = individualSpace;

        allocationUnits['individual seats'] = individualSeats;
        allocationUnits['sharing population'] = dynamicHeadcount - assignedWorkstations - assignedOffices;
      } else {
        // Advanced Allocation
        let assignedSeats;
        let sharedSeats;

        // let assignedWorkstations = 0
        // let sharedWorkstations = 0
        // let assignedOffices = 0
        // let sharedOffices = 0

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
            // console.log("Space: ", space.fullName)
            const composition = space.individualComposition.assignedComposition
            const qty = Math.round(composition / 100 * assignedSeats)
            //console.log("Composition: ", composition)
            //console.log("Qty: ", qty)

            individualSeats += qty
            assignedWorkstationsObject.totalQty += qty
            assignedWorkstationsObject.spaces.push({ object: space, qty: qty })

            individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
          })

          officesWithAssignedComposition.forEach(space => {
            //console.log("Space: ", space.fullName)
            
            const composition = space.individualComposition.assignedComposition
            const qty = Math.round(composition / 100 * assignedSeats)

            //console.log("Composition: ", composition)
            //console.log("Qty: ", qty)
            individualSeats += qty
            assignedOfficesObject.totalQty += qty
            assignedOfficesObject.spaces.push({ object: space, qty: qty })

            individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
          })

          // console.log("Individual Seats: ", individualSeats)
        } else {
          assignedPopulation = Math.ceil(dynamicHeadcount * percentAssigned / 100);
          // console.log("assigned population: ", assignedPopulation)
          sharingPopulation = dynamicHeadcount - assignedPopulation;
          // console.log("sharing population: ", sharingPopulation)

          assignedSeats = assignedPopulation;
          //console.log("assignedPopulation: ", assignedSeats)
          sharedSeats = Math.round(sharingPopulation / dsr);
          //console.log("shared seats: ", sharedSeats)

          //console.log("assignedPopulation", assignedPopulation)
          //console.log("sharingPopulation", sharingPopulation)
          //console.log("assignedSeats", assignedSeats)
          //console.log("sharedSeats", sharedSeats)

          workstationsWithAssignedComposition.forEach(space => {
            //console.log("Workstation: ", space.name)
            
            // console.log(space.name)
            const composition = space.individualComposition.assignedComposition / 100
            const qty = Math.round(composition * assignedSeats)
            // console.log("Qty:", qty)
            

            //console.log("composition", composition)
            //console.log("qty", qty)
            //console.log("*****")

            individualSeats += qty
            assignedWorkstationsObject.totalQty += qty
            assignedWorkstationsObject.spaces.push({ object: space, qty: qty })

            individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
          })

          officesWithAssignedComposition.forEach(space => {
            //console.log("Office: ", space.name)
            // console.log(space.name)
            const composition = space.individualComposition.assignedComposition / 100
            const qty = Math.round(composition * assignedSeats)
            // console.log("Qty:", qty)
            
            
            //console.log("composition: ", composition)
            //console.log("qty: ", qty)

            //console.log("*****")

            individualSeats += qty
            assignedOfficesObject.totalQty += qty
            assignedOfficesObject.spaces.push({ object: space, qty: qty })

            individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
          })

          workstationsWithSharedComposition.forEach(space => {
            //console.log("Workstation: ", space.name)
            // console.log(space.name)
            const composition = space.individualComposition.sharedComposition / 100
            const qty = Math.round(composition * sharedSeats)

            //console.log("composition: ", composition)
            //console.log("qty: ", qty)

            individualSeats += qty
            sharedWorkstationsObject.totalQty += qty
            sharedWorkstationsObject.spaces.push({ object: space, qty: qty })

            individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
          })

          officesWithSharedComposition.forEach(space => {
            //console.log("Office: ", space.name)
            // console.log(space.name)
            const composition = space.individualComposition.sharedComposition / 100
            const qty = Math.round(composition * sharedSeats)
            
            // console.log("Qty:", qty)
            
            //console.log("composition", composition)
            //console.log("qty", qty)
            //console.log("*****")

            individualSeats += qty
            sharedOfficesObject.totalQty += qty
            sharedOfficesObject.spaces.push({ object: space, qty: qty })

            individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
          })
        }

        // Add individual space to running/dynamic area total
        dynamicArea = individualSpace;

        // console.log("Individual Seats: ", individualSeats)
        // console.log("Individual Space: ", individualSpace)

        allocationUnits['individual seats'] = individualSeats;
        allocationUnits['sharing population'] = sharingPopulation;
      }
      
      // Then Solve For Collaboration Space
      collabObject = calcCollabSpaces(turnedOnSpaces, individualSeats, designAssumptions, allocationUnits, scenario)
      collaborationSpace = collabObject.collaborationSpace

      // Add collab space to running/dynamic area total\
      dynamicArea += collaborationSpace;
      
      // Then Solve for Other Spaces
      allOtherSpaces.forEach(space => {
          getQuantity(space, allocationUnits, true, scenario, planningPopulation)
          const finalQty = space.qty.initialQty + space.qty.escalations;
          const size = getSize(space, allocationUnits);
          restOfSpace += (finalQty * size / (1 - (space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation) / 100) * (1 + designAssumptions.lossFactor / 100))
      })

      // Add those spaces to running/dynamic area total
      dynamicArea += restOfSpace;

      // console.log("Individual Space: ", individualSpace)
      // console.log("Collaboration Space: ", collaborationSpace)
      // console.log("Rest of Space: ", restOfSpace)
      // console.log("Dynamic Area at end of loop: ", dynamicArea);
      // console.log("************************************");

      // Increment headcount at the end
      dynamicHeadcount += 1;
      allocationUnits['headcount'] = dynamicHeadcount;
      planningPopulation = planningMethodology === "Advanced" ? Math.round(dynamicHeadcount * scenario.designAssumptions.planningShowUpRate / 100) : 0;

  }
  console.log("*******************")
  console.log("OUT of While Loop")
  // Reduce Headcount By 2 Person So that you're not over your target because dynamicHeadcount is incremented by 1 even after you go over target.
  dynamicHeadcount -= 2;
  planningPopulation = planningMethodology === "Advanced" ? Math.round(dynamicHeadcount * scenario.designAssumptions.planningShowUpRate / 100) : 0;
  
  // console.log("Dynamic Headcount: ", dynamicHeadcount)

  // Then recalculate everything
  // Reset Space Totals
  individualSpace = 0;
  collaborationSpace = 0;
  restOfSpace = 0;

  // Calculate individual space
  assignedWorkstationsObject = {totalQty: 0, spaces: []};
  sharedWorkstationsObject = {totalQty: 0, spaces: []};
  assignedOfficesObject = {totalQty: 0, spaces: []};
  sharedOfficesObject = {totalQty: 0, spaces: []};

  individualSeats = 0;

  // Work Point Stuff
  // Initialize a new Map to avoid modifying the existing one directly
  let newWorkpoints = new Map();

  const updatedCategories = new Set();

  scenario.summaryStats.workstations.assigned = 0
  scenario.summaryStats.workstations.shared = 0
  scenario.summaryStats.workstations.all = 0

  scenario.summaryStats.offices.assigned = 0
  scenario.summaryStats.offices.shared = 0
  scenario.summaryStats.offices.all = 0

  if (scenario.designAssumptions.individualAllocation === "Standard") {
    let individualSeatsObject = getIndividualSeats(dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed)
    
    // console.log("Individual Seat Object:")
    // console.log(individualSeatsObject)
    let assignedWorkstations = individualSeatsObject.workstations.assigned;
    let sharedWorkstations = individualSeatsObject.workstations.shared;
    let assignedOffices = individualSeatsObject.offices.assigned;
    let sharedOffices = individualSeatsObject.offices.shared
    individualSeats = assignedWorkstations + sharedWorkstations + assignedOffices + sharedOffices
    allocationUnits['individual seats'] = individualSeats;
    allocationUnits['sharing population'] = (dynamicHeadcount - assignedWorkstations - assignedOffices);
    
    assignedWorkstationsObject.totalQty = assignedWorkstations
    assignedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: assignedWorkstations })

    sharedWorkstationsObject.totalQty = sharedWorkstations
    sharedWorkstationsObject.spaces.push({ object: defaultWorkstation, qty: sharedWorkstations })

    assignedOfficesObject.totalQty = assignedOffices
    assignedOfficesObject.spaces.push({ object: defaultOffice, qty: assignedOffices })

    sharedOfficesObject.totalQty = sharedOffices
    sharedOfficesObject.spaces.push({ object: defaultOffice, qty: sharedOffices })

    // Recalculate individual space based on updated individual seats
    individualSpace += (assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 
    individualSpace += (assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100); 

    // console.log("Individual Seats: ", individualSeats)
    // console.log("Individual Space: ", individualSpace)
    // Add individual space to running/dynamic area total
    dynamicArea = individualSpace;

    scenario.summaryStats.workstations.assigned += assignedWorkstations
    scenario.summaryStats.workstations.shared += sharedWorkstations
    scenario.summaryStats.workstations.all += (assignedWorkstations + sharedWorkstations)

    scenario.summaryStats.offices.assigned += assignedOffices
    scenario.summaryStats.offices.shared += sharedOffices
    scenario.summaryStats.offices.all += (assignedOffices + sharedOffices)

    individualNet += ((assignedWorkstations + sharedWorkstations) * workstationSize + (assignedOffices + sharedOffices) * officeSize)
    totalNet += ((assignedWorkstations + sharedWorkstations) * workstationSize + (assignedOffices + sharedOffices) * officeSize)
    
    individualUsable += ((assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100)) + ((assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100))
    totalUsable += ((assignedWorkstations + sharedWorkstations) * workstationSize / (1 - designAssumptions.openCirculation / 100)) + ((assignedOffices + sharedOffices) * officeSize / (1 - designAssumptions.enclosedCirculation / 100))
  
    allocationUnits['individual seats'] = individualSeats;
    allocationUnits['sharing population'] = dynamicHeadcount - assignedWorkstations - assignedOffices;
  } else {
    // Advanced Allocation
    let assignedSeats;
    let sharedSeats;

    // let assignedWorkstations = 0
    // let sharedWorkstations = 0
    // let assignedOffices = 0
    // let sharedOffices = 0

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
        individualSeats += qty
        scenario.summaryStats.workstations.assigned += qty
        assignedWorkstationsObject.totalQty += qty
        assignedWorkstationsObject.spaces.push({ object: space, qty: qty })

        individualNet += space.size.size * qty;
        totalNet += space.size.size * qty;
        
        individualUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
        totalUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
        
        individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
      })

      officesWithAssignedComposition.forEach(space => {
        const composition = space.individualComposition.assignedComposition
        const qty = Math.round(composition / 100 * assignedSeats)
        individualSeats += qty
        scenario.summaryStats.offices.assigned += qty
        assignedOfficesObject.totalQty += qty
        assignedOfficesObject.spaces.push({ object: space, qty: qty })

        individualNet += space.size.size * qty;
        totalNet += space.size.size * qty;

        individualUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)
        totalUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)

        individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
      })
    } else {
      assignedPopulation = Math.ceil(dynamicHeadcount * percentAssigned / 100);
      sharingPopulation = dynamicHeadcount - assignedPopulation;

      assignedSeats = assignedPopulation;
      sharedSeats = Math.round(sharingPopulation / dsr);

      // console.log("assignedPopulation", assignedPopulation)
      // console.log("sharingPopulation", sharingPopulation)
      // console.log("assignedSeats", assignedSeats)
      // console.log("sharedSeats", sharedSeats)

      workstationsWithAssignedComposition.forEach(space => {
        // console.log(space.name)
        const composition = space.individualComposition.assignedComposition / 100
        const qty = Math.round(composition * assignedSeats)

        // console.log("composition", composition)
        // console.log("qty", qty)

        individualSeats += qty
        scenario.summaryStats.workstations.assigned += qty
        assignedWorkstationsObject.totalQty += qty
        assignedWorkstationsObject.spaces.push({ object: space, qty: qty })

        individualNet += space.size.size * qty;
        totalNet += space.size.size * qty;

        individualUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
        totalUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
        
        individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
      })

      officesWithAssignedComposition.forEach(space => {
        // console.log(space.name)
        const composition = space.individualComposition.assignedComposition / 100
        const qty = Math.round(composition * assignedSeats)
        
        // console.log("composition", composition)
        // console.log("qty", qty)

        individualSeats += qty
        scenario.summaryStats.offices.assigned += qty
        assignedOfficesObject.totalQty += qty
        assignedOfficesObject.spaces.push({ object: space, qty: qty })

        individualNet += space.size.size * qty;
        totalNet += space.size.size * qty;
        
        individualUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)
        totalUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)
        
        individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
      })

      workstationsWithSharedComposition.forEach(space => {
        // console.log(space.name)
        const composition = space.individualComposition.sharedComposition / 100
        const qty = Math.round(composition * sharedSeats)

        // console.log("composition", composition)
        // console.log("qty", qty)

        individualSeats += qty
        scenario.summaryStats.workstations.shared += qty
        sharedWorkstationsObject.totalQty += qty
        sharedWorkstationsObject.spaces.push({ object: space, qty: qty })

        individualNet += space.size.size * qty;
        totalNet += space.size.size * qty;
        
        individualUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
        totalUsable += space.size.size * qty / (1 - designAssumptions.openCirculation / 100)
        
        individualSpace += space.size.size * qty / (1 - designAssumptions.openCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
      })

      officesWithSharedComposition.forEach(space => {
        // console.log(space.name)
        const composition = space.individualComposition.sharedComposition / 100
        const qty = Math.round(composition * sharedSeats)
        
        // console.log("composition", composition)
        // console.log("qty", qty)

        individualSeats += qty
        scenario.summaryStats.offices.shared += qty
        sharedOfficesObject.totalQty += qty
        sharedOfficesObject.spaces.push({ object: space, qty: qty })

        individualNet += space.size.size * qty;
        totalNet += space.size.size * qty;

        individualUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)
        totalUsable += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100)
        
        individualSpace += space.size.size * qty / (1 - designAssumptions.enclosedCirculation / 100) * (1 + designAssumptions.lossFactor / 100)
      })
    }

    // Add individual space to running/dynamic area total
    dynamicArea = individualSpace;

    // console.log("Individual Seats: ", individualSeats)
    // console.log("Individual Space: ", individualSpace)

    allocationUnits['individual seats'] = individualSeats;
    allocationUnits['sharing population'] = sharingPopulation;
  }

  //console.log("Individual Net: ", individualNet)
  //console.log("Individual Usable: ", individualUsable)

  scenario.sharingPopulation = allocationUnits['sharing population']

  // Calculate and set 'Individual' workpoints
  const individualEfficiency = scenario.workpoints.get("Individual")?.efficiency || 100;

  // console.log("Individual Efficiency: ", individualEfficiency, " type: ", typeof individualEfficiency)
  // console.log("Individual Seats: ", individualSeats)

  newWorkpoints.set("Individual", {
    totalSeats: individualSeats,
    efficiency: individualEfficiency,
    useCoverage: true,
    workpointCoverageIndex: scenario.workpoints.get("Individual")?.workpointCoverageIndex || 100
  });

  // console.log("What is being added to scenario.totalWorkpoints: ", Math.round(individualSeats * individualEfficiency / 100))
  scenario.totalWorkpoints = 0;
  scenario.totalWorkpoints += Math.round(individualSeats * individualEfficiency / 100);

    
// Then Solve For Collaboration Space
collabObject = calcCollabSpaces(turnedOnSpaces, individualSeats, designAssumptions, allocationUnits, scenario)
collaborationSpace = collabObject.collaborationSpace

// Calculate and set 'Collaboration' workpoints
const collaborationTotalSeats = collabObject.meetingRooms.seats + collabObject.openCollabs.seats;
const collaborationEfficiency = scenario.workpoints.get("Collaboration")?.efficiency || 100;

newWorkpoints.set("Collaboration", {
  totalSeats: collaborationTotalSeats,
  efficiency: collaborationEfficiency,
  useCoverage: true,
  workpointCoverageIndex: scenario.workpoints.get("Collaboration")?.workpointCoverageIndex || 100
});

// console.log("Collaboration Total Seats: ", collaborationTotalSeats)
// console.log("Collaboration Efficiency: ", collaborationEfficiency)
// console.log("What is being added to scenario.totalWorkpoints: ", Math.round(collaborationTotalSeats * collaborationEfficiency / 100))

scenario.totalWorkpoints += Math.round(collaborationTotalSeats * collaborationEfficiency / 100);


// Add collab space to running/dynamic area total
totalNet += collabObject.net;
totalUsable += collabObject.usable;
dynamicArea += collaborationSpace;

console.log("Got to the new workpoint logic...")

// Step 1: Declare a Map to track totalSeats for each category
const categorySeatTotals = new Map();

// Process allOtherSpaces to calculate area and seat totals
allOtherSpaces.forEach(space => {
    getQuantity(space, allocationUnits, true, scenario, planningPopulation);
    const finalQty = space.qty.initialQty + space.qty.escalations;
    const size = getSize(space, allocationUnits);

    totalNet += finalQty * size;
    totalUsable += (finalQty * size / (1 - (space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation) / 100));
    restOfSpace += (finalQty * size / (1 - (space.openEnclosed === 'Enclosed' ? designAssumptions.enclosedCirculation : designAssumptions.openCirculation) / 100) * (1 + designAssumptions.lossFactor / 100));

    if (space.seats) {
        updatedCategories.add(space.category);

        // Step 2: Track seat totals in the Map
        const seatTotal = space.seats * finalQty;

        if (categorySeatTotals.has(space.category)) {
            categorySeatTotals.set(space.category, categorySeatTotals.get(space.category) + seatTotal);
        } else {
            categorySeatTotals.set(space.category, seatTotal);
        }
    }
});

// Step 3: Update newWorkpoints after processing all spaces
categorySeatTotals.forEach((totalSeats, category) => {
  console.log("Category: ", category);

  const existingEfficiency = scenario.workpoints.get(category)?.efficiency || 100;
  let useCoverage = true;

  if (scenario.workpoints.get(category)) {
    useCoverage = scenario.workpoints.get(category).useCoverage;
  }

  console.log("Use Coverage: ", useCoverage)

  // Use .set() to overwrite the entire object
  newWorkpoints.set(category, {
      totalSeats: totalSeats,
      efficiency: existingEfficiency,
      useCoverage: useCoverage,
      workpointCoverageIndex: scenario.workpoints.get(category)?.workpointCoverageIndex || 100
  });

  console.log("Efficiency for ", category, ": ", existingEfficiency)
  console.log("Workpoint Coverage Index: ", scenario.workpoints.get(category)?.workpointCoverageIndex || 100)

  console.log("Total Seats for ", category, ": ", totalSeats)
  console.log("What's being added to totalworkpoints ", Math.round(totalSeats * existingEfficiency / 100))

  scenario.totalWorkpoints += Math.round(totalSeats * existingEfficiency / 100);
});

// Step 4: Remove categories from newWorkpoints without active spaces
for (let [category] of newWorkpoints) {
  if (category !== "Individual" && category !== "Collaboration" && !updatedCategories.has(category)) {
      newWorkpoints.delete(category);
  }
}

// Finalize: Replace scenario.workpoints with newWorkpoints
scenario.workpoints = newWorkpoints;
scenario.markModified("workpoints");

//console.log("scenario.workpoints");
//console.log(scenario.workpoints);

//console.log("Total Workpoints:");
//console.log(scenario.totalWorkpoints)

// Add those spaces to running/dynamic area total
dynamicArea += restOfSpace;

scenario.totalArea.net = totalNet;
scenario.totalArea.usable = totalUsable;
scenario.totalArea.rentable = dynamicArea

// Check if categoryTotals is a Map
if (!scenario.categoryTotals || !(scenario.categoryTotals instanceof Map)) {
  scenario.categoryTotals = new Map();
}

// Clear all entries except 'Individual' (or just clear for now as per your use case)
scenario.categoryTotals.clear();

scenario.categoryTotals.set('Individual', {
  netArea: Math.round(individualNet),
  usableArea: Math.round(individualUsable),
  rentableArea: Math.round(individualSpace)
});

// Category Totals

for (let space of turnedOnSpaces) {
  if (!scenario.categoryTotals.get(space.category)) {
    // console.log(`Space Category: ${space.category} not in categoryTotals. Creating it`)
    // If 'Individual' doesn't exist, create it
    scenario.categoryTotals.set(space.category, {
        netArea: 0,
        usableArea: 0,
        rentableArea: 0
    });
  }

  // Initialize category total if it does not exist
  if (!scenario.categoryTotals[space.category]) {
      scenario.categoryTotals[space.category] = {
          netArea: 0,
          usableArea: 0,
          rentableArea: 0
      };
  }

  // Assume these functions modify the space object directly
  getNetArea(space, allocationUnits);
  getUsableArea(space, scenario);
  getRentableArea(space, scenario);

  scenario.categoryTotals.get(space.category).netArea += space.netArea;
  scenario.categoryTotals.get(space.category).usableArea += space.usableArea;
  scenario.categoryTotals.get(space.category).rentableArea += space.rentableArea;
}

// Do this to get the size of variable spaces
turnedOffSpaces.forEach(space => {
  if (space.size.fixed === false) {
    // console.log("Turned off space")
    getSize(space, allocationUnits)
  }
})

scenario.markModified("spaces");

// Save result to scenario object
scenario.dynamicHeadcount = dynamicHeadcount;
scenario.dynamicArea = dynamicArea;
await scenario.save()

return {
    "turnedOnSpaces": turnedOnSpaces,
    "turnedOffSpaces": turnedOffSpaces,
    "workstations": {
        "assigned": assignedWorkstationsObject,
        "shared": sharedWorkstationsObject
    },
    "offices": {
        "assigned": assignedOfficesObject,
        "shared": sharedOfficesObject
    },
    "meetingRooms": {
        "array": meetingRooms,
        "seatTarget": Math.round(individualSeats * designAssumptions.targetCollaborationRatio * designAssumptions.percentEnclosedCollaboration / 100),
        "qty": collabObject.meetingRooms.qty,
        "seats": collabObject.meetingRooms.seats
    },
    "openCollab": {
        "array": openCollab,
        "seatTarget": Math.round(individualSeats * designAssumptions.targetCollaborationRatio) - Math.round(individualSeats * designAssumptions.targetCollaborationRatio * designAssumptions.percentEnclosedCollaboration / 100),
        "qty": collabObject.openCollabs.qty,
        "seats": collabObject.openCollabs.seats
    },
    "programHelper": programHelper,
    "categoriesWithAllOff": categoriesWithAllOff
}
} 

function distributeSeats(spaces, totalSeats) {
  // Safety check
  if (totalSeats <= 0) {
    // If no seats or negative, just set finalSeats = 0
    spaces.forEach(item => item.finalSeats = 0);
    return;
  }

  // 1) Calculate fractional seats, floor, remainder
  spaces.forEach(item => {
    const raw = item.composition * totalSeats;
    item.floorSeats = Math.floor(raw);
    item.remainder = raw - item.floorSeats;  // fractional part
  });

  // 2) Sum floors
  const sumFloors = spaces.reduce((acc, item) => acc + item.floorSeats, 0);

  // 3) Determine how many seats are still needed to reach totalSeats
  let needed = totalSeats - sumFloors;

  // 4) Distribute the leftover seats
  if (needed > 0) {
    // We need more seats. Sort descending by remainder.
    spaces.sort((a, b) => b.remainder - a.remainder);

    // Give +1 seat to the top "needed" remainders
    for (let i = 0; i < spaces.length; i++) {
      if (i < needed) {
        spaces[i].finalSeats = spaces[i].floorSeats + 1;
      } else {
        spaces[i].finalSeats = spaces[i].floorSeats;
      }
    }
  } else if (needed < 0) {
    // We allocated too many (negative needed). Sort ascending by remainder.
    spaces.sort((a, b) => a.remainder - b.remainder);

    // Convert needed to positive for convenience
    needed = Math.abs(needed);

    // Take -1 seat away from the first "needed" in ascending order
    for (let i = 0; i < spaces.length; i++) {
      if (i < needed) {
        spaces[i].finalSeats = spaces[i].floorSeats - 1;
      } else {
        spaces[i].finalSeats = spaces[i].floorSeats;
      }
    }
  } else {
    // needed === 0, floors already match total
    spaces.forEach(item => {
      item.finalSeats = item.floorSeats;
    });
  }
}


const organizeSpaces = (spacesArray) => {
    const categoryMap = new Map();
  
    spacesArray.forEach((space) => {
      if (space.category !== 'Individual') {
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
      }
      
    });
  
    // Convert the map to an array of category objects
    return Array.from(categoryMap, ([categoryName, categoryData]) => ({
      categoryName,
      ...categoryData,
    }));
};

// module.exports.organizeSpaces = (spacesArray) => {
//   const categoryMap = new Map();

//   spacesArray.forEach((space) => {
//     if (space.category !== 'Individual') {
//       // Get or create the category object in the map
//       if (!categoryMap.has(space.category)) {
//         categoryMap.set(space.category, { noSubcategory: [], subcategories: {} });
//       }
//       const category = categoryMap.get(space.category);

//       // If there's no subcategory, add to the noSubcategory array
//       if (!space.subcategory) {
//         category.noSubcategory.push(space);
//       } else {
//         // Get or create the subcategory array in the category object
//         if (!category.subcategories[space.subcategory]) {
//           category.subcategories[space.subcategory] = [];
//         }
//         category.subcategories[space.subcategory].push(space);
//       }
//     }
//   });

//   // Convert the map to an array of category objects
//   return Array.from(categoryMap, ([categoryName, categoryData]) => ({
//     categoryName,
//     ...categoryData,
//   }));
// };



const getIndividualSeats = (dynamicHeadcount, percentAssigned, assignedPercentEnclosed, dsr, sharedPercentEnclosed) => {
    // Declare variables with initial values
    let assignedPopulation = 0;
    let sharingPopulation = 0;
    let assignedWorkstations = 0;
    let sharedWorkstations = 0;  // Initialize sharedWorkstations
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
          // console.log("Space using advanced allocation: ", space.name)

          const workpointCoverageIndex = scenario.workpoints.get(space.category).workpointCoverageIndex / 100;
          const efficiency = scenario.workpoints.get(space.category).efficiency / 100;
          const adjustedWorkpointCoverage = workpointCoverageIndex / efficiency;

          // console.log("Planning Population: ", planningPopulation)
          // console.log("Adjusted Workpoint Coverage: ", adjustedWorkpointCoverage)
          // console.log("Space Composition: ", space.composition)

          // console.log("Space using advanced allocation: ", space.name, " - Qty: ", Math.max(1, Math.round(planningPopulation * adjustedWorkpointCoverage * space.composition / space.seats / 100)))
        
          // Need to consider number of seats in setting

          space.qty.initialQty = Math.max(1, Math.round(planningPopulation * adjustedWorkpointCoverage * space.composition / space.seats / 100));
      } else {
          const allocation = currentAllocation(space); // Determine which allocation to use
          const allocationUnit = allocation.allocationUnit;   
          const allocationUnitValue = allocationUnits[allocationUnit];
          space.qty.initialQty = calcRounding(allocation.multiplier * allocationUnitValue, allocation.round) || 0;
      }
  } else {
      const allocation = currentAllocation(space); // Determine which allocation to use
      const allocationUnit = allocation.allocationUnit;   
      const allocationUnitValue = allocationUnits[allocationUnit];
      space.qty.initialQty = calcRounding(allocation.multiplier * allocationUnitValue, allocation.round) || 0;
      // console.log(space.name,":   ","Allocation: ",allocation,"Multiplier: ",allocation.multiplier,"   Allocation Unit Value: ", allocationUnitValue,"   Round: ", allocation.round)
  }
}

const calcCollabSpaces = (spaces, individualSeats, designAssumptions, allocationUnits, scenario) => {
    // console.log("********************")
    // console.log("Calc Collab Spaces")
    // console.log("Individual Seats: ", individualSeats)
    const { targetCollaborationRatio, percentEnclosedCollaboration, collaborationAllocation } = designAssumptions;
    const meetingRooms = spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Enclosed")
    const missingMeetingRoomComposition = meetingRooms.some(space => {
        const lacksComposition = space.composition <= 0;
        return lacksComposition;
    });
    let meetingRoomCount = 0;
    let meetingRoomSeats = 0;
    const openCollabs = spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Open")
    const missingOpenCollabComposition = openCollabs.some(space => {
        const lacksComposition = space.composition <= 0;
        return lacksComposition;
    });
    
    let openCollabCount = 0;
    let openCollabSeats = 0 ;
    let collaborationSpace = 0;
    let usable = 0;
    let net = 0;

    if (collaborationAllocation === "Target Collaboration Ratio") {
        console.log("Using Target Collaboration Ratio: ", targetCollaborationRatio)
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
        console.log("Using Standard Allocation")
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

    // console.log("Collab Seats: ", meetingRoomSeats + openCollabSeats)

    return {"collaborationSpace": collaborationSpace, "meetingRooms": {"qty": meetingRoomCount, "seats": meetingRoomSeats}, "openCollabs": {"qty": openCollabCount, "seats": openCollabSeats}, "net": net, "usable": usable};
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
  // console.log("Getting dynamic area: ", space.name)
  const hasMin = space.size.min > 0;
  const hasMax = space.size.max > 0;
  const allocationUnitValue = getAllocationUnitValueForVariableSize(space, allocationUnits); // Await the promise
  // console.log("Unit Value: ", allocationUnitValue)
  // console.log("Dynamic Space: ", space.name)
  // console.log(space.size.variableSize.multiplier)
  // console.log(allocationUnitValue)
  let area = Math.round(space.size.variableSize.multiplier * allocationUnitValue);
  // console.log("Initial Area: ", area)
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
    // console.log("Bigger than 100, smaller than 1000")
    area = Math.round(area / 10) * 10
    // console.log("Area after rounding: ", area)
  } else if (area > 25) {
    area = Math.round(area / 5) * 5
  }

  space.size.size = area;
  space.netArea = area * space.finalQty;
};

const getSize = (space, allocationUnits) => {
  if (space.size.fixed === false) {
    // console.log("VARIABLE SIZE SPACE")
    getDynamicArea(space, allocationUnits);
  } 
  return space.size.size;
}

const getAllocationUnitValueForVariableSize = (space, allocationUnits) => { 
  const allocationUnit = space.size.variableSize.allocationUnit
  // console.log("Allocation Unit: ", allocationUnit)

  return allocationUnits[allocationUnit]
};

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
        let individualSeats = assignedWorkstations + sharedWorkstations + assignedOffices + sharedOffices
        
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
                // individualSeats += qty NO LONGER NEEDED I DON'T THING... if on it will CRASH
                assignedWorkstationsObject.totalQty += qty
                assignedWorkstationsObject.spaces.push({ object: space, qty: qty })
            })

            officesWithAssignedComposition.forEach(space => {
                const composition = space.individualComposition.assignedComposition
                const qty = Math.round(composition / 100 * assignedSeats)
                // individualSeats += qty NO LONGER NEEDED I DON'T THING... if on it will CRASH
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
  // console.log("COMBO MOMBO")
  // console.log(comboMombo)

  const { workstations, offices, meetingRooms, openCollab } = comboMombo;

  scenario = await Scenario.findById(scenarioId)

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

module.exports = {
  solveForHeadcount,
  organizeSpaces,
  grabWorkstationsAndOffices,
  calculateProgram
  // Add other exported functions here
};