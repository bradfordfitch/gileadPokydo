const scenarioId = document.getElementById("data").getAttribute("scenario-id");
const flow = document.getElementById("data").getAttribute("flow");

const loginModal = document.getElementById("loginModal");
const myLoginModal = new bootstrap.Modal(loginModal);

const passwordMessage = document.getElementById("passwordMessage");

console.log("Guest Program Script Page")

document.addEventListener("DOMContentLoaded", () => {
    myLoginModal.show();
});

document.addEventListener("DOMContentLoaded", () => {
    const loginButton = document.getElementById("loginButton");
    const passwordInput = document.getElementById("password");
  
    loginButton.addEventListener("click", async () => {
        const password = passwordInput.value;

        console.log("Trying to login")
  
        try {
            const response = await fetch(`/api/scenarios/${scenarioId}/guestProgramLogin`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ password })
            });
  
            if (response.ok) {
                const result = await response.json();
                showAlert('Login Successful. Fetching space program...', 'primary', true);
                myLoginModal.hide();
                localStorage.setItem('token', result.token); // Store the token
                await getProgram(scenarioId); // Fetch and display the program
                showAlert("Space program successfully retrieved.", "success");
            } else {
                passwordMessage.innerHTML = "Incorrect Password";
                passwordMessage.classList.remove('d-none');
                setTimeout(function() {
                    passwordMessage.classList.add('d-none');
                }, 5000);
            }
        } catch (error) {
            console.error('Error:', error);
            showAlert('An error occurred while attempting to log in.', 'danger');
        }
    });
});

const getProgram = async (scenarioId) => {
    const token = localStorage.getItem('token');

    try {
        const response = await fetch(`/api/scenarios/${scenarioId}/retrieveGuestProgram`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.ok) {
            const data = await response.json();
            console.log("Data: ", data)
            displayProgramData(data);
        } else {
            showAlert('Failed to fetch program data', 'danger');
        }
    } catch (error) {
        console.error('Error:', error);
        showAlert('An error occurred while fetching the program data.', 'danger');
    }
};

const displayProgramData = (data) => {
    console.log("Hit display program")
    document.getElementById("program").classList.remove("d-none")

    const { unitOfMeasurement, name, numFloors} = data;

    document.getElementById("name").innerText = name
    document.getElementById("numFloors").innerText = `${numFloors} ${numFloors > 1 ? 'floors' : 'floor'}` 
    
    const totalArea = data.totalArea;

    displayShortUnitOfMeasurement(unitOfMeasurement)

    displayTotals(totalArea, data.categoryTotals, unitOfMeasurement, data.categoryColors)
    letThereBeColor(data.categoryColors)

    createSpaceProgram(data.programHelper, data.kpis.designFactors.openCirculation, data.kpis.designFactors.enclosedCirculation, data.kpis.designFactors.lossFactor, unitOfMeasurement, data.workstations, data.offices)

    populateKpis(data.kpis)

    if (flow === "Headcount") {
        document.getElementById("departmentBreakdownNav").classList.remove("d-none")
        const departmentBreakdown = document.getElementById('departmentBreakdown');
        departmentBreakdown.appendChild(createDepartmentSummaryTable(data.departmentsData));
    }

    if (data.scenarioHasAttributes === true) {
        createAttributeCards(data.attributes);
    }
};

const displayShortUnitOfMeasurement = (unitOfMeasurement) => {
    if (unitOfMeasurement === "Square Feet") {
        document.querySelectorAll(".shortRentableUnitOfMeasurement").forEach(span => {
            span.innerText = "RSF"
        })
        document.querySelectorAll(".shortUsableUnitOfMeasurement").forEach(span => {
            span.innerText = "USF"
        })
        document.querySelectorAll(".shortNetUnitOfMeasurement").forEach(span => {
            span.innerText = "NSF"
        })
    } else {
        document.querySelectorAll(".shortRentableUnitOfMeasurement").forEach(span => {
            span.innerText = "RSqM"
        })
        document.querySelectorAll(".shortUsableUnitOfMeasurement").forEach(span => {
            span.innerText = "USqM"
        })
        document.querySelectorAll(".shortNetUnitOfMeasurement").forEach(span => {
            span.innerText = "NSqM"
        })
    }
}

