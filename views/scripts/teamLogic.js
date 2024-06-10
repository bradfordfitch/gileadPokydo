
// const projectId = "<%= projectId %>";
// const timeHorizon = "<%= timeHorizon %>";
// let planningPopulation = "<%= planningPopulation %>";

// console.log('Planning Population (Apparently...)', planningPopulation)

// async function loadDepartments() {
//   const response = await fetch(`/api/departments/${scenarioId}`);
//   const departments = await response.json();
//   const tableBody = document.querySelector("#teamTable tbody");
  
// //   for (const department of departments) {
// //     const newRow = document.createElement("tr");
// //     newRow.innerHTML = `
// //       <td>${department.name}</td>
// //       <td>${department.role}</td>
// //       <td>${department.currentHeadcount}</td>
// //       <td>${department.planningHeadcount}</td>
// //       <td>${department.plusMinus}</td>
// //       <td>
// //         <form action="/user/projects/${projectId}/scenarios/${scenarioId}/departments/${department._id}?_method=DELETE" method="POST">
// //           <button class="btn btn-sm btn-danger">Delete</button>
// //         </form>
// //       </td>
// //     `;
// //     tableBody.appendChild(newRow);
// //   }
// }

function updatePlanningPopulationHeader() {
  const planningPopulationHeader = document.getElementById("planningPopulationHeader");
  planningPopulationHeader.textContent = `Planning Population: ${planningPopulation}`;
}

document.addEventListener("DOMContentLoaded", function () {
  loadDepartments();
  updatePlanningPopulationHeader();
});

function updateGrowthRateUnit() {
  const growthType = document.getElementById("growthType").value;
  const unitElement = document.getElementById("growthRateUnit");
  unitElement.textContent = growthType === "Manual" ? "ppl" : "%";
}

document.addEventListener('DOMContentLoaded', function() {
    const clearButton = document.querySelector('.btn-outline-danger');
    const form = document.getElementById('scenarioForm');
  
    clearButton.addEventListener('click', function() {
      form.reset();
    });
  });
  

/////////////////////////////////////////////////////////////////////////////

// const calcGrowth = (department) => {
//     try {
//       const { growth, currentHeadcount } = department;
//       const { typeOfGrowth, growthRate } = growth;
//       const rate = growthRate / 100;
//       if (typeOfGrowth === "No Growth") {
//         return currentHeadcount;
//       } else if (typeOfGrowth === "Manual") {
//         return currentHeadcount + growthRate;
//       } else if (typeOfGrowth === "Straight-Line") {
//         return Math.round(currentHeadcount * rate) * timeHorizon + currentHeadcount;
//       } else if (typeOfGrowth === "Compounding") {
//         return Math.round(currentHeadcount * Math.pow(1 + rate, timeHorizon));
//       }
//     } catch (error) {
//       console.error('Error calculating growth:', error, 'Department:', department);
//       return 0; // or some other default/fallback value
//     }
//   };
  
// const calcPlusMinus = (department) => {
// try {
//     return calcGrowth(department) - department.currentHeadcount;
// } catch (error) {
//     console.error('Error calculating plus/minus:', error, 'Department:', department);
//     return 0; // or some other default/fallback value
// }
// };
  

// document.addEventListener('DOMContentLoaded', function() {
//     const form = document.getElementById('scenarioForm');
//     const clearButton = document.querySelector(".btn-outline-danger");
//     const tableBody = document.querySelector("#teamTable tbody");

//     form.addEventListener('submit', async function(event) {
//         console.log("Form submission event detected");
//         event.preventDefault();

//         try {
//             const formData = new FormData(form);
//             const actionUrl = form.getAttribute('action');

//             // const response = await axios.post(actionUrl, formData);
//             // console.log(response.data);
//             form.reset(); // Reset the form after successful submission
//             const department = response.data.department;
//             console.log(department.name)
//             console.log(department.role)
//             console.log(department.currentHeadcount)
//             console.log(department.planningHeadcount)
//             console.log(department.plusMinus)
//             // department.planningHeadcount = calcGrowth(department);
//             // department.plusMinus = calcPlusMinus(department);

//             // Add the new department to the table
//             const newRow = document.createElement("tr");
//             newRow.innerHTML = `
//                 <td>${department.name}</td>
//                 <td>${department.role}</td>
//                 <td>${department.currentHeadcount}</td>
//                 <td>${department.planningHeadcount}</td>
//                 <td>${department.plusMinus}</td>
//             `;
//             tableBody.appendChild(newRow);

//             // You can call the loadDepartments function here if you need to update the planning population
//             // await loadDepartments();
        
//         } catch (error) {
//             console.error('Error submitting the form:', error);
//         }
//         try {
//             await axios.put(
//               `/user/projects/${projectId}/scenarios/${scenarioId}/updatePlanningPopulation`
//             );
//             console.log("Planning population updated successfully");
//           } catch (error) {
//             console.error(
//               "Error updating planning population",
//               error.response ? error.response.data : error.message
//             );
//           }
//     });

//     clearButton.addEventListener('click', function() {
//         form.reset();
//     });
// });














    // function addRowToTable(department) {
    //     const newRow = document.createElement("tr");
    //     newRow.innerHTML = `
    //         <td>${department.name}</td>
    //         <td>${department.role}</td>
    //         <td>${department.currentHeadcount}</td>
    //         <td>Future HC placeholder</td>
    //         <td>+/- placeholder</td>
    //     `;
    //     tableBody.appendChild(newRow);
    // }

    // // Fetch existing departments and add them to the table
    // function loadExistingDepartments() {
    //     const url = `api/user/projects/${projectId}/scenarios/${scenarioId}/headcount`; // Update with the correct URL
    //     console.log('url to load departments: ', url)
        
    //     axios.get(url)
    //     .then(response => {
    //         console.log(response)
    //         const departments = response.data.departments;
    //         departments.forEach(department => {
    //             addRowToTable(department);
    //         });
    //     })
    //     .catch(error => {
    //         console.error('Error fetching existing departments:', error);
    //     });
    // }

    // // Load existing departments when the page loads
    // loadExistingDepartments();