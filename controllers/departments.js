const { Department, Scenario } = require('../models/project');
const programFunctions = require("./programs");
const spaceFunctions = require("./spaces");
const calculator = require("./calculator");

module.exports.deleteDepartment = async (req, res, next) => {
  console.log("Hit delete department")
  const { projectId, scenarioId, departmentId } = req.params;
  await Department.findByIdAndDelete(departmentId);

  await calculator.calcProgramFromSeats(scenarioId);

  req.flash('success', 'Department deleted')
  res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount`);
}



module.exports.loadDepartments = async (req, res, next) => {
  const { scenarioId } = req.params;
  try {
      const scenario = await Scenario.findById(scenarioId).populate('departments');
      const { departments } = scenario;
      // console.log(departments);

      // If you need to pass the departments to the next middleware,
      // you can attach it to the request object.
      req.departments = departments;

      // Proceed to the next middleware
      next();
  } catch (error) {
      // Handle the error or pass it to the next error-handling middleware
      console.error(error);
      next(error);
  }
}



module.exports.fillIndividualWorkSeating = async (req, res, defaultSeating, department) => {
  const { dsr,
          percentAssigned,
          assignedPercentEnclosed,
          sharedPercentEnclosed,
          defaultWorkstation,
          defaultOffice
        } = defaultSeating;

  department.individualWorkSeating.dsr = dsr;
  department.individualWorkSeating.percentAssigned = percentAssigned;
  department.individualWorkSeating.assignedPercentEnclosed = assignedPercentEnclosed,
  department.individualWorkSeating.sharedPercentEnclosed = sharedPercentEnclosed,
  department.individualWorkSeating.defaultWorkstation = defaultWorkstation,
  department.individualWorkSeating.defaultOffice = defaultOffice
  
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

module.exports.newSetupDepartmentSeats = async (departments, scenario) => {
  const { dsr, percentAssigned, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;

  // let outputDepartments = []
  for (const department of departments) {
    // console.log("Department:")
    // console.log(department)
    if (department.individualWorkSeating.useDefault) {
      if (scenario.designAssumptions.individualAllocation === "Advanced") {
        department.individualWorkSeating.dsr = dsr;
        department.individualWorkSeating.percentAssigned = percentAssigned;
      
        // Grab any spaces that have assigned or shared composition
        const workstationsWithComposition = scenario.spaces.filter(
          s => s.subcategory === 'Workstation' && (
            s.individualComposition.assignedComposition > 0 ||
            s.individualComposition.sharedComposition > 0
          )
        );
        const officesWithComposition = scenario.spaces.filter(
          s => s.subcategory === 'Office' && (
            s.individualComposition.assignedComposition > 0 ||
            s.individualComposition.sharedComposition > 0
          )
        );
      
        // 1) Compute assigned + sharing populations
        const assignedPopulation = Math.ceil(
          department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100
        );
        const sharingPopulation = department.planningHeadcount - assignedPopulation;
      
        // 2) Compute seat counts
        const assignedSeats = assignedPopulation;
        const sharedSeats = Math.round(sharingPopulation / dsr);
      
        // Reset seat counters
        department.seats.offices.assigned = 0;
        department.seats.offices.shared = 0;
        department.seats.offices.total = 0;
      
        department.seats.workstations.assigned = 0;
        department.seats.workstations.shared = 0;
        department.seats.workstations.total = 0;
      
        department.individualWorkSeating.workstations = [];
        department.individualWorkSeating.offices = [];
      
        let assignedPercentEnclosed = 0;
        let sharedPercentEnclosed   = 0;
      
        // -------------------------------------------
        // Build arrays for assigned seats
        // -------------------------------------------
        const assignedSpacesArray = [];
      
        // Workstations for assigned seats
        workstationsWithComposition.forEach(space => {
          // We only look at assignedComposition here
          if (space.individualComposition.assignedComposition > 0) {
            assignedSpacesArray.push({
                space,
                subcategory: 'Workstation',
                composition: space.individualComposition.assignedComposition / 100
              });
          }
        });
      
        // Offices for assigned seats
        officesWithComposition.forEach(space => {
            if (space.individualComposition.assignedComposition > 0) {
                assignedSpacesArray.push({
                    space,
                    subcategory: 'Office',
                    composition: space.individualComposition.assignedComposition / 100
                });
            }
        });
      
        // Distribute assigned seats exactly
        distributeSeats(assignedSpacesArray, assignedSeats);
      
        // -------------------------------------------
        // Build arrays for shared seats
        // -------------------------------------------
        const sharedSpacesArray = [];
      
        // Workstations for shared seats
        workstationsWithComposition.forEach(space => {
            if (space.individualComposition.sharedComposition > 0) {
                sharedSpacesArray.push({
                    space,
                    subcategory: 'Workstation',
                    composition: space.individualComposition.sharedComposition / 100
                  });
            }
        });
      
        // Offices for shared seats
        officesWithComposition.forEach(space => {
            if (space.individualComposition.sharedComposition > 0) {
                sharedSpacesArray.push({
                    space,
                    subcategory: 'Office',
                    composition: space.individualComposition.sharedComposition / 100
                });
            }
        });
      
        // Distribute shared seats exactly
        distributeSeats(sharedSpacesArray, sharedSeats);
      
        // -------------------------------------------
        // Final pass: accumulate seat counts + track composition + store for UI
        // -------------------------------------------
        //  A) Assigned seats
        assignedSpacesArray.forEach(item => {
          const { space, subcategory, finalSeats } = item;
          if (subcategory === 'Workstation') {
            // Sum up
            department.seats.workstations.assigned += finalSeats;
            department.seats.workstations.total += finalSeats;
      
            // Keep track for UI
            department.individualWorkSeating.workstations.push({
              object: space,
              assignedQty: finalSeats,
              sharedQty: 0,           // We'll fill shared in the other array pass
              totalQty: finalSeats
            });
          } else { // Office
            department.seats.offices.assigned += finalSeats;
            department.seats.offices.total += finalSeats;
      
            assignedPercentEnclosed += space.individualComposition.assignedComposition;
      
            department.individualWorkSeating.offices.push({
              object: space,
              assignedQty: finalSeats,
              sharedQty: 0,
              totalQty: finalSeats
            });
          }
        });
      
        //  B) Shared seats
        sharedSpacesArray.forEach(item => {
          const { space, subcategory, finalSeats } = item;
      
          if (subcategory === 'Workstation') {
            department.seats.workstations.shared += finalSeats;
            department.seats.workstations.total += finalSeats;
      
            // Find matching entry in department.individualWorkSeating.workstations
            // so we can update sharedQty and totalQty. (We assume unique space IDs.)
            const found = department.individualWorkSeating.workstations
              .find(w => w.object === space);
            if (found) {
              found.sharedQty = finalSeats;
              found.totalQty += finalSeats;
            } else {
              // If not found, push a new entry
              department.individualWorkSeating.workstations.push({
                object: space,
                assignedQty: 0,
                sharedQty: finalSeats,
                totalQty: finalSeats
              });
            }
      
            // Check highest composition for workstation too (optional)
            // (We already did it above, but if you want it for shared as well, you can do so.)
          } else {
            department.seats.offices.shared += finalSeats;
            department.seats.offices.total += finalSeats;
      
            const found = department.individualWorkSeating.offices
              .find(o => o.object === space);
            if (found) {
              found.sharedQty = finalSeats;
              found.totalQty += finalSeats;
            } else {
              department.individualWorkSeating.offices.push({
                object: space,
                assignedQty: 0,
                sharedQty: finalSeats,
                totalQty: finalSeats
              });
            }
      
            sharedPercentEnclosed += space.individualComposition.sharedComposition;
          }
        });
      
        // // Store the "highest composition" or "default" space references
        // let highestWorkstationComposition = { object: defaultWorkstation, totalComposition: 0 };
        // let highestOfficeComposition      = { object: defaultOffice,      totalComposition: 0 };

        // // Just loop over *all* relevant workstation spaces:
        // workstationsWithComposition.forEach(space => {
        // const totalComp = space.individualComposition.assignedComposition
        //                     + space.individualComposition.sharedComposition;
        // if (totalComp > highestWorkstationComposition.totalComposition) {
        //     highestWorkstationComposition = { object: space, totalComposition: totalComp };
        // }
        // });

        // // And similarly for offices:
        // officesWithComposition.forEach(space => {
        // const totalComp = space.individualComposition.assignedComposition
        //                     + space.individualComposition.sharedComposition;
        // if (totalComp > highestOfficeComposition.totalComposition) {
        //     highestOfficeComposition = { object: space, totalComposition: totalComp };
        // }
        // });

        // department.individualWorkSeating.defaultWorkstation = highestWorkstationComposition.object;
        // department.individualWorkSeating.defaultOffice      = highestOfficeComposition.object;

      
        // Optionally store the enclosed composition sums
        department.individualWorkSeating.assignedPercentEnclosed = assignedPercentEnclosed;
        department.individualWorkSeating.sharedPercentEnclosed   = sharedPercentEnclosed;
    
      } else {
        department.individualWorkSeating.dsr = dsr;
        department.individualWorkSeating.percentAssigned = percentAssigned;
        department.individualWorkSeating.assignedPercentEnclosed = assignedPercentEnclosed;
        department.individualWorkSeating.sharedPercentEnclosed = sharedPercentEnclosed;
        department.individualWorkSeating.defaultWorkstation = defaultWorkstation;
        department.individualWorkSeating.defaultOffice = defaultOffice;

        const sharingPopulation = department.planningHeadcount - Math.ceil(department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100);
        const assignedPopulation = department.planningHeadcount - sharingPopulation;

        const assignedOffices = Math.round(assignedPopulation * (assignedPercentEnclosed / 100));
        const assignedWorkstations = assignedPopulation - assignedOffices;

        department.seats.offices.assigned = assignedOffices;
        department.seats.workstations.assigned = assignedWorkstations;

        const remainingHeadcountForSharing = department.planningHeadcount - assignedOffices - assignedWorkstations;
        const sharedSeats = Math.round(remainingHeadcountForSharing / dsr);
        const sharedWorkstations = Math.round(sharedSeats * (1 - sharedPercentEnclosed / 100));
        let sharedOffices = Math.round(sharedSeats * (sharedPercentEnclosed / 100));
        const checkNumSharedSeats = sharedWorkstations + sharedOffices;
        if (checkNumSharedSeats > (remainingHeadcountForSharing / dsr)) {
          sharedOffices = Math.floor(sharedOffices);
        } else {
          sharedOffices = Math.round(sharedOffices);
        }

        department.seats.workstations.shared = sharedWorkstations;
        department.seats.offices.shared = sharedOffices;

        department.seats.workstations.total = assignedWorkstations + sharedWorkstations;  
        department.seats.offices.total = assignedOffices + sharedOffices;
      }

      // Save each department after modifications are complete
      await department.save();
    } else {
      console.log(department.name, " doesn't use useDefault");
    }
    // outputDepartments.push(department)
  }
  
  scenario.markModified("departments");
  // return outputDepartments;
}

module.exports.setupDepartmentSeats = async (departments, scenario) => {
  const { dsr, percentAssigned, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;

  // let outputDepartments = []
  for (const department of departments) {
    // console.log("Department:")
    // console.log(department)
    if (department.individualWorkSeating.useDefault) {
      if (scenario.designAssumptions.individualAllocation === "Advanced") {
        // Store these in the object just in case
        // department.individualWorkSeating.defaultWorkstation = defaultWorkstation;
        // department.individualWorkSeating.defaultOffice = defaultOffice;
    
        department.individualWorkSeating.dsr = dsr;
        department.individualWorkSeating.percentAssigned = percentAssigned;
    
        const workstationsWithComposition = scenario.spaces.filter(s => s.subcategory === 'Workstation' && (s.individualComposition.assignedComposition > 0 || s.individualComposition.sharedComposition > 0));
        const officesWithComposition = scenario.spaces.filter(s => s.subcategory === 'Office' && (s.individualComposition.assignedComposition > 0 || s.individualComposition.sharedComposition > 0));
    
        const assignedPopulation = Math.ceil(department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100);
        const sharingPopulation = department.planningHeadcount - assignedPopulation;
    
        // console.log("Sharing Population: ", sharingPopulation)
        // console.log("Assigned Population: ", assignedPopulation)
    
        const assignedSeats = assignedPopulation;
        const sharedSeats = Math.round(sharingPopulation / dsr);
    
        // console.log("Shared Seats: ", sharedSeats)
    
        department.seats.offices.assigned = 0;
        department.seats.workstations.assigned = 0;
    
        department.seats.workstations.shared = 0;
        department.seats.offices.shared = 0;
    
        department.seats.workstations.total = 0;  
        department.seats.offices.total = 0;
    
        department.individualWorkSeating.workstations = [];
        department.individualWorkSeating.offices = [];
    
        let highestWorkstationComposition = { object: defaultWorkstation, totalComposition: 0 };
        let highestOfficeComposition = { object: defaultOffice, totalComposition: 0 };
    
        let assignedPercentEnclosed = 0;
        let sharedPercentEnclosed = 0;
    
        workstationsWithComposition.forEach(space => {
            console.log("Workstation: ", space.fullName)
            const assignedQty = Math.round(assignedSeats * space.individualComposition.assignedComposition / 100);
            const sharedQty = Math.round(sharedSeats * space.individualComposition.sharedComposition / 100);
    
            console.log("Assigned Qty: ", assignedQty)
            console.log("Shared Qty: ", sharedQty)
            
            department.seats.workstations.assigned += assignedQty;
            department.seats.workstations.shared += sharedQty;
            department.seats.workstations.total += (assignedQty + sharedQty);  
            
            const totalComposition = space.individualComposition.assignedComposition + space.individualComposition.sharedComposition;
            console.log("Total Composition: ", totalComposition)
            if (totalComposition > highestWorkstationComposition.totalComposition) {
                highestWorkstationComposition = { object: space, totalComposition: totalComposition };
            }
    
            department.individualWorkSeating.workstations.push({ object: space, assignedQty: assignedQty, sharedQty: sharedQty, totalQty: assignedQty + sharedQty });
        });

        // console.log("Highest workstation: ",highestWorkstationComposition)
    
        officesWithComposition.forEach(space => {
            const assignedQty = Math.round(assignedSeats * space.individualComposition.assignedComposition / 100);
            const sharedQty = Math.round(sharedSeats * space.individualComposition.sharedComposition / 100);
    
            department.seats.offices.assigned += assignedQty;
            department.seats.offices.shared += sharedQty;
            department.seats.offices.total += (assignedQty + sharedQty);
    
            const totalComposition = space.individualComposition.assignedComposition + space.individualComposition.sharedComposition;
            if (totalComposition > highestOfficeComposition.totalComposition) {
                highestOfficeComposition = { object: space, totalComposition: totalComposition };
            }
    
            assignedPercentEnclosed += space.individualComposition.assignedComposition;
            sharedPercentEnclosed += space.individualComposition.sharedComposition;
    
            department.individualWorkSeating.offices.push({ object: space, assignedQty: assignedQty, sharedQty: sharedQty, totalQty: assignedQty + sharedQty });
        });
    
        department.individualWorkSeating.defaultWorkstation = highestWorkstationComposition.object;
        department.individualWorkSeating.defaultOffice = highestOfficeComposition.object;
        
        department.individualWorkSeating.assignedPercentEnclosed = assignedPercentEnclosed;
        department.individualWorkSeating.sharedPercentEnclosed = sharedPercentEnclosed;
    
      } else {
        department.individualWorkSeating.dsr = dsr;
        department.individualWorkSeating.percentAssigned = percentAssigned;
        department.individualWorkSeating.assignedPercentEnclosed = assignedPercentEnclosed;
        department.individualWorkSeating.sharedPercentEnclosed = sharedPercentEnclosed;
        department.individualWorkSeating.defaultWorkstation = defaultWorkstation;
        department.individualWorkSeating.defaultOffice = defaultOffice;

        const assignedPopulation = Math.ceil(department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100);
        const sharingPopulation = department.planningHeadcount - assignedPopulation;

        // const sharingPopulation = department.planningHeadcount - Math.ceil(department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100);
        // const assignedPopulation = department.planningHeadcount - sharingPopulation;

        const assignedOffices = Math.ceil(assignedPopulation * (assignedPercentEnclosed / 100));
        const assignedWorkstations = assignedPopulation - assignedOffices;

        department.seats.offices.assigned = assignedOffices;
        department.seats.workstations.assigned = assignedWorkstations;

        // const remainingHeadcountForSharing = department.planningHeadcount - assignedOffices - assignedWorkstations;
        const sharedSeats = Math.round(sharingPopulation / dsr);

        const sharedOffices = Math.ceil(sharedSeats * sharedPercentEnclosed / 100)
        const sharedWorkstations = sharedSeats - sharedOffices;

        // const sharedWorkstations = Math.round(sharedSeats * (1 - sharedPercentEnclosed / 100));
        // let sharedOffices = Math.round(sharedSeats * (sharedPercentEnclosed / 100));
        // const checkNumSharedSeats = sharedWorkstations + sharedOffices;
        // if (checkNumSharedSeats > (remainingHeadcountForSharing / dsr)) {
        //   sharedOffices = Math.floor(sharedOffices);
        // } else {
        //   sharedOffices = Math.round(sharedOffices);
        // }

        department.seats.workstations.shared = sharedWorkstations;
        department.seats.offices.shared = sharedOffices;

        department.seats.workstations.total = assignedWorkstations + sharedWorkstations;  
        department.seats.offices.total = assignedOffices + sharedOffices;
      }

      // Save each department after modifications are complete
      await department.save();
    } else {
      console.log(department.name, " doesn't use useDefault");
    }
    // outputDepartments.push(department)
  }
  
  scenario.markModified("departments");
  // return outputDepartments;
}



// module.exports.setupDepartmentSeats = async (departments, scenario) => {
//   const { dsr, percentAssigned, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating

//   departments.forEach(department => {
//     if (department.individualWorkSeating.useDefault && department.individualWorkSeating.useDefault === true) {
//       if (scenario.designAssumptions.individualAllocation === "Advanced") {
//         const workstationsWithComposition = scenario.spaces.filter(s => s.subcategory === 'Workstation' && (s.individualComposition.assignedComposition > 0 || s.individualComposition.sharedComposition > 0))
//         const officesWithComposition = scenario.spaces.filter(s => s.subcategory === 'Office' && (s.individualComposition.assignedComposition > 0 || s.individualComposition.sharedComposition > 0))

//         // Set Department Seats
//         const sharingPopulation = department.planningHeadcount - Math.ceil(department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100);
//         const assignedPopulation = department.planningHeadcount - sharingPopulation;

//         department.individualWorkSeating.dsr = dsr;
//         department.individualWorkSeating.percentAssigned = percentAssigned;

//         const assignedSeats = assignedPopulation;
//         const sharedSeats = Math.floor(sharingPopulation / dsr);

//         department.seats.offices.assigned = 0;
//         department.seats.workstations.assigned = 0;

//         department.seats.workstations.shared = 0;
//         department.seats.offices.shared = 0;

//         department.seats.workstations.total = 0;  
//         department.seats.offices.total = 0;

//         department.individualWorkSeating.workstations = []
//         department.individualWorkSeating.offices = []

//         workstationsWithComposition.forEach(space => {
//           const assignedQty = Math.round(assignedSeats * space.individualComposition.assignedComposition / 100)
//           const sharedQty = Math.round(sharedSeats * space.individualComposition.sharedComposition / 100)
          
//           department.seats.workstations.assigned += assignedQty;
//           department.seats.workstations.shared += sharedQty;
//           department.seats.workstations.total += (assignedQty + sharedQty);  
          
//           department.individualWorkSeating.workstations.push({ object: space, assignedQty: assignedQty, sharedQty: sharedQty, totalQty: assignedQty + sharedQty })
//         })

//         officesWithComposition.forEach(space => {
//           const assignedQty = Math.round(assignedSeats * space.individualComposition.assignedComposition / 100)
//           const sharedQty = Math.round(sharedSeats * space.individualComposition.sharedComposition / 100)

//           department.seats.offices.assigned += assignedQty;
//           department.seats.offices.shared += sharedQty;
//           department.seats.offices.total += (assignedQty + sharedQty);

//           department.individualWorkSeating.offices.push({ object: space, assignedQty: assignedQty, sharedQty: sharedQty, totalQty: assignedQty + sharedQty })
//         })

//         department.save();
//       } else {
//         department.individualWorkSeating.dsr = dsr;
//         department.individualWorkSeating.percentAssigned = percentAssigned;
//         department.individualWorkSeating.assignedPercentEnclosed = assignedPercentEnclosed;
//         department.individualWorkSeating.sharedPercentEnclosed = sharedPercentEnclosed;
//         department.individualWorkSeating.defaultWorkstation = defaultWorkstation;
//         department.individualWorkSeating.defaultOffice = defaultOffice;

//         // Set Department Seats
//         const sharingPopulation = department.planningHeadcount - Math.ceil(department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100);
//         const assignedPopulation = department.planningHeadcount - sharingPopulation;

//         const assignedOffices = Math.round(assignedPopulation * (assignedPercentEnclosed / 100));
//         const assignedWorkstations = assignedPopulation - assignedOffices;

//         department.seats.offices.assigned = assignedOffices
//         department.seats.workstations.assigned = assignedWorkstations

//         const remainingHeadcountForSharing = department.planningHeadcount - assignedOffices - assignedWorkstations;
//         const sharedSeats = Math.round(remainingHeadcountForSharing / dsr);
//         const sharedWorkstations = Math.round(sharedSeats * (1 - sharedPercentEnclosed / 100));
//         let sharedOffices = Math.round(sharedSeats * (sharedPercentEnclosed / 100));
//         const checkNumSharedSeats = sharedWorkstations + sharedOffices;
//         if (checkNumSharedSeats > (remainingHeadcountForSharing / dsr)) {
//           sharedOffices = Math.floor(sharedOffices);
//         } else {
//           sharedOffices = Math.round(sharedOffices);
//         }

//         department.seats.workstations.shared = sharedWorkstations;
//         department.seats.offices.shared = sharedOffices;

//         department.seats.workstations.total = assignedWorkstations + sharedWorkstations;  
//         department.seats.offices.total = assignedOffices + sharedOffices;

//         department.save();
//       }
//     } else {
//       // Fill in here the logic to get the workstation and office stuff manually
//       console.log(department.name, " doesn't use useDefault");
//     }
//   })
// }

    
    // const tableBody = document.querySelector("#teamTable tbody");
    // // let planningPop = 0;
    // for (const department of departments) {
    //   department.planningHeadcount = calcGrowth(department);
    //   department.plusMinus = calcPlusMinus(department);
    //   // planningPop = planningPop + department.planningHeadcount;
    //   const newRow = document.createElement("tr");

    //   newRow.innerHTML = `
    //           <td>${department.name}</td>
    //           <td>${department.role}</td>
    //           <td>${department.currentHeadcount}</td>
    //           <td>${department.planningHeadcount}</td>
    //           <td>${department.plusMinus}</td>
    //           <td><form
    //                 action="/user/projects/${projectId}/scenarios/${scenarioId}/departments/${department._id}?_method=DELETE"
    //                 method="POST">
    //                 <button class="btn btn-sm btn-danger">Delete</button>
    //               </form>
    //           </td>
    //       `;
    //   tableBody.appendChild(newRow);
    // }
    // try {
    //   await axios.put(
    //     `/user/projects/${projectId}/scenarios/${scenarioId}/updatePlanningPopulation`
    //   );
    //   console.log("Planning population updated successfully");
    // } catch (error) {
    //   console.error(
    //     "Error updating planning population",
    //     error.response ? error.response.data : error.message
    //   );
    // }
  

  