const populateKpis = (kpis) => {
    // Efficiency
    document.getElementById('planningPopulation').innerText = kpis.efficiency.population;
    document.getElementById('individualSeats').innerText = kpis.efficiency.individualSeats;
    document.getElementById('sharingRatioEntirePopulation').innerText = `${kpis.efficiency.sharingRatioEntirePopulation.toFixed(2)} : 1.00`;
    document.getElementById('rsfPerEmployee').innerText = kpis.efficiency.rsfPerEmployee;
    document.getElementById('rsfPerSeat').innerText = kpis.efficiency.rsfPerSeat;
    document.getElementById('sharingRatioSharingPop').innerText = `${kpis.efficiency.sharingRatioSharingPopulation.toFixed(2)} : 1.00`;
  
    // Individual Seats
    document.getElementById('assignedWorkstations').innerText = kpis.individualSeats.assignedWorkstations;
    document.getElementById('assignedOffices').innerText = kpis.individualSeats.assignedOffices;
    document.getElementById('assignedSeats').innerText = kpis.individualSeats.assignedSeats;
    document.getElementById('sharedWorkstations').innerText = kpis.individualSeats.sharedWorkstations;
    document.getElementById('sharedOffices').innerText = kpis.individualSeats.sharedOffices;
    document.getElementById('sharedSeats').innerText = kpis.individualSeats.sharedSeats;
  
    // Collaboration Seats
    document.getElementById('meetingRooms').innerText = kpis.collaborationSeats.meetingRooms;
    document.getElementById('meetingRoomSeats').innerText = kpis.collaborationSeats.meetingRoomSeats;
    document.getElementById('collaborationRatioMeetingRooms').innerText = `${kpis.collaborationSeats.collaborationRatioEnclosed.toFixed(2)} : 1.00`;
    document.getElementById('openSettings').innerText = kpis.collaborationSeats.openCollab;
    document.getElementById('openCollabSeats').innerText = kpis.collaborationSeats.openCollabSeats;
    document.getElementById('collaborationRatioAll').innerText = `${kpis.collaborationSeats.collaborationRatioAll.toFixed(2)} : 1.00`;
  
    // Design Factors
    document.getElementById('openCirculation').innerText = `${kpis.designFactors.openCirculation}%`;
    document.getElementById('enclosedCirculation').innerText = `${kpis.designFactors.enclosedCirculation}%`;
    document.getElementById('lossFactor').innerText = `${kpis.designFactors.lossFactor}%`;
}
  

