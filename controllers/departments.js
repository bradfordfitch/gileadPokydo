const { Department, Scenario } = require('../models/project');
const programFunctions = require("./programs");
const spaceFunctions = require("./spaces")

module.exports.deleteDepartment = async (req, res, next) => {
    const { projectId, scenarioId, departmentId } = req.params;
    await Department.findByIdAndDelete(departmentId);

    let scenario = await Scenario.findById(scenarioId).populate("departments");

    scenario.summaryStats.workstations.assigned = 0;
    scenario.summaryStats.workstations.shared = 0;
    scenario.summaryStats.workstations.all = 0;

    scenario.summaryStats.offices.assigned = 0;
    scenario.summaryStats.offices.shared = 0;
    scenario.summaryStats.offices.all = 0;

    scenario.currentPopulation = 0
    scenario.planningPopulation = 0

    scenario.departments.forEach(department => {
      scenario.summaryStats.workstations.assigned += department.seats.workstations.assigned;
      scenario.summaryStats.workstations.shared += department.seats.workstations.shared;
      scenario.summaryStats.workstations.all += department.seats.workstations.assigned + department.seats.workstations.shared;

      scenario.summaryStats.offices.assigned += department.seats.offices.assigned;
      scenario.summaryStats.offices.shared += department.seats.offices.shared;
      scenario.summaryStats.offices.all += department.seats.offices.assigned + department.seats.offices.shared;

      scenario.currentPopulation += department.currentHeadcount
      scenario.planningPopulation += department.planningHeadcount
    })

    await scenario.save();

    scenario = await Scenario.findById(scenario).populate('departments');

    const { spaces } = scenario;   
      
    // Get Initial Quantities
    await spaceFunctions.getInitialQty(spaces, scenario);

    const spacesWithQty = spaces.filter((space) => {
      return space.finalQty > 0 ;
    });

    spaces.forEach((space) => {
        if (space.size.fixed === false) {
          programFunctions.getDynamicAreaClone(space, scenario)
        } 
    })

    // Calc Areas
    const comboMombo = await programFunctions.calcAreas(
      spacesWithQty,
      scenario,
      scenario.departments
    );

    const { individualQty, collaboration } =
        comboMombo;

    scenario.summaryStats.workstations.assigned = individualQty.workstation.assigned;
    scenario.summaryStats.workstations.shared = individualQty.workstation.shared;
    scenario.summaryStats.workstations.all = individualQty.workstation.all;

    scenario.summaryStats.offices.assigned = individualQty.office.assigned;
    scenario.summaryStats.offices.shared = individualQty.office.shared;
    scenario.summaryStats.offices.all = individualQty.office.all;

    scenario.summaryStats.meetingRooms.settings = collaboration.meetingRooms.qty
    scenario.summaryStats.meetingRooms.seats = collaboration.meetingRooms.seats

    scenario.summaryStats.openCollabs.settings = collaboration.openCollab.qty
    scenario.summaryStats.openCollabs.seats = collaboration.openCollab.seats

    // Use the setupDepartmentSeats controller function
    await scenario.save();
    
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

module.exports.setupDepartmentSeats = async (departments, scenario) => {
  const { dsr, percentAssigned, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;

  let outputDepartments = []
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
    
        const sharingPopulation = department.planningHeadcount - Math.ceil(department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100);
        const assignedPopulation = department.planningHeadcount - sharingPopulation;
    
        console.log("Sharing Population: ", sharingPopulation)
        console.log("Assigned Population: ", assignedPopulation)
    
        const assignedSeats = assignedPopulation;
        const sharedSeats = Math.floor(sharingPopulation / dsr);
    
        console.log("Shared Seats: ", sharedSeats)
    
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
    
            // console.log("Assigned Qty: ", assignedQty)
            // console.log("Shared Qty: ", sharedQty)
            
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

        console.log("Highest workstation: ",highestWorkstationComposition)
    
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
    outputDepartments.push(department)
  }

  return outputDepartments;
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
  

  