const createSpaceProgram = (programHelper, openCirculation, enclosedCirculation, lossFactor, unitOfMeasurement, workstations, offices) => {
    const spaceProgramDiv = document.getElementById('spaceProgram');

    let shortNetUnitOfMeasurement;
    let shortUsableUnitOfMeasurement;
    let shortRentableUnitOfMeasurement;

    if (unitOfMeasurement === "Square Feet") {
        shortNetUnitOfMeasurement = 'NSF';
        shortUsableUnitOfMeasurement = 'USF';
        shortRentableUnitOfMeasurement = 'RSF';
    } else {
        shortNetUnitOfMeasurement = 'NSqM';
        shortUsableUnitOfMeasurement = 'USqM';
        shortRentableUnitOfMeasurement = 'RSqM';
    }

    // Helper function to calculate areas
    const calculateAreas = (space, openEnclosed) => {
        const nsf = Math.round(space.size.size * space.finalQty);
        let usf;
        if (openEnclosed === "Enclosed") {
            usf = Math.round(nsf / (1 - enclosedCirculation / 100));
        } else {
            usf = Math.round(nsf / (1 - openCirculation / 100));
        }
        const rsf = Math.round(usf * (1 + lossFactor / 100));
        return { nsf, usf, rsf };
    };

    // Helper function to create table rows
    const createTableRow = (space, openEnclosed) => {
        const { nsf, usf, rsf } = calculateAreas(space, openEnclosed);
        return `
            <tr>
                <td>
                    ${space.name} - ${space.size.size.toLocaleString("en-US")} ${shortNetUnitOfMeasurement}
                </td>
                <td class="text-center">${space.finalQty.toLocaleString("en-US")}</td>
                <td class="text-center">${nsf.toLocaleString("en-US")}</td>
                <td class="text-center">${usf.toLocaleString("en-US")}</td>
                <td class="text-center">${rsf.toLocaleString("en-US")}</td>
            </tr>
        `;
    };

    // Helper function to calculate areas
    const individualCalculateAreas = (space, openEnclosed) => {
        const nsf = Math.round(space.size * space.qty);
        let usf;
        if (openEnclosed === "Enclosed") {
            usf = Math.round(nsf / (1 - enclosedCirculation / 100));
        } else {
            usf = Math.round(nsf / (1 - openCirculation / 100));
        }
        const rsf = Math.round(usf * (1 + lossFactor / 100));
        return { nsf, usf, rsf };
    };

    // Helper function to create table rows
    const individualCreateTableRow = (space, openEnclosed) => {
        const { nsf, usf, rsf } = individualCalculateAreas(space, openEnclosed);
        return `
            <tr>
                <td>
                    ${space.name} - ${space.size.toLocaleString("en-US")} ${shortNetUnitOfMeasurement}
                </td>
                <td class="text-center">${space.qty.toLocaleString("en-US")}</td>
                <td class="text-center">${nsf.toLocaleString("en-US")}</td>
                <td class="text-center">${usf.toLocaleString("en-US")}</td>
                <td class="text-center">${rsf.toLocaleString("en-US")}</td>
            </tr>
        `;
    };

    // Generate HTML content for individual workstations and offices
    const generateIndividualHTML = () => {
        let individualHTML = '';

        if (Object.keys(workstations).length > 0 || Object.keys(offices).length > 0) {
            individualHTML += '<h4>Individual</h4>';

            if (Object.keys(workstations).length > 0) {
                individualHTML += `
                    <h6>Workstations</h6>
                    <table class="table mb-3">
                        <thead>
                            <tr>
                                <th scope="col">Space</th>
                                <th class="text-center" scope="col">Qty</th>
                                <th class="text-center" scope="col">${shortNetUnitOfMeasurement}</th>
                                <th class="text-center" scope="col">${shortUsableUnitOfMeasurement}</th>
                                <th class="text-center" scope="col">${shortRentableUnitOfMeasurement}</th>
                            </tr>
                        </thead>
                        <tbody class="table-group-divider">
                            ${Object.keys(workstations).map(key => individualCreateTableRow(workstations[key], "Open")).join('')}
                        </tbody>
                    </table>
                `;
            }

            if (Object.keys(offices).length > 0) {
                individualHTML += `
                    <h6>Offices</h6>
                    <table class="table mb-3">
                        <thead>
                            <tr>
                                <th scope="col">Space</th>
                                <th class="text-center" scope="col">Qty</th>
                                <th class="text-center" scope="col">${shortNetUnitOfMeasurement}</th>
                                <th class="text-center" scope="col">${shortUsableUnitOfMeasurement}</th>
                                <th class="text-center" scope="col">${shortRentableUnitOfMeasurement}</th>
                            </tr>
                        </thead>
                        <tbody class="table-group-divider">
                            ${Object.keys(offices).map(key => individualCreateTableRow(offices[key], "Enclosed")).join('')}
                        </tbody>
                    </table>
                `;
            }
        }

        return individualHTML;
    };

    // Generate HTML content for categories
    const generateCategoryHTML = (categoryObject) => {
        let categoryHTML = `<h4>${categoryObject.categoryName}</h4>`;
        if (categoryObject.noSubcategory.length > 0) {
            categoryHTML += `
                <table class="table mb-3">
                    <thead>
                        <tr>
                            <th scope="col">Space</th>
                            <th class="text-center" scope="col">Qty</th>
                            <th class="text-center" scope="col">${shortNetUnitOfMeasurement}</th>
                            <th class="text-center" scope="col">${shortUsableUnitOfMeasurement}</th>
                            <th class="text-center" scope="col">${shortRentableUnitOfMeasurement}</th>
                        </tr>
                    </thead>
                    <tbody class="table-group-divider">
                        ${categoryObject.noSubcategory.map(space => createTableRow(space, space.openEnclosed)).join('')}
                    </tbody>
                </table>
            `;
        }

        if (Object.keys(categoryObject.subcategories).length > 0) {
            for (const [subcategoryName, spaces] of Object.entries(categoryObject.subcategories)) {
                categoryHTML += `
                    <h6>${subcategoryName}</h6>
                    <table class="table mb-3">
                        <thead>
                            <tr>
                                <th scope="col">Space</th>
                                <th class="text-center" scope="col">Qty</th>
                                <th class="text-center" scope="col">${shortNetUnitOfMeasurement}</th>
                                <th class="text-center" scope="col">${shortUsableUnitOfMeasurement}</th>
                                <th class="text-center" scope="col">${shortRentableUnitOfMeasurement}</th>
                            </tr>
                        </thead>
                        <tbody class="table-group-divider">
                            ${spaces.map(space => createTableRow(space, space.openEnclosed)).join('')}
                        </tbody>
                    </table>
                `;
            }
        }

        return categoryHTML;
    };

    // Generate the complete HTML content
    const generateHTML = () => {
        let html = generateIndividualHTML();
        for (const categoryObject of programHelper) {
            html += generateCategoryHTML(categoryObject);
        }
        return html;
    };

    // Append the generated HTML content to the spaceProgramDiv
    spaceProgramDiv.innerHTML = generateHTML();
};

function createDepartmentSummaryTable(departmentsData) {
    const table = document.createElement('table');
    table.className = 'table departmentSummary';
  
    const thead = table.createTHead();
    const tbody = table.createTBody();
  
    // Create the header rows
    const headerRow1 = thead.insertRow();
    const headerRow2 = thead.insertRow();
  
    ['','','Workstations','','','Offices','',''].forEach((text, index) => {
      const th = document.createElement('th');
      if (index === 2 || index === 5) th.colSpan = 3;
      th.innerHTML = text;
      headerRow1.appendChild(th);
    });
  
    ['Department', 'Headcount', 'Type', 'Assigned', 'Shared', '', 'Type', 'Assigned', 'Shared'].forEach((text, index) => {
      const th = document.createElement('th');
      if (index === 2 || index === 3 || index === 4 || index === 6 || index === 7 || index === 8) th.className = 'text-center table-group-divider';
      th.scope = 'col';
      th.innerHTML = text;
      headerRow2.appendChild(th);
    });
  
    // Create the body rows
    Object.keys(departmentsData).forEach(deptName => {
      const dept = departmentsData[deptName];
      const roles = Object.keys(dept.roles);
      let deptWorkstations = [];
      let deptOffices = [];
      let isFirstRole = true;
  
      // Calculate department totals
      roles.forEach(roleName => {
        const role = dept.roles[roleName];
        role.workstations.forEach(ws => {
          const existingWs = deptWorkstations.find(dws => dws.name === ws.name);
          if (existingWs) {
            existingWs.assignedQty += ws.assignedQty;
            existingWs.sharedQty += ws.sharedQty;
          } else {
            deptWorkstations.push({ ...ws });
          }
        });
        role.offices.forEach(off => {
          const existingOff = deptOffices.find(doff => doff.name === off.name);
          if (existingOff) {
            existingOff.assignedQty += off.assignedQty;
            existingOff.sharedQty += off.sharedQty;
          } else {
            deptOffices.push({ ...off });
          }
        });
      });
  
      // Display department totals first
      const maxDeptRows = Math.max(deptWorkstations.length, deptOffices.length);
      for (let i = 0; i < maxDeptRows; i++) {
        const workstation = deptWorkstations[i];
        const office = deptOffices[i];
        if ((workstation && workstation.assignedQty === 0 && workstation.sharedQty === 0) &&
            (office && office.assignedQty === 0 && office.sharedQty === 0)) {
          continue;
        }
  
        const row = tbody.insertRow();
        row.insertCell().innerHTML = isFirstRole && i === 0 ? deptName : '';
        row.insertCell().innerHTML = isFirstRole && i === 0 ? dept.totalHeadcount : '';
        row.insertCell().innerHTML = workstation ? workstation.name : '';
        row.insertCell().innerHTML = workstation ? workstation.assignedQty : '';
        row.insertCell().innerHTML = workstation ? workstation.sharedQty : '';
        row.insertCell().innerHTML = '';
        row.insertCell().innerHTML = office ? office.name : '';
        row.insertCell().innerHTML = office ? office.assignedQty : '';
        row.insertCell().innerHTML = office ? office.sharedQty : '';
        row.cells[1].className = 'text-center';
        row.cells[3].className = 'text-center';
        row.cells[4].className = 'text-center';
        row.cells[7].className = 'text-center';
        row.cells[8].className = 'text-center';
      }
  
      // Display role-specific totals if there are roles
      if (roles.length > 1 || roles[0] !== 'No Role') {
        roles.forEach(roleName => {
          let role = dept.roles[roleName];
          if (roleName === '') roleName = 'No Role';
          const maxRoleRows = Math.max(role.workstations.length, role.offices.length);
          for (let i = 0; i < maxRoleRows; i++) {
            const workstation = role.workstations[i];
            const office = role.offices[i];
            const showRow = (workstation && (workstation.assignedQty !== 0 || workstation.sharedQty !== 0)) ||
                            (office && (office.assignedQty !== 0 || office.sharedQty !== 0));
            if (!showRow) continue;
  
            const row = tbody.insertRow();
            row.insertCell().innerHTML = i === 0 ? roleName : '';
            row.insertCell().innerHTML = i === 0 ? role.headcount : '';
            row.insertCell().innerHTML = workstation ? workstation.name : '';
            row.insertCell().innerHTML = workstation ? workstation.assignedQty : '';
            row.insertCell().innerHTML = workstation ? workstation.sharedQty : '';
            row.insertCell().innerHTML = '';
            row.insertCell().innerHTML = office ? office.name : '';
            row.insertCell().innerHTML = office ? office.assignedQty : '';
            row.insertCell().innerHTML = office ? office.sharedQty : '';
            row.cells[1].className = 'text-center';
            row.cells[3].className = 'text-center';
            row.cells[4].className = 'text-center';
            row.cells[7].className = 'text-center';
            row.cells[8].className = 'text-center';
          }
        });
      }
  
      isFirstRole = false;
    });
  
    return table;
}
  
function createAttributeCards(attributes) {
    const attributeContainer = document.getElementById('attributes');
  
    // Clear any existing content
    attributeContainer.innerHTML = '';
  
    // Create the categories and their corresponding cards
    for (let category in attributes) {
      const categorySection = document.createElement('div');
      categorySection.id = category.replace(/\s+/g, '-');
      categorySection.className = 'pb-4 pe-2';
      categorySection.setAttribute('categoryCount', Object.keys(attributes[category].map).length);
  
      const categoryHeader = document.createElement('h4');
      categoryHeader.textContent = category;
      categorySection.appendChild(categoryHeader);
  
      const row = document.createElement('div');
      row.className = 'row';
      categorySection.appendChild(row);
  
      // Create cards for each attribute in the category
      for (let attributeId in attributes[category].map) {
        const attribute = attributes[category].map[attributeId];
  
        const col = document.createElement('div');
        col.className = 'col-xxl-4 col-lg-6 col-12 mb-3';
        col.id = `attributeCard-${attribute.id}`;
  
        const card = document.createElement('div');
        card.className = 'card h-100';
  
        const cardHeader = document.createElement('div');
        cardHeader.className = 'card-header';
        cardHeader.style.backgroundColor = '#88d8f5';
  
        const cardHeaderRow = document.createElement('div');
        cardHeaderRow.className = 'row';
  
        const cardHeaderTitle = document.createElement('div');
        cardHeaderTitle.className = 'col-10';
        cardHeaderTitle.textContent = attribute.name;
  
        const cardHeaderClose = document.createElement('div');
        cardHeaderClose.className = 'col-2 d-flex justify-content-end';
        const closeButton = document.createElement('button');
        closeButton.type = 'button';
        closeButton.className = 'btn-close xButtonAttribute';
        closeButton.setAttribute('aria-label', 'Close');
        closeButton.setAttribute('data-bs-toggle', 'modal');
        closeButton.setAttribute('data-bs-target', '#deleteAttributeModal');
        closeButton.setAttribute('attributeId', attribute.id);
        closeButton.setAttribute('attributeCategory', category.replace(/\s+/g, '-'));
        cardHeaderClose.appendChild(closeButton);
  
        cardHeaderRow.appendChild(cardHeaderTitle);
        cardHeaderRow.appendChild(cardHeaderClose);
        cardHeader.appendChild(cardHeaderRow);
        card.appendChild(cardHeader);
  
        if (attribute.images && attribute.images.length > 0) {
          const img = document.createElement('img');
          img.src = attribute.images[0].url;
          img.className = 'card-img-top';
          img.alt = `${attribute.name} Image`;
          card.appendChild(img);
        } else {
          const imgPlaceholder = document.createElement('div');
          imgPlaceholder.className = 'card-img-top bg-secondary text-white d-flex align-items-center justify-content-center';
          imgPlaceholder.style.height = '200px';
          imgPlaceholder.style.borderRadius = '1%';
          imgPlaceholder.textContent = attribute.name;
          card.appendChild(imgPlaceholder);
        }
  
        const cardBody = document.createElement('div');
        cardBody.className = 'card-body py-1 d-flex flex-column';
  
        const badgeContainer = document.createElement('div');
        badgeContainer.className = 'mb-2';
  
        if (attribute.link) {
          const linkBadge = document.createElement('a');
          linkBadge.className = 'badge text-bg-secondary';
          linkBadge.href = attribute.link.startsWith('http://') || attribute.link.startsWith('https://') ? attribute.link : 'https://' + attribute.link;
          linkBadge.innerHTML = `<i class="bi bi-globe me-1"></i>Site`;
          badgeContainer.appendChild(linkBadge);
        }
  
        const qtyBadge = document.createElement('span');
        qtyBadge.className = 'badge text-bg-secondary';
        qtyBadge.textContent = `Qty: ${attribute.qty}`;
        badgeContainer.appendChild(qtyBadge);
  
        cardBody.appendChild(badgeContainer);
  
        const cardFooter = document.createElement('div');
        cardFooter.className = 'card-footer px-0 pb-0';
        cardFooter.style.backgroundColor = '#88d8f5';
  
        const collapseButton = document.createElement('button');
        collapseButton.className = 'btn btn-link text-white w-100 pb-3';
        collapseButton.style.textAlign = 'center';
        collapseButton.type = 'button';
        collapseButton.setAttribute('data-bs-toggle', 'collapse');
        collapseButton.setAttribute('data-bs-target', `#collapse-${attribute.id}`);
        collapseButton.textContent = 'Associated Spaces';
  
        cardFooter.appendChild(collapseButton);
  
        const collapseDiv = document.createElement('div');
        collapseDiv.className = 'collapse';
        collapseDiv.id = `collapse-${attribute.id}`;
  
        const listGroup = document.createElement('ul');
        listGroup.className = 'list-group list-group-flush';
        listGroup.style.maxHeight = '250px';
        listGroup.style.overflowY = 'auto';
  
        attribute.associatedSpaces.forEach(space => {
          const listItem = document.createElement('li');
          listItem.className = 'list-group-item';
          listItem.textContent = `${space.name}, Qty: ${space.qty}`;
          listGroup.appendChild(listItem);
        });
  
        collapseDiv.appendChild(listGroup);
        cardFooter.appendChild(collapseDiv);
  
        card.appendChild(cardBody);
        card.appendChild(cardFooter);
        col.appendChild(card);
        row.appendChild(col);
      }
  
      attributeContainer.appendChild(categorySection);
    }
  }

    
  

const displayTotals = (totalArea, categoryTotals, unitOfMeasurement, categoryColors) => {
    document.getElementById("totalRentable").innerText = Math.round(totalArea.rentable).toLocaleString("en-US")
    document.getElementById("totalUsable").innerText = Math.round(totalArea.usable).toLocaleString("en-US")
    document.getElementById("totalNet").innerText = Math.round(totalArea.net).toLocaleString("en-US")

    const categoryTotalContainer = document.getElementById("categoryTotalContainer")
 
    for (let category in categoryTotals) {
        const c = document.createElement("div")
        c.setAttribute("spaceCategory", category.replace(/\s+/g, '-'))
        c.className = "categoryTotals py-1 px-3"
        c.innerText = `${ category }: ${categoryTotals[category].rentableArea.toLocaleString("en-US")} ${unitOfMeasurement === "Square Feet" ? "RSF" : "RSqM"}`
        categoryTotalContainer.appendChild(c)
    }

    // Chart
    const labels = Object.keys(categoryTotals);
    const data = labels.map(label => categoryTotals[label].rentableArea);

    // Assume categoryColors is defined somewhere in your script
    // Similar to the letThereBeColor function
    const backupColorClasses = [
        '#007BFF', // Primary
        '#6C757D', // Secondary
        '#28A745', // Success
        '#DC3545', // Danger
        '#FFC107', // Warning
        '#0dcaf0', // Info
        '#F8F9FA', // Light
        '#343A40', // Dark
    ];
    let backupColorIndex = 0;

    const backgroundColors = labels.map(label => {
        const categoryColorObject = categoryColors.find(cat => cat.category === label);
        if (categoryColorObject && categoryColorObject.color) {
            return categoryColorObject.color;
        } else {
            const backupColor = backupColorClasses[backupColorIndex % backupColorClasses.length];
            backupColorIndex++;
            return backupColor;
        }
    });

    const totalRentableArea = data.reduce((acc, current) => acc + current, 0);

    const chartData = {
        labels: labels,
        datasets: [{
            data: data,
            backgroundColor: backgroundColors,
            hoverOffset: 4
        }]
    };

    // Make sure Chart and ChartDataLabels are correctly registered
    Chart.register(ChartDataLabels);

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            datalabels: {
                color: (context) => {
                    const backgroundColor = context.dataset.backgroundColor[context.dataIndex];
                    return fontColorBasedOnBrightness(backgroundColor);
                },
                textAlign: 'center',
                display: (context) => {
                    const value = context.dataset.data[context.dataIndex];
                    const percentage = (value / totalRentableArea) * 100;
                    return percentage >= 2; // Only display if the percentage is 2 or higher
                },
                formatter: (value, context) => {
                    const percentage = Math.round((value / totalRentableArea) * 100) + '%';
                    return percentage;
                },
            },
            legend: {
                display: false // This will hide the legend
            },
            tooltip: {
                callbacks: {
                    label: (tooltipItem) => {
                        let label = tooltipItem.label;
                        let value = tooltipItem.parsed;
                        let percentage = ((value / totalRentableArea) * 100).toFixed(2) + '%';
                        return `${label}: ${value} RSF (${percentage})`;
                    }
                }
            }
        },
        cutout: '50%',
    };

    // Initialize the chart
    const ctx = document.getElementById('myDoughnutChart').getContext('2d');
    const myDoughnutChart = new Chart(ctx, {
        type: 'doughnut',
        data: chartData,
        options: options,
    });
}

const letThereBeColor = (categoryColors) => {
    const backupColorClasses = ["#007bff", "#6c757d", "#28a745", "#dc3545", "#ffc107", "#17a2b8", "#f8f9fa", "#343a40"]; // Example hex codes
    let backupColorIndex = 0; // Counter for backup colors
    
    const headers = document.querySelectorAll('.categoryTotals');
    
    headers.forEach(header => {
      const spaceCategory = header.getAttribute('spaceCategory').replace(/-/g, ' '); // Retrieve the category name
      
      const categoryColorObject = categoryColors.find(cat => cat.category.replace(/\s+/g, '-') === spaceCategory);
      // console.log("Category Color Object ", categoryColorObject)
      let finalColor = '';
  
      if (categoryColorObject && categoryColorObject.color) {
        // If a specific color is set, apply it
        const colorHex = categoryColorObject.color;
        finalColor = colorHex;
  
        header.style.backgroundColor = colorHex;
        
      } else {
        // No specific color set, use the next backup color
        const backupColor = backupColorClasses[backupColorIndex % backupColorClasses.length];
        finalColor = backupColor;
        
        header.style.backgroundColor = backupColor;
        
        // Increment the counter for the next card
        backupColorIndex++;
      }
  
      header.style.color = fontColorBasedOnBrightness(finalColor);
    
    });
  }

  function getBrightness(colorHex) {
    // Remove the hash at the start if it's there
    colorHex = colorHex.replace('#', '');
  
    // Parse the r, g, b values
    const r = parseInt(colorHex.substr(0, 2), 16);
    const g = parseInt(colorHex.substr(2, 2), 16);
    const b = parseInt(colorHex.substr(4, 2), 16);
  
    // Calculate brightness using YIQ equation
    return ((r * 299) + (g * 587) + (b * 114)) / 1000;
  }
  
  // Function to determine the font color based on the brightness
  function fontColorBasedOnBrightness(colorHex) {
    // Dark background, return white; light background, return black
    return getBrightness(colorHex) > 128 ? '#000000' : '#FFFFFF';
  }

const showAlert = (message, type, isLoading = false) => {
    const alertPlaceholder = document.getElementById('alertPlaceholder');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show`;
    alert.role = 'alert';
    if (isLoading) {
        message += ` <div class="spinner-border spinner-border-sm" role="status"></div>`;
    }
    alert.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;

    // Clear previous alerts
    while (alertPlaceholder.firstChild) {
        alertPlaceholder.removeChild(alertPlaceholder.firstChild);
    }
    alertPlaceholder.appendChild(alert);

    if (!isLoading) {
        setTimeout(() => {
            alert.remove();
        }, 3000);
    }
};

// Fancy Nav Stuff
document.addEventListener('DOMContentLoaded', function () {
    const navLinks = document.querySelectorAll('.menu.nav-link');
    let originalActiveLink = document.querySelector('.menu.nav-link.active');
  
    // Function to update the original active link
    function updateOriginalActiveLink() {
        originalActiveLink = document.querySelector('.menu.nav-link.active');
    }
  
    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            if (link !== originalActiveLink) {
                // Update active link on click
                originalActiveLink.classList.remove('active', 'hover-active');
                link.classList.add('active');
                updateOriginalActiveLink();
            }
        });
  
        link.addEventListener('mouseenter', function() {
            if (link !== originalActiveLink) {
                link.classList.add('hover-active');
                originalActiveLink.classList.add('nav-link-inactive');
            }
        });
  
        link.addEventListener('mouseleave', function() {
            link.classList.remove('hover-active');
            originalActiveLink.classList.remove('nav-link-inactive');
        });
    });
  
    // Update original active link on tab change
    document.querySelector('.nav').addEventListener('shown.bs.tab', updateOriginalActiveLink);
  });
  
  document.addEventListener('DOMContentLoaded', function () {
    const navLinks = document.querySelectorAll('.secondMenu.nav-link');
    let originalActiveLink = document.querySelector('.secondMenu.nav-link.active');
  
    // Function to update the original active link
    function updateOriginalActiveLink() {
        originalActiveLink = document.querySelector('.secondMenu.nav-link.active');
    }
  
    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            if (link !== originalActiveLink) {
                // Update active link on click
                originalActiveLink.classList.remove('active', 'hover-active');
                link.classList.add('active');
                updateOriginalActiveLink();
            }
        });
  
        link.addEventListener('mouseenter', function() {
            if (link !== originalActiveLink) {
                link.classList.add('hover-active');
                originalActiveLink.classList.add('nav-link-inactive');
            }
        });
  
        link.addEventListener('mouseleave', function() {
            link.classList.remove('hover-active');
            originalActiveLink.classList.remove('nav-link-inactive');
        });
    });
  
    // Update original active link on tab change
    document.querySelector('.nav').addEventListener('shown.bs.tab', updateOriginalActiveLink);
